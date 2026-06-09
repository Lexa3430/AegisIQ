from __future__ import annotations

import asyncio
from collections import defaultdict
from typing import Any

from sqlalchemy.orm import Session

from database.models import Signal, Transaction, Whale
from services.blockchain import blockchain
from services.market_data import fetch_mnt_price_usd


def _is_simulated_tx(tx_hash: str) -> bool:
    normalized = (tx_hash or "").lower()
    return "simulation" in normalized or normalized in {"0xsim", "sim"}


def _wallet_balance_mnt(wallet: str) -> float | None:
    if not blockchain.is_connected():
        return None
    try:
        checksum = blockchain.web3.to_checksum_address(wallet)
        balance_wei = blockchain.web3.eth.get_balance(checksum)
        return blockchain.native_amount(balance_wei)
    except Exception:
        return None


async def get_whale_radar(db: Session, onchain_only: bool = True) -> dict[str, Any]:
    mnt_price_usd = await fetch_mnt_price_usd()

    whale_rows = {row.wallet.lower(): row for row in db.query(Whale).all()}
    transactions = db.query(Transaction).order_by(Transaction.created_at.desc()).limit(500).all()

    grouped: dict[str, dict[str, Any]] = {}

    def ensure_wallet(wallet: str) -> dict[str, Any]:
        key = wallet.lower()
        if key not in grouped:
            whale = whale_rows.get(key)
            grouped[key] = {
                "wallet": wallet,
                "classification": whale.label if whale else "unknown",
                "risk_score": round(float(whale.risk_score)) if whale else 0,
                "net_flow_mnt": 0.0,
                "volume_mnt": 0.0,
                "tx_count": 0,
                "onchain_tx_count": 0,
                "simulated_tx_count": 0,
                "latest_block": 0,
                "latest_tx_hash": "",
                "transactions": [],
            }
        return grouped[key]

    for tx in transactions:
        bucket = ensure_wallet(tx.wallet)
        simulated = _is_simulated_tx(tx.tx_hash)
        direction = getattr(tx, "direction", None) or "in"
        amount = float(tx.amount or 0)
        signed = amount if direction == "in" else -amount

        bucket["net_flow_mnt"] += signed
        bucket["volume_mnt"] += amount
        bucket["tx_count"] += 1
        if simulated:
            bucket["simulated_tx_count"] += 1
        else:
            bucket["onchain_tx_count"] += 1

        if int(tx.block_number or 0) >= bucket["latest_block"]:
            bucket["latest_block"] = int(tx.block_number or 0)
            bucket["latest_tx_hash"] = tx.tx_hash

        bucket["transactions"].append(
            {
                "tx_hash": tx.tx_hash,
                "amount_mnt": amount,
                "token": tx.token,
                "block_number": int(tx.block_number or 0),
                "direction": direction,
                "from_wallet": getattr(tx, "from_wallet", "") or "",
                "simulated": simulated,
            }
        )

    # Latest signal reason per wallet for detail modal
    signals = db.query(Signal).order_by(Signal.created_at.desc()).limit(200).all()
    latest_signal: dict[str, str] = {}
    for signal in signals:
        key = signal.wallet.lower()
        if key not in latest_signal:
            latest_signal[key] = signal.reason

    wallets = list(grouped.keys())
    balances = await asyncio.gather(
        *[asyncio.to_thread(_wallet_balance_mnt, grouped[key]["wallet"]) for key in wallets]
    )

    radar_rows: list[dict[str, Any]] = []
    for key, balance_mnt in zip(wallets, balances):
        row = grouped[key]
        if onchain_only and row["onchain_tx_count"] == 0:
            continue

        if row["simulated_tx_count"] > 0 and row["onchain_tx_count"] > 0:
            source = "mixed"
        elif row["simulated_tx_count"] > 0:
            source = "simulated"
        else:
            source = "onchain"

        balance = balance_mnt if balance_mnt is not None else None
        balance_usd = round(balance * mnt_price_usd, 2) if balance is not None and mnt_price_usd else None
        net_flow_usd = (
            round(row["net_flow_mnt"] * mnt_price_usd, 2) if mnt_price_usd is not None else None
        )
        volume_usd = round(row["volume_mnt"] * mnt_price_usd, 2) if mnt_price_usd is not None else None

        radar_rows.append(
            {
                "wallet": row["wallet"],
                "classification": row["classification"],
                "risk_score": row["risk_score"],
                "balance_mnt": balance,
                "balance_usd": balance_usd,
                "net_flow_mnt": round(row["net_flow_mnt"], 4),
                "net_flow_usd": net_flow_usd,
                "volume_mnt": round(row["volume_mnt"], 4),
                "volume_usd": volume_usd,
                "tx_count": row["tx_count"],
                "onchain_tx_count": row["onchain_tx_count"],
                "simulated_tx_count": row["simulated_tx_count"],
                "latest_block": row["latest_block"],
                "latest_tx_hash": row["latest_tx_hash"],
                "last_activity": f"Block {row['latest_block']}" if row["latest_block"] else "—",
                "source": source,
                "chain": "Mantle Sepolia",
                "latest_signal": latest_signal.get(key, ""),
                "transactions": row["transactions"][:12],
            }
        )

    radar_rows.sort(key=lambda item: float(item.get("balance_mnt") or 0), reverse=True)

    return {
        "whales": radar_rows,
        "mnt_price_usd": mnt_price_usd,
        "chain_connected": blockchain.is_connected(),
        "latest_block": blockchain.latest_block() if blockchain.is_connected() else None,
        "source": "rpc+db+coingecko",
        "onchain_only": onchain_only,
    }
