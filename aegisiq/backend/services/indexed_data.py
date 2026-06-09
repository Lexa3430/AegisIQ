from __future__ import annotations

import json
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from database.models import IndexedEvent, Signal
from services.agent_onchain import AGENT_NAME_TO_ID, agent_display_name, signal_vote_direction


VOTE_DIRECTION_LABELS = {1: "bullish", 2: "neutral", 3: "bearish"}

PANEL_AGENT_ORDER = ("WhaleAgent", "RiskAgent", "BridgeAgent")


def _vote_for_signal_row(row: Signal) -> str:
    if row.agent == "RiskAgent":
        return "bearish" if "risk" in row.signal.lower() else "neutral"
    if row.agent == "BridgeAgent":
        return "neutral"
    return signal_vote_direction({"signal": row.signal})


def _parse_args(row: IndexedEvent) -> dict[str, Any]:
    try:
        return json.loads(row.args_json)
    except json.JSONDecodeError:
        return {}


def _epoch_date(epoch: int, block_timestamp: int | None = None) -> str:
    if block_timestamp:
        return datetime.fromtimestamp(block_timestamp, tz=timezone.utc).strftime("%Y-%m-%d")
    return f"epoch-{epoch}"


def list_indexed_events(
    db: Session,
    event_name: str | None = None,
    limit: int = 50,
) -> list[dict[str, Any]]:
    query = db.query(IndexedEvent).order_by(IndexedEvent.block_number.desc(), IndexedEvent.log_index.desc())
    if event_name:
        query = query.filter(IndexedEvent.event_name == event_name)
    rows = query.limit(limit).all()
    return [
        {
            "event": row.event_name,
            "block_number": row.block_number,
            "block_timestamp": row.block_timestamp,
            "tx_hash": row.tx_hash,
            "args": _parse_args(row),
            "indexed_at": row.created_at.isoformat(),
        }
        for row in rows
    ]


def _votes_from_indexed_rows(rows: list[IndexedEvent]) -> list[dict[str, Any]]:
    votes = []
    for row in rows:
        args = _parse_args(row)
        direction = int(args.get("direction", 2))
        agent_id = str(args.get("agentId", ""))
        votes.append(
            {
                "agentId": agent_id,
                "agentName": agent_display_name(agent_id),
                "epoch": int(args.get("epoch", 0)),
                "vote": VOTE_DIRECTION_LABELS.get(direction, "neutral"),
                "confidence": int(args.get("confidence", 0)),
                "token": args.get("token"),
                "rationale": args.get("rationale", ""),
                "tx_hash": row.tx_hash,
                "block_number": row.block_number,
                "timestamp": row.block_timestamp,
                "source": "onchain",
            }
        )
    return votes


def get_latest_signal_votes(db: Session, limit: int = 100) -> list[dict[str, Any]]:
    rows = db.query(Signal).order_by(Signal.created_at.desc()).limit(500).all()
    latest_by_agent: dict[str, Signal] = {}
    for row in rows:
        if row.agent not in latest_by_agent:
            latest_by_agent[row.agent] = row

    votes: list[dict[str, Any]] = []
    for agent_name in PANEL_AGENT_ORDER:
        row = latest_by_agent.get(agent_name)
        if not row:
            continue
        agent_id = str(AGENT_NAME_TO_ID.get(agent_name, agent_name))
        votes.append(
            {
                "agentId": agent_id,
                "agentName": agent_name,
                "epoch": 0,
                "vote": _vote_for_signal_row(row),
                "confidence": int(row.confidence),
                "token": None,
                "rationale": row.reason,
                "tx_hash": row.tx_hash,
                "block_number": None,
                "timestamp": int(row.created_at.timestamp()) if row.created_at else None,
                "source": "signals",
            }
        )

    for agent_name, row in latest_by_agent.items():
        if agent_name in PANEL_AGENT_ORDER:
            continue
        votes.append(
            {
                "agentId": agent_name,
                "agentName": agent_name,
                "epoch": 0,
                "vote": _vote_for_signal_row(row),
                "confidence": int(row.confidence),
                "token": None,
                "rationale": row.reason,
                "tx_hash": row.tx_hash,
                "block_number": None,
                "timestamp": int(row.created_at.timestamp()) if row.created_at else None,
                "source": "signals",
            }
        )

    return votes[:limit]


