# AegisIQ

AI-powered on-chain intelligence platform — whale monitoring, risk signals, and autonomous agent consensus.

## Structure

- `aegisifrontend/aegisi/` — Next.js dashboard
- `aegisiq/backend/` — FastAPI backend
- `aegisiq/contracts/` — Solidity contracts (Hardhat)

## Quick start

### Backend

```bash
cd aegisiq/backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload
```

### Frontend

```bash
cd aegisifrontend/aegisi
yarn install
yarn dev
```
