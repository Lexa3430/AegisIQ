from __future__ import annotations

from datetime import datetime
from typing import Any

import httpx
from sqlalchemy import func
from sqlalchemy.orm import Session

from config.settings import get_settings
from database.models import Signal, Transaction, Whale
from services.blockchain import blockchain
from services.indexed_data import (
    get_agent_performance as indexed_agent_performance,
    get_consensus_history as indexed_consensus_history,
    get_recent_activity,
)


COINGECKO_MARKETS_URL = "https://api.coingecko.com/api/v3/coins/markets"
DEFILLAMA_PROTOCOLS_URL = "https://api.llama.fi/protocols"
DEFILLAMA_BRIDGES_URL = "https://bridges.llama.fi/bridges"
DEFILLAMA_PRO_BRIDGES_URL = "https://pro-api.llama.fi"
DEFILLAMA_CEXS_URL = "https://api.llama.fi/cexs"

MARKET_IDS = [
    "bitcoin",
    "ethereum",
    "mantle",
    "arbitrum",
    "optimism",
    "solana",
    "chainlink",
    "uniswap",
    "aave",
    "lido-dao",
    "maker",
    "curve-dao-token",
]


def _empty_provider_error(exc: Exception) -> dict[str, str]:
    return {"provider_error": str(exc)}


def _is_bridge_category(category: str | None) -> bool:
    return "bridge" in str(category or "").lower()