def get_consensus_votes(db: Session, limit: int = 100) -> list[dict[str, Any]]:
    rows = (
        db.query(IndexedEvent)
        .filter(IndexedEvent.event_name == "VoteCast")
        .order_by(IndexedEvent.block_number.desc(), IndexedEvent.log_index.desc())
        .limit(limit)
        .all()
    )
    if rows:
        return _votes_from_indexed_rows(rows)
    return get_latest_signal_votes(db, limit=limit)


def get_consensus_history_from_chain(db: Session, limit: int = 120) -> list[dict[str, Any]] | None:
    rows = (
        db.query(IndexedEvent)
        .filter(IndexedEvent.event_name == "EpochFinalised")
        .order_by(IndexedEvent.block_number.asc())
        .limit(limit)
        .all()
    )
    if not rows:
        return None

    history = []
    for row in rows:
        args = _parse_args(row)
        epoch = int(args.get("epoch", 0))
        bullish = float(args.get("bullishWeight", 0))
        bearish = float(args.get("bearishWeight", 0))
        neutral = float(args.get("neutralWeight", 0))
        history.append(
            {
                "date": _epoch_date(epoch, row.block_timestamp),
                "epoch": epoch,
                "bullish": bullish,
                "bearish": bearish,
                "neutral": neutral,
                "consensusIndex": float(args.get("consensusIndex", 0)),
                "voterCount": int(args.get("voterCount", 0)),
                "source": "onchain",
            }
        )
    return history


def get_consensus_history_from_signals(db: Session) -> list[dict[str, Any]]:
    rows = db.query(Signal).order_by(Signal.created_at.asc()).limit(500).all()
    grouped: dict[str, dict[str, int]] = defaultdict(lambda: {"bullish": 0, "bearish": 0, "neutral": 0})

    for row in rows:
        key = row.created_at.strftime("%Y-%m-%d")
        grouped[key][_vote_for_signal_row(row)] += 1

    history: list[dict[str, Any]] = []
    for date in sorted(grouped.keys()):
        counts = grouped[date]
        total = counts["bullish"] + counts["bearish"] + counts["neutral"]
        if total == 0:
            continue
        history.append(
            {
                "date": date,
                "bullish": round(100 * counts["bullish"] / total, 1),
                "bearish": round(100 * counts["bearish"] / total, 1),
                "neutral": round(100 * counts["neutral"] / total, 1),
                "signal_count": total,
                "source": "signals",
            }
        )
    return history


def get_consensus_history(db: Session) -> list[dict[str, Any]]:
    onchain = get_consensus_history_from_chain(db)
    if onchain:
        return onchain
    return get_consensus_history_from_signals(db)


def get_agent_performance_from_chain(db: Session) -> list[dict[str, Any]] | None:
    rows = (
        db.query(IndexedEvent)
        .filter(IndexedEvent.event_name == "VoteCast")
        .order_by(IndexedEvent.block_number.desc())
        .limit(1000)
        .all()
    )
    if not rows:
        return None

    grouped: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"signals": 0, "confidence": 0, "bullish": 0, "bearish": 0, "neutral": 0}
    )

    for row in rows:
        args = _parse_args(row)
        agent_id = str(args.get("agentId", "unknown"))
        bucket = grouped[agent_id]
        bucket["signals"] += 1
        confidence = int(args.get("confidence", 0))
        bucket["confidence"] += confidence
        direction = int(args.get("direction", 2))
        label = VOTE_DIRECTION_LABELS.get(direction, "neutral")
        bucket[label] += 1

    agents = []
    for agent_id, stats in grouped.items():
        signals = max(1, stats["signals"])
        bias = max(("bullish", "bearish", "neutral"), key=lambda key: stats[key])
        agents.append(
            {
                "name": agent_display_name(agent_id),
                "agentId": agent_id,
                "signals": stats["signals"],
                "averageConfidence": round(stats["confidence"] / signals, 2),
                "bias": bias,
                "bullish": stats["bullish"],
                "bearish": stats["bearish"],
                "neutral": stats["neutral"],
                "source": "onchain",
            }
        )
    agents.sort(key=lambda row: int(row["agentId"]) if str(row["agentId"]).isdigit() else 999)
    return agents


