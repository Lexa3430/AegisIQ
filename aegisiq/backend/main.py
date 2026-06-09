import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from config.settings import get_settings
from database.models import Signal, Transaction, Whale
from database.session import get_db, init_db
from services.blockchain import blockchain
from services.contract import contract_service
from services.event_indexer import event_indexer
from services.indexed_data import get_consensus_predictions, get_consensus_votes, list_indexed_events
from services.market_data import (
    fetch_flow_intelligence,
    fetch_market_heatmap,
    get_activity_feed,
    get_agent_performance,
    get_consensus_history,
    get_metrics_overview,
    get_public_stats,
    get_wallet_portfolio_live,
)
from pydantic import BaseModel, Field

from services.agent_onchain import backfill_votes_from_signals, bootstrap_panel_agents
from services.notification_dispatch import dispatch_test_message
from services.notification_settings import get_or_create_settings, save_settings
from services.monitor import monitor
from services.whale_radar import get_whale_radar
from database.models import IndexerCursor
from websocket.socket import manager

logger = logging.getLogger("uvicorn.error")


async def _bootstrap_onchain_agents() -> None:
    try:
        result = await asyncio.to_thread(bootstrap_panel_agents)
        if result.get("register_txs"):
            logger.info("Registered panel agents: %s", result.get("agent_ids"))
    except Exception as exc:
        logger.warning("On-chain agent bootstrap skipped: %s", exc)


async def _run_contract_indexer() -> None:
    try:
        connected = await asyncio.wait_for(
            asyncio.to_thread(blockchain.is_connected),
            timeout=float(get_settings().rpc_timeout_seconds),
        )
    except asyncio.TimeoutError:
        logger.warning("RPC connection timed out; contract indexer not started")
        return
    except Exception as exc:
        logger.warning("RPC check failed: %s", exc)
        return

    if not connected:
        logger.warning("RPC not connected; contract indexer not started")
        return

    if get_settings().bootstrap_agents_on_startup:
        await _bootstrap_onchain_agents()
    else:
        logger.info("Skipping on-chain agent bootstrap on startup (set BOOTSTRAP_AGENTS_ON_STARTUP=true to enable)")

    await event_indexer.start()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    indexer_task = asyncio.create_task(_run_contract_indexer())
    yield
    monitor.stop()
    event_indexer.stop()
    indexer_task.cancel()
    try:
        await indexer_task
    except asyncio.CancelledError:
        pass


settings = get_settings()
app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.api_route("/", methods=["GET", "HEAD"])
def home():
    return {"message": "AegisIQ Backend Running 🚀"}

@app.get("/health")
def health() -> dict:
    return {
        "ok": True,
        "chain_connected": blockchain.is_connected(),
        "latest_block": blockchain.latest_block() if blockchain.is_connected() else None,
        "contract_address": settings.contract_address,
        "total_agents": contract_service.get_total_agents() if blockchain.is_connected() else None,
    }


@app.post("/monitor/scan-once")
async def scan_once() -> dict:
    alerts = await monitor.scan_once()
    return {"alerts": alerts, "last_scanned_block": monitor.last_scanned_block}


@app.post("/monitor/start")
async def start_monitor() -> dict:
    if monitor.running:
        return {"running": True}
    asyncio.create_task(monitor.start())
    return {"running": True}


@app.post("/listeners/start")
async def start_event_listener() -> dict:
    if event_indexer.running:
        return {"running": True}
    asyncio.create_task(event_indexer.start())
    return {"running": True}


@app.post("/indexer/scan-once")
async def indexer_scan_once() -> dict:
    return await event_indexer.poll_once()


@app.get("/indexer/status")
def indexer_status(db: Session = Depends(get_db)) -> dict:
    row = db.query(IndexerCursor).filter(IndexerCursor.name == "contract_events").one_or_none()
    return {
        "running": event_indexer.running,
        "last_block": row.last_block if row else None,
        "chain_connected": blockchain.is_connected(),
        "latest_block": blockchain.latest_block() if blockchain.is_connected() else None,
    }


@app.get("/events/contract")
def contract_events(
    event_name: str | None = None,
    limit: int = 50,
    db: Session = Depends(get_db),
) -> list[dict]:
    return list_indexed_events(db, event_name=event_name, limit=min(limit, 200))


@app.get("/consensus/votes")
def consensus_votes(limit: int = 100, db: Session = Depends(get_db)) -> list[dict]:
    return get_consensus_votes(db, limit=min(limit, 500))


@app.get("/activity/recent")
def recent_activity(limit: int = 12, db: Session = Depends(get_db)) -> list[dict]:
    return get_activity_feed(db, limit=min(limit, 50))


@app.post("/agents/bootstrap")
async def agents_bootstrap() -> dict:
    return await asyncio.to_thread(bootstrap_panel_agents)


@app.post("/agents/sync-onchain")
async def agents_sync_onchain(db: Session = Depends(get_db)) -> dict:
    bootstrap = await asyncio.to_thread(bootstrap_panel_agents)
    backfill = await asyncio.to_thread(backfill_votes_from_signals, db, 10)
    indexer = await event_indexer.poll_once()
    return {"bootstrap": bootstrap, "backfill": backfill, "indexer": indexer}