def _bridge_rows_from_volume_api(bridges: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for row in sorted(
        bridges,
        key=lambda item: float(item.get("volumePrevDay") or item.get("lastDailyVolume") or 0),
        reverse=True,
    )[:8]:
        volume = float(row.get("volumePrevDay") or row.get("lastDailyVolume") or 0)
        rows.append(
            {
                "id": str(row.get("id") or row.get("name", "")).lower().replace(" ", "-"),
                "name": row.get("displayName") or row.get("name") or "Bridge",
                "volume24h": volume,
                "liquidityTvl": None,
                "change24h": None,
                "metric": "volume24h",
                "source": "defillama-pro",
            }
        )
    return rows


def _bridge_rows_from_protocol_tvl(protocols: list[dict[str, Any]]) -> list[dict[str, Any]]:
    bridge_protocols = [row for row in protocols if _is_bridge_category(row.get("category"))]
    rows: list[dict[str, Any]] = []
    for row in sorted(bridge_protocols, key=lambda item: float(item.get("tvl") or 0), reverse=True)[:8]:
        tvl = float(row.get("tvl") or 0)
        rows.append(
            {
                "id": str(row.get("slug") or row.get("name", "")).lower().replace(" ", "-"),
                "name": row.get("name") or "Bridge",
                "volume24h": None,
                "liquidityTvl": tvl,
                "change24h": float(row.get("change_1d") or 0),
                "metric": "tvl",
                "source": "defillama-protocols",
            }
        )
    return rows


async def _fetch_defillama_bridges(
    client: httpx.AsyncClient,
    protocols: list[dict[str, Any]],
    provider_errors: list[str],
) -> tuple[list[dict[str, Any]], str, list[str]]:
    """Returns bridge rows, flow status, and non-fatal provider notes."""
    notes: list[str] = []
    settings = get_settings()

    if settings.defillama_pro_api_key:
        try:
            response = await client.get(
                f"{DEFILLAMA_PRO_BRIDGES_URL}/{settings.defillama_pro_api_key}/bridges/bridges",
                params={"includeChains": "true"},
            )
            response.raise_for_status()
            payload = response.json()
            bridges = payload.get("bridges", payload if isinstance(payload, list) else [])
            if bridges:
                return _bridge_rows_from_volume_api(bridges), "volume", notes
        except Exception as exc:
            provider_errors.append(f"bridges-pro: {exc}")

    try:
        response = await client.get(DEFILLAMA_BRIDGES_URL, params={"includeChains": "true"})
        response.raise_for_status()
        payload = response.json()
        bridges = payload.get("bridges", payload if isinstance(payload, list) else [])
        if bridges:
            rows = _bridge_rows_from_volume_api(bridges)
            for row in rows:
                row["source"] = "defillama"
            return rows, "volume", notes
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code != 402:
            provider_errors.append(f"bridges: {exc}")
    except Exception as exc:
        provider_errors.append(f"bridges: {exc}")

    if protocols:
        notes.append(
            "DeFiLlama bridge volume API is Pro-only (402). Showing bridge liquidity (TVL) from free protocol data."
        )
        return _bridge_rows_from_protocol_tvl(protocols), "liquidity_proxy", notes

    return [], "unavailable", notes


async def fetch_market_heatmap() -> dict[str, Any]:
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            response = await client.get(
                COINGECKO_MARKETS_URL,
                params={
                    "vs_currency": "usd",
                    "ids": ",".join(MARKET_IDS),
                    "order": "market_cap_desc",
                    "per_page": len(MARKET_IDS),
                    "page": 1,
                    "sparkline": "false",
                    "price_change_percentage": "24h",
                },
            )
            response.raise_for_status()
            rows = response.json()
    except Exception as exc:
        return {"tokens": [], **_empty_provider_error(exc)}

    tokens = []
    for row in rows:
        change = float(row.get("price_change_percentage_24h") or 0)
        volume = float(row.get("total_volume") or 0)
        # Public market APIs do not expose "smart money"; this is a transparent proxy signal.
        accumulation = max(-100, min(100, int(change * 8)))
        tokens.append(
            {
                "symbol": str(row.get("symbol", "")).upper(),
                "name": row.get("name") or row.get("id"),
                "price": float(row.get("current_price") or 0),
                "volume24h": volume,
                "priceChange": change,
                "accumulation": accumulation,
                "source": "coingecko",
            }
        )

    return {"tokens": tokens, "source": "coingecko"}


async def fetch_flow_intelligence() -> dict[str, Any]:
    provider_errors: list[str] = []
    provider_notes: list[str] = []
    protocols: list[dict[str, Any]] = []
    bridge_rows: list[dict[str, Any]] = []
    bridge_flow_status = "unavailable"
    cex_rows: list[dict[str, Any]] = []

    async with httpx.AsyncClient(timeout=20) as client:
        try:
            protocol_response = await client.get(DEFILLAMA_PROTOCOLS_URL)
            protocol_response.raise_for_status()
            protocols = protocol_response.json()
        except Exception as exc:
            provider_errors.append(f"protocols: {exc}")

        bridge_rows, bridge_flow_status, bridge_notes = await _fetch_defillama_bridges(
            client, protocols, provider_errors
        )
        provider_notes.extend(bridge_notes)

        try:
            cex_response = await client.get(DEFILLAMA_CEXS_URL)
            cex_response.raise_for_status()
            cex_payload = cex_response.json()
            cex_rows = cex_payload.get("cexs", cex_payload if isinstance(cex_payload, list) else [])
        except Exception as exc:
            provider_errors.append(f"cexs: {exc}")

    protocol_nodes = []
    for row in sorted(protocols, key=lambda item: float(item.get("tvl") or 0), reverse=True)[:8]:
        protocol_nodes.append(
            {
                "id": str(row.get("slug") or row.get("name", "")).lower().replace(" ", "-"),
                "label": row.get("name") or "Protocol",
                "type": "protocol",
                "volume": float(row.get("tvl") or 0),
                "change24h": float(row.get("change_1d") or 0),
            }
        )

    total_protocol_tvl = sum(float(row.get("volume") or 0) for row in protocol_nodes)
    total_bridge_volume = sum(float(row.get("volume24h") or 0) for row in bridge_rows if row.get("volume24h") is not None)
    total_bridge_liquidity = sum(float(row.get("liquidityTvl") or 0) for row in bridge_rows if row.get("liquidityTvl") is not None)

    exchange_nodes = []
    for row in sorted(
        cex_rows,
        key=lambda item: abs(float(item.get("inflows_24h") or 0)),
        reverse=True,
    )[:8]:
        inflows = float(row.get("inflows_24h") or 0)
        spot_volume = float(row.get("spotVolume") or 0)
        exchange_nodes.append(
            {
                "id": str(row.get("slug") or row.get("name", "")).lower().replace(" ", "-"),
                "name": row.get("name") or "Exchange",
                "inflows24h": inflows,
                "spotVolume24h": spot_volume,
                "source": "defillama-cex",
            }
        )

    # Net reserve inflows across tracked CEX wallets (positive = deposits to exchanges).
    total_cex_net_inflows = sum(float(row.get("inflows_24h") or 0) for row in cex_rows)
    exchange_flow_status = "available" if cex_rows else "unavailable"

    return {
        "protocols": protocol_nodes,
        "bridges": bridge_rows,
        "exchanges": exchange_nodes,
        "summary": {
            "protocolTvl": total_protocol_tvl,
            "bridgeVolume24h": total_bridge_volume if bridge_flow_status == "volume" else None,
            "bridgeLiquidityTvl": total_bridge_liquidity if bridge_flow_status == "liquidity_proxy" else None,
            "exchangeFlow24h": total_cex_net_inflows if cex_rows else None,
        },
        "source": "defillama",
        "bridge_flow_status": bridge_flow_status,
        "exchange_flow_status": exchange_flow_status,
        "provider_errors": provider_errors,
        "provider_notes": provider_notes,
    }


def get_metrics_overview(db: Session) -> dict[str, Any]:
    total_whales = db.query(func.count(Whale.id)).scalar() or 0
    total_transactions = db.query(func.count(Transaction.id)).scalar() or 0
    total_signals = db.query(func.count(Signal.id)).scalar() or 0
    average_risk = db.query(func.avg(Whale.risk_score)).scalar() or 0
    total_volume = db.query(func.sum(Transaction.amount)).scalar() or 0

    return {
        "whales": int(total_whales),
        "transactions": int(total_transactions),
        "signals": int(total_signals),
        "averageRisk": round(float(average_risk), 2),
        "totalVolume": float(total_volume),
        "latestBlock": blockchain.latest_block() if blockchain.is_connected() else None,
    }


def get_agent_performance(db: Session) -> list[dict[str, Any]]:
    return indexed_agent_performance(db)


def get_consensus_history(db: Session) -> list[dict[str, Any]]:
    return indexed_consensus_history(db)


async def fetch_mnt_price_usd() -> float | None:
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            response = await client.get(
                COINGECKO_MARKETS_URL,
                params={
                    "vs_currency": "usd",
                    "ids": "mantle",
                    "sparkline": "false",
                },
            )
            response.raise_for_status()
            rows = response.json()
            if rows:
                return float(rows[0].get("current_price") or 0) or None
    except Exception:
        return None
    return None


def get_wallet_portfolio(wallet: str) -> dict[str, Any]:
    if not blockchain.is_connected():
        return {"wallet": wallet, "holdings": [], "source": "rpc", "provider_error": "RPC is not connected."}

    checksum = blockchain.web3.to_checksum_address(wallet)
    balance_wei = blockchain.web3.eth.get_balance(checksum)
    balance = blockchain.native_amount(balance_wei)
    return {
        "wallet": checksum,
        "holdings": [
            {
                "symbol": "MNT",
                "name": "Mantle",
                "amount": balance,
                "chain": "Mantle Sepolia",
                "price": None,
                "value": None,
                "source": "rpc",
            }
        ],
        "source": "rpc",
        "updatedAt": datetime.utcnow().isoformat(),
    }


async def get_wallet_portfolio_live(wallet: str) -> dict[str, Any]:
    portfolio = get_wallet_portfolio(wallet)
    if portfolio.get("provider_error"):
        return portfolio

    price = await fetch_mnt_price_usd()
    holdings = []
    for holding in portfolio.get("holdings", []):
        amount = float(holding.get("amount") or 0)
        value = round(amount * price, 2) if price is not None else None
        holdings.append(
            {
                **holding,
                "price": price,
                "value": value,
                "source": "rpc+coingecko" if price is not None else holding.get("source", "rpc"),
            }
        )

    portfolio["holdings"] = holdings
    portfolio["source"] = "rpc+coingecko" if price is not None else portfolio.get("source", "rpc")
    return portfolio


def get_public_stats(db: Session) -> dict[str, Any]:
    metrics = get_metrics_overview(db)
    agents = get_agent_performance(db)
    return {
        "whalesTracked": metrics["whales"],
        "signals": metrics["signals"],
        "transactions": metrics["transactions"],
        "activeAgents": len(agents),
        "totalVolume": metrics["totalVolume"],
        "source": "backend",
    }


def get_activity_feed(db: Session, limit: int = 12) -> list[dict[str, Any]]:
    return get_recent_activity(db, limit=limit)