def get_agent_performance_from_signals(db: Session) -> list[dict[str, Any]]:
    grouped: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"signals": 0, "confidence": 0, "bullish": 0, "bearish": 0, "neutral": 0}
    )

    rows = db.query(Signal).order_by(Signal.created_at.desc()).limit(500).all()
    for row in rows:
        bucket = grouped[row.agent]
        bucket["signals"] += 1
        bucket["confidence"] += row.confidence
        vote = _vote_for_signal_row(row)
        bucket[vote] += 1

    agents = []
    for agent, stats in grouped.items():
        signals = max(1, stats["signals"])
        bias = max(("bullish", "bearish", "neutral"), key=lambda key: stats[key])
        agents.append(
            {
                "name": agent,
                "agentId": str(AGENT_NAME_TO_ID.get(agent, "")) or None,
                "signals": stats["signals"],
                "averageConfidence": round(stats["confidence"] / signals, 2),
                "bias": bias,
                "bullish": stats["bullish"],
                "bearish": stats["bearish"],
                "neutral": stats["neutral"],
                "source": "signals",
            }
        )

    ordered: list[dict[str, Any]] = []
    by_name = {row["name"]: row for row in agents}
    for agent_name in PANEL_AGENT_ORDER:
        if agent_name in by_name:
            ordered.append(by_name[agent_name])
    for row in agents:
        if row["name"] not in PANEL_AGENT_ORDER:
            ordered.append(row)
    return ordered


def get_agent_performance(db: Session) -> list[dict[str, Any]]:
    onchain = get_agent_performance_from_chain(db)
    signal_agents = get_agent_performance_from_signals(db)
    if onchain:
        onchain_names = {row["name"] for row in onchain}
        onchain_ids = {str(row["agentId"]) for row in onchain if row.get("agentId")}
        for row in signal_agents:
            agent_id = row.get("agentId")
            if row["name"] in onchain_names:
                continue
            if agent_id and str(agent_id) in onchain_ids:
                continue
            onchain.append(row)
        return onchain
    return signal_agents


def get_recent_activity(db: Session, limit: int = 12) -> list[dict[str, Any]]:
    events = list_indexed_events(db, limit=limit)
    if events:
        return [
            {
                "type": item["event"].lower(),
                "message": _event_message(item),
                "tx_hash": item["tx_hash"],
                "block_number": item["block_number"],
            }
            for item in events
        ]

    rows = db.query(Signal).order_by(Signal.created_at.desc()).limit(limit).all()
    return [
        {
            "type": "signal",
            "message": f"{row.agent}: {row.signal}",
            "tx_hash": row.tx_hash,
            "block_number": None,
        }
        for row in rows
    ]


AGENT_CONSENSUS_WEIGHTS = {
    "WhaleAgent": 2.0,
    "RiskAgent": 1.0,
    "BridgeAgent": 1.0,
}


def _weighted_consensus_from_signals(signals: list[Signal]) -> tuple[str, int, float]:
    """Same weighting idea as ConsensusAgent: confidence-weighted directional score."""
    score = 0.0
    total_weight = 0.0
    for signal in signals:
        vote = _vote_for_signal_row(signal)
        weight = AGENT_CONSENSUS_WEIGHTS.get(signal.agent, 1.0) * float(signal.confidence)
        total_weight += weight
        if vote == "bullish":
            score += weight
        elif vote == "bearish":
            score -= weight

    if total_weight <= 0:
        return "neutral", 0, 0.0

    index = score / total_weight
    if index > 0.15:
        prediction = "bullish"
    elif index < -0.15:
        prediction = "bearish"
    else:
        prediction = "neutral"
    confidence = min(100, max(1, int(abs(index) * 100)))
    return prediction, confidence, round(index, 4)


def _prediction_accuracy(prediction: str, outcome: str) -> tuple[bool, str]:
    """
    Full match when consensus direction equals WhaleAgent.
    Partial credit when consensus is neutral but whale only nudges bullish/bearish without risk conflict.
    """
    if prediction == outcome:
        return True, "aligned"
    if prediction == "neutral" and outcome in {"bullish", "bearish"}:
        return False, "undercalled"
    if outcome == "neutral" and prediction in {"bullish", "bearish"}:
        return False, "overcalled"
    return False, "conflict"