@app.post("/simulate/whale")
async def simulate_whale(agent_id: int | None = None) -> dict:
    event = {
        "type": "simulation",
        "from": "0x1111111111111111111111111111111111111111",
        "to": "0x2222222222222222222222222222222222222222",
        "value_wei": int(4_100 * 10**18),
        "amount": 4_100,
        "token": "MNT",
        "tx_hash": "0xsimulation",
        "block_number": blockchain.latest_block() if blockchain.is_connected() else 0,
        "agent_id": agent_id,
    }
    return await monitor.handle_whale_event(event)


@app.get("/whales")
def whales(db: Session = Depends(get_db)) -> list[dict]:
    rows = db.query(Whale).order_by(Whale.updated_at.desc()).limit(50).all()
    return [{"wallet": row.wallet, "label": row.label, "risk_score": row.risk_score} for row in rows]


@app.get("/whales/radar")
async def whales_radar(onchain_only: bool = True, db: Session = Depends(get_db)) -> dict:
    return await get_whale_radar(db, onchain_only=onchain_only)


@app.get("/transactions")
def transactions(db: Session = Depends(get_db)) -> list[dict]:
    rows = db.query(Transaction).order_by(Transaction.created_at.desc()).limit(50).all()
    return [
        {
            "wallet": row.wallet,
            "from_wallet": getattr(row, "from_wallet", "") or "",
            "amount": row.amount,
            "token": row.token,
            "direction": getattr(row, "direction", "in") or "in",
            "tx_hash": row.tx_hash,
            "block_number": row.block_number,
        }
        for row in rows
    ]


@app.get("/signals")
def signals(db: Session = Depends(get_db)) -> list[dict]:
    rows = db.query(Signal).order_by(Signal.created_at.desc()).limit(50).all()
    tx_by_hash = {
        tx.tx_hash: tx
        for tx in db.query(Transaction).filter(Transaction.tx_hash.in_([row.tx_hash for row in rows])).all()
    }

    def bridge_reason(row: Signal) -> str:
        if row.agent != "BridgeAgent":
            return row.reason
        if "placeholder" not in row.reason.lower():
            return row.reason
        tx = tx_by_hash.get(row.tx_hash)
        if not tx:
            return "Bridge monitor active; waiting for contract-level route evidence on this wallet."
        direction_label = "inbound" if (getattr(tx, "direction", "in") or "in") == "in" else "outbound"
        return (
            f"Large {direction_label} transfer of {float(tx.amount):.2f} {tx.token} observed on-chain. "
            "No bridge contract fingerprint found in this indexed transaction."
        )

    from services.indexed_data import _vote_for_signal_row as direction_for

    return [
        {
            "agent": row.agent,
            "signal": row.signal,
            "confidence": row.confidence,
            "reason": bridge_reason(row),
            "wallet": row.wallet,
            "tx_hash": row.tx_hash,
            "direction": direction_for(row),
            "created_at": row.created_at.isoformat() if row.created_at else None,
        }
        for row in rows
    ]


@app.get("/metrics/overview")
def metrics_overview(db: Session = Depends(get_db)) -> dict:
    return get_metrics_overview(db)


@app.get("/market/heatmap")
async def market_heatmap() -> dict:
    return await fetch_market_heatmap()


@app.get("/flows/intelligence")
async def flows_intelligence() -> dict:
    return await fetch_flow_intelligence()


@app.get("/portfolio/{wallet}")
async def wallet_portfolio(wallet: str) -> dict:
    return await get_wallet_portfolio_live(wallet)


@app.get("/consensus/predictions")
def consensus_predictions(limit: int = 50, db: Session = Depends(get_db)) -> list[dict]:
    return get_consensus_predictions(db, limit=min(limit, 200))


@app.get("/agents/performance")
def agents_performance(db: Session = Depends(get_db)) -> list[dict]:
    return get_agent_performance(db)


@app.get("/consensus/history")
def consensus_history(db: Session = Depends(get_db)) -> list[dict]:
    return get_consensus_history(db)


@app.get("/stats/public")
def public_stats(db: Session = Depends(get_db)) -> dict:
    return get_public_stats(db)


class NotificationSettingsPayload(BaseModel):
    channels: dict | None = None
    categories: dict | None = None
    quietHours: dict | None = None
    aiSensitivity: dict | None = None
    thresholds: dict | None = None


class NotificationTestPayload(BaseModel):
    channel: str
    chatId: str | None = None
    webhookUrl: str | None = None
    clientId: str = "default"


@app.get("/settings/notifications")
def get_notification_settings(client_id: str = "default", db: Session = Depends(get_db)) -> dict:
    settings = get_or_create_settings(db, client_id)
    env = get_settings()
    return {
        "settings": settings,
        "telegramConfigured": bool(env.telegram_bot_token),
        "defaultTelegramChatId": env.telegram_chat_id,
    }


@app.put("/settings/notifications")
def put_notification_settings(
    payload: NotificationSettingsPayload,
    client_id: str = "default",
    db: Session = Depends(get_db),
) -> dict:
    patch = payload.model_dump(exclude_none=True)
    saved = save_settings(db, patch, client_id=client_id)
    return {"settings": saved}


@app.post("/settings/notifications/test")
async def test_notification_channel(payload: NotificationTestPayload) -> dict:
    return await dispatch_test_message(
        payload.channel,
        payload.model_dump(),
    )


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
