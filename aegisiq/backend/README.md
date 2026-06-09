# AegisIQ Backend

FastAPI backend for the AegisIQ on-chain intelligence layer.

## Setup

```bash
cd /Users/kenzman/Desktop/ae2/aegisiq/backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload
```

## Useful Endpoints

- `GET /health` checks RPC and contract connectivity.
- `POST /simulate/whale` creates a demo whale event and broadcasts it over WebSocket.
- `POST /monitor/scan-once` scans new Mantle blocks once.
- `POST /monitor/start` starts the polling monitor in the background.
- `GET /whales`, `/transactions`, `/signals` return recent database records.
- `GET /metrics/overview`, `/market/heatmap`, `/flows/intelligence`, `/portfolio/{wallet}`, `/agents/performance`, `/consensus/history`, `/stats/public` serve live aggregates.
- `GET /consensus/votes`, `/events/contract`, `/activity/recent` return indexed on-chain history.
- `GET /indexer/status` and `POST /indexer/scan-once` control the contract event indexer.
- `WS /ws` streams whale alerts and contract events.
- The contract event indexer starts automatically when RPC is connected.

## Contract Writes

`castVote()` and `classifyWallet()` are only sent when:

- `PRIVATE_KEY` is set in `backend/.env`
- the request/event includes a valid `agent_id`
- that wallet owns the agent on-chain

The backend defaults to SQLite for demos. Set `DATABASE_URL=postgresql://...` when your Postgres database is ready.
