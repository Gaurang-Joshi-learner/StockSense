# StockSense — India Algo Trading Platform

NSE/BSE-first algorithmic stock analysis with backtesting, options pricing, and paper trading.

## Quick Start

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows
pip install -r requirements.txt
cp .env.example .env             # fill in MONGODB_URL and SECRET_KEY
uvicorn api:app --reload --port 8000
```

Generate SECRET_KEY:
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

### Frontend
```bash
cd frontend
npm install
echo "VITE_API_URL=http://localhost:8000" > .env.local
npm run dev
```

### MongoDB
Install MongoDB locally OR use MongoDB Atlas free tier.
Set MONGODB_URL in backend/.env

## Features
- NSE/BSE + US stocks via yfinance (.NS suffix auto-added)
- 4 strategies: Momentum, Mean Reversion, Trend Following, Breakout
- Walk-forward validated XGBoost ML signal (data leakage fixed)
- Event-driven backtester: Sharpe, Sortino, CAGR, max drawdown
- Black-Scholes options pricer + full Greeks
- Strategy P&L diagrams: straddle, iron condor, bull call spread
- Multi-stock Nifty50/Next50 screener in parallel
- Paper trading portfolio with real-time price updates
- WebSocket live price streaming
- JWT + Google OAuth

## Project Structure
```
stocksense/
├── engine/           Pure Python analysis engine
│   ├── data/         yfinance unified fetcher (NSE/BSE/US)
│   ├── indicators/   Technical indicators + Black-Scholes options
│   ├── strategies/   4 pluggable trading strategies
│   ├── backtester/   Event-driven backtesting engine
│   └── screener/     Multi-stock parallel screener
├── backend/          FastAPI + MongoDB
│   ├── auth/         JWT + Google OAuth
│   ├── db/           Motor async MongoDB client
│   ├── routers/      stocks, backtest, screener, options, portfolio, watchlist
│   └── websockets/   Live price WebSocket
└── frontend/         React + Vite + Tailwind
    └── src/
        ├── pages/    Dashboard, StockDetail, Backtest, Screener, Options, Portfolio
        ├── components/ Navbar, ProtectedRoute
        ├── context/  AuthContext
        └── lib/      axios api client, utils

## Deploy
Backend → Railway: connect GitHub, add PostgreSQL, set env vars
Frontend → Vercel: connect GitHub, set VITE_API_URL to Railway URL

## Data Leakage Fix
Original Trading_Bot.py included Future_Close in ML features = fake 86% accuracy.
This version uses walk-forward cross-validation. Real accuracy: 52-58% (honest).