def get_consensus_predictions_from_signals(db: Session, limit: int = 50) -> list[dict[str, Any]]:
    rows = db.query(Signal).order_by(Signal.created_at.desc()).limit(500).all()
    grouped: dict[str, list[Signal]] = defaultdict(list)
    for row in rows:
        grouped[row.tx_hash].append(row)

    predictions: list[dict[str, Any]] = []
    for tx_hash, signals in grouped.items():
        if len(signals) < 2:
            continue

        prediction, confidence, consensus_index = _weighted_consensus_from_signals(signals)
        whale = next((signal for signal in signals if signal.agent == "WhaleAgent"), None)
        risk = next((signal for signal in signals if signal.agent == "RiskAgent"), None)
        outcome = _vote_for_signal_row(whale) if whale else prediction
        accurate, match_type = _prediction_accuracy(prediction, outcome)
        latest = max(signal.created_at for signal in signals)

        vote_tally = {"bullish": 0, "bearish": 0, "neutral": 0}
        for signal in signals:
            vote_tally[_vote_for_signal_row(signal)] += 1

        predictions.append(
            {
                "id": abs(hash(tx_hash)) % 1_000_000,
                "date": latest.strftime("%Y-%m-%d %H:%M"),
                "epoch": 0,
                "prediction": prediction,
                "confidence": confidence,
                "consensusIndex": consensus_index,
                "priceTarget": f"CI {consensus_index:+.2f} → {prediction}",
                "actualPrice": (
                    f"Whale: {outcome} ({whale.signal})"
                    if whale
                    else f"Outcome {outcome}"
                ),
                "accurate": accurate,
                "matchType": match_type,
                "voteTally": vote_tally,
                "riskFlag": risk.signal if risk else None,
                "tx_hash": tx_hash,
                "agent_count": len(signals),
                "source": "signals",
            }
        )

    predictions.sort(key=lambda row: row["date"], reverse=True)
    return predictions[:limit]


def get_consensus_predictions(db: Session, limit: int = 50) -> list[dict[str, Any]]:
    rows = (
        db.query(IndexedEvent)
        .filter(IndexedEvent.event_name == "EpochFinalised")
        .order_by(IndexedEvent.block_number.desc())
        .limit(limit)
        .all()
    )
    if rows:
        predictions = []
        for row in rows:
            args = _parse_args(row)
            index = float(args.get("consensusIndex", 0))
            prediction = "bullish" if index > 0 else "bearish" if index < 0 else "neutral"
            predictions.append(
                {
                    "id": row.id,
                    "date": datetime.fromtimestamp(row.block_timestamp, tz=timezone.utc).strftime("%Y-%m-%d %H:%M"),
                    "epoch": int(args.get("epoch", 0)),
                    "prediction": prediction,
                    "confidence": min(100, int(args.get("voterCount", 0)) * 10 or 50),
                    "priceTarget": f"CI {index}",
                    "actualPrice": f"Epoch {args.get('epoch', 0)}",
                    "accurate": index >= 0,
                    "source": "onchain",
                }
            )
        return predictions
    return get_consensus_predictions_from_signals(db, limit=limit)


def _event_message(item: dict[str, Any]) -> str:
    event = item["event"]
    args = item.get("args") or {}
    if event == "VoteCast":
        direction = VOTE_DIRECTION_LABELS.get(int(args.get("direction", 2)), "neutral")
        return f"Agent #{args.get('agentId')} voted {direction} ({args.get('confidence', 0)}%)"
    if event == "WalletClassified":
        return f"Wallet classified by agent #{args.get('agentId')}"
    if event == "EpochFinalised":
        return f"Epoch {args.get('epoch')} finalised on-chain"
    if event == "Registered":
        return f"Agent #{args.get('agentId')} registered"
    if event == "FeedbackGiven":
        return f"Feedback recorded for agent #{args.get('agentId')}"
    if event == "ValidationRecorded":
        return f"Validation recorded for agent #{args.get('agentId')}"
    return event
