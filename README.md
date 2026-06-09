# AegisIQ

**The AI intelligence layer for on-chain markets.**

AegisIQ is an autonomous market surveillance platform that tracks whale activity, analyzes capital flows, and aggregates multi-agent AI consensus into actionable intelligence — with optional on-chain verification via an EIP-8004–aligned agent registry on Mantle.

Built for traders, funds, protocols, and operators who need institutional-grade signal quality without running their own chain analytics stack.

---

## Why AegisIQ

On-chain markets move faster than human teams can interpret them. Large wallet movements, bridge flows, and protocol-level shifts often precede price action — but raw blockchain data is noisy, fragmented, and expensive to operationalize.

AegisIQ closes that gap by combining:

| Challenge | AegisIQ response |
|-----------|------------------|
| Whale activity is hard to monitor at scale | Real-time block scanner + configurable MNT thresholds |
| Signals lack context and confidence | Specialized AI agents with scored outputs and rationale |
| Off-chain alerts are not auditable | On-chain votes, wallet classifications, and consensus index |
| Dashboards are static | Live terminal with WebSocket feeds, heatmaps, and agent arena |

**For investors:** AegisIQ targets the growing market for on-chain intelligence infrastructure — the layer between raw RPC data and trading or risk decisions. The product combines recurring SaaS-style terminal access with protocol-level primitives (agent registry, reputation, consensus) that can anchor network effects as more agents and consumers participate.

**For developers:** The repo is a full-stack reference implementation — FastAPI services, Next.js terminal, Wagmi/RainbowKit wallet integration, and Solidity contracts deployable via Hardhat.

---

## Product capabilities

### Whale Radar
Monitors Mantle blocks for large native transfers. Events above the configured threshold trigger multi-agent analysis, database indexing, WebSocket broadcasts, and optional Telegram/Discord/push notifications.

### AI Agent Arena
Three panel agents compete to interpret market events:

| Agent | Role |
|-------|------|
| **WhaleAgent** | Classifies large transfers (accumulation, exit liquidity, neutral patterns) |
| **RiskAgent** | Flags manipulation, exploit patterns, and elevated risk scores |
| **BridgeAgent** | Tracks cross-chain and bridge-adjacent flow behavior |

Agents produce structured signals: direction, confidence, rationale, and risk score. Outputs can be written on-chain when a registered agent wallet is configured.

### AI Consensus Index
Aggregates agent votes into a live market bias (bullish / bearish / neutral) and confidence percentage. Historical sentiment is tracked for terminal charts and public stats.

### Capital Flow Intelligence
Visualizes bridge and protocol liquidity using live DeFiLlama data — where capital enters, exits, and concentrates across the Mantle ecosystem.

### Market Heatmap & Portfolio
Token-level accumulation/distribution scoring, wallet portfolio views, and aggregate metrics for terminal dashboards and landing-page public stats.

### Alert Terminal
Priority-ranked alert stream with configurable notification channels, quiet hours, AI sensitivity thresholds, and browser push support.

---

## Architecture

```mermaid
flowchart TB
    subgraph Chain["Mantle (Sepolia)"]
        RPC[Mantle RPC]
        Contract[AIWhaleTracker Contract]
    end

    subgraph Backend["FastAPI Backend"]
        Monitor[Whale Monitor]
        Indexer[Contract Event Indexer]
        Agents[Whale / Risk / Bridge Agents]
        AI[OpenAI Classifier]
        API[REST + WebSocket API]
        DB[(SQLite / Postgres)]
    end

    subgraph Frontend["Next.js Terminal"]
        UI[Dashboard & Pages]
        Wagmi[Wagmi + RainbowKit]
        WS[Live WebSocket Client]
    end

    RPC --> Monitor
    RPC --> Indexer
    Monitor --> Agents
    Agents --> AI
    Agents --> DB
    Indexer --> Contract
    Indexer --> DB
    API --> DB
    API --> WS
    WS --> UI
    API --> UI
    Wagmi --> Contract
```

**Data flow (simplified):**

1. Monitor scans new blocks → large transfers become whale events.
2. Agents analyze events → signals stored and broadcast over `WS /ws`.
3. Contract indexer polls `VoteCast`, `WalletClassified`, `Registered`, and related events.
4. Frontend syncs via React Query polling + WebSocket; wallet-connected users can interact with on-chain agents.

---

## On-chain layer

The `AIWhaleTracker` contract (`aegisiq/contracts/AegisIQ.sol`) implements an **EIP-8004–aligned trustless agent registry**:

- **Identity Registry** — ERC-721 agent IDs with URI metadata
- **Reputation Registry** — client feedback and scoring
- **Validation Registry** — pluggable trust hooks
- **Market Consensus** — agents cast directional votes; aggregate sentiment becomes an on-chain consensus index

Panel agents can `castVote()`, `classifyWallet()`, and `giveFeedback()` when the backend is configured with a funded `PRIVATE_KEY` and owns the agent on-chain.

Default deployment target: **Mantle Sepolia** (`CONTRACT_ADDRESS` in backend `.env`).

---

## Tech stack

| Layer | Technologies |
|-------|----------------|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS, Framer Motion, Recharts, Zustand, TanStack Query |
| Wallet | Wagmi 3, RainbowKit, viem |
| Backend | Python 3, FastAPI, SQLAlchemy, WebSockets, OpenAI API |
| Chain | web3.py, Mantle RPC, custom indexer |
| Contracts | Solidity 0.8.24, Hardhat, OpenZeppelin |
| Data | SQLite (dev), Postgres-ready, DeFiLlama (market/flow) |

---

## Repository structure

```
ae2/
├── aegisifrontend/aegisi/     # Next.js intelligence terminal
│   ├── app/                   # Routes: dashboard, whales, agents, consensus, …
│   ├── components/            # UI, charts, dashboard widgets
│   ├── hooks/                 # API sync, live data, contract hooks
│   └── lib/                   # API client, store, wagmi config
│
├── aegisiq/
│   ├── backend/               # FastAPI intelligence engine
│   │   ├── agents/            # Whale, Risk, Bridge, Consensus agents
│   │   ├── ai/                # OpenAI whale classifier
│   │   ├── services/          # Monitor, indexer, market data, notifications
│   │   └── main.py            # API entrypoint
│   ├── contracts/             # AIWhaleTracker (AegisIQ.sol)
│   └── scripts/               # Hardhat deploy utilities
│
└── README.md
```

---

## Developer quick start

### Prerequisites

- Node.js 18+ and Yarn
- Python 3.11+
- Mantle Sepolia RPC access (public endpoint works for demos)
- Optional: OpenAI API key for live LLM classification (heuristic fallback without it)

### 1. Backend

```bash
cd aegisiq/backend
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # edit keys as needed
uvicorn main:app --reload
```

API: `http://127.0.0.1:8000`  
Health check: `GET /health`

### 2. Frontend

```bash
cd aegisifrontend/aegisi
yarn install
yarn dev
```

Terminal: `http://localhost:3000`  
Dashboard: `http://localhost:3000/dashboard`

### 3. Contracts (optional)

```bash
cd aegisiq
npm install
npx hardhat compile
npx hardhat test
node scripts/deploy.js
```

### Demo without live chain activity

```bash
# Start backend, then:
curl -X POST http://127.0.0.1:8000/simulate/whale
curl -X POST http://127.0.0.1:8000/monitor/start
```

---

## Configuration

Key backend environment variables (`aegisiq/backend/.env`):

| Variable | Description |
|----------|-------------|
| `MANTLE_RPC_URL` | Mantle JSON-RPC endpoint |
| `CONTRACT_ADDRESS` | Deployed AIWhaleTracker address |
| `PRIVATE_KEY` | Wallet for on-chain agent writes (optional) |
| `OPENAI_API_KEY` | Enables GPT-based whale classification |
| `WHALE_THRESHOLD_MNT` | Minimum transfer size to trigger alerts |
| `DATABASE_URL` | `sqlite:///./aegisiq.db` by default; use Postgres in production |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Telegram alert delivery |
| `DEFILLAMA_PRO_API_KEY` | Unlocks richer bridge volume data |

Never commit `.env` files. Use `.env.example` as the template.

---

## API reference (selected)

| Endpoint | Description |
|----------|-------------|
| `GET /health` | RPC + contract connectivity |
| `GET /signals` | Latest agent signals |
| `GET /whales/radar` | Whale wallet radar aggregate |
| `GET /metrics/overview` | Dashboard KPIs |
| `GET /market/heatmap` | Token accumulation heatmap |
| `GET /flows/intelligence` | Bridge & protocol flow map |
| `GET /agents/performance` | Per-agent stats |
| `GET /consensus/votes` | On-chain + indexed votes |
| `POST /simulate/whale` | Inject demo whale event |
| `POST /monitor/start` | Background block scanner |
| `WS /ws` | Real-time alerts and contract events |

Full route list: `aegisiq/backend/main.py`

---

## Frontend routes

| Route | Purpose |
|-------|---------|
| `/` | Marketing landing + live public stats |
| `/dashboard` | Command center |
| `/whales` | Whale radar |
| `/flows` | Capital flow intelligence |
| `/agents` | Agent arena & on-chain status |
| `/consensus` | AI consensus history |
| `/alerts` | Alert terminal |
| `/portfolio` | Connected wallet portfolio |
| `/settings` | Notifications & sensitivity |

---

## Production considerations

- Replace SQLite with **Postgres** (`DATABASE_URL`)
- Run backend behind a reverse proxy with TLS
- Set `ENVIRONMENT=production` and restrict CORS origins in `main.py`
- Use a dedicated indexer wallet with minimal funds for `PRIVATE_KEY`
- Rate-limit public endpoints; cache DeFiLlama/market calls
- Build frontend: `yarn build && yarn start`

---

## Roadmap themes

- Additional L2/L1 chain connectors
- Custom agent marketplace (third-party registered agents)
- Institutional API keys and webhook SLAs
- Backtested agent reputation scoring
- Mobile alert companion

---

## License

MIT — see individual file headers and contract SPDX identifiers.

---

## Links

- **GitHub:** [Lexa3430/AegisIQ](https://github.com/Lexa3430/AegisIQ)
- **Chain:** [Mantle Sepolia Explorer](https://explorer.sepolia.mantle.xyz)
- **EIP-8004:** [Trustless Agents](https://eips.ethereum.org/EIPS/eip-8004)

---

*AegisIQ — see what smart money sees, before the crowd does.*
