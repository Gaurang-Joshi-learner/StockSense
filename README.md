# StockSense 📈

<div align="center">

![StockSense Banner](https://img.shields.io/badge/StockSense-Algo%20Trading%20Platform-16a34a?style=for-the-badge&logo=trending-up)



[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react)](https://react.dev)
[![MongoDB](https://img.shields.io/badge/MongoDB-Motor-47A248?style=flat-square&logo=mongodb)](https://motor.readthedocs.io)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python)](https://python.org)
[![XGBoost](https://img.shields.io/badge/XGBoost-2.0-orange?style=flat-square)](https://xgboost.readthedocs.io)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

[Features](#features) · [Architecture](#architecture) · [Quick Start](#quick-start) · [API Docs](#api-reference) · [Screenshots](#screenshots)

</div>

---

## Overview

StockSense is a full-stack algorithmic trading analysis platform built for Indian equity markets (NSE/BSE) with US market support. It combines **technical analysis**, **machine learning**, **event-driven backtesting**, **Black-Scholes options pricing**, and **paper trading** into a single production-grade application.

> ⚠️ **Disclaimer:** StockSense is a research and educational tool. It is not a registered investment advisor. All signals, backtests, and paper trades are for informational purposes only. Past performance does not guarantee future results. Do not make financial decisions based solely on this software.

---

## Features

### 📊 Real-Time Stock Analysis
- Unified data layer for **NSE, BSE, and US markets** via yfinance (`.NS` suffix auto-applied)
- **30+ technical indicators** computed per stock: RSI, MACD, Bollinger Bands, ADX, Supertrend, Stochastic, Williams %R, CCI, OBV, VWAP, ATR, EMA/SMA crossovers
- **Intelligent signal aggregation** — each indicator votes BUY/SELL, aggregate strength scored −100 to +100
- **15-minute MongoDB cache** to minimize redundant API calls
- Interactive **TradingView Lightweight Charts** candlestick visualization with volume overlay

### 🤖 Machine Learning Signal (XGBoost)
- **Walk-forward cross-validation** (5-fold TimeSeriesSplit) for honest performance estimation
- **25 lag-safe features** — zero data leakage (Future_Close deliberately excluded)
- Predicts 5-day forward price direction with buy probability score
- Honest accuracy: **52–58%** on out-of-sample data (vs fake 86% from leaky models)
- Feature importance ranking per stock

### 📉 Strategy Backtester
Event-driven backtesting engine with realistic market simulation:

| Strategy | Entry Signal | Exit Signal |
|---|---|---|
| **RSI + MACD Momentum** | RSI < 30 + MACD bullish crossover | RSI > 70 + MACD bearish crossover |
| **Bollinger Mean Reversion** | Price near lower band + RSI < 35 | Price near upper band + RSI > 65 |
| **EMA Crossover + ADX** | EMA21 > EMA50 + ADX > 25 | EMA21 < EMA50 + ADX > 25 |
| **Volume Breakout** | 20-day high break + volume > 1.5× avg | 20-day low break + volume > 1.5× avg |

**Risk management:** configurable position sizing, stop-loss, take-profit, 0.1% slippage, 0.2% commission

**Performance metrics:** Total Return, CAGR, Sharpe Ratio, Sortino Ratio, Calmar Ratio, Max Drawdown, Win Rate, Profit Factor, Expectancy

### 🔍 Stock Screener
- Scans **Nifty50 or Nifty Next50** universe in parallel (ThreadPoolExecutor, 8 workers)
- Filter by any of the 4 strategies and BUY/SELL signal direction
- Results ranked by signal strength
- One-click navigation to full stock detail page
- Runtime: ~30–60 seconds for Nifty50

### 📐 Options Calculator
Three tools powered by **Black-Scholes pricing**:

**Option Pricer**
- Price any call or put with full Greeks: Δ Delta, Γ Gamma, Θ Theta, V Vega, ρ Rho
- ITM/ATM/OTM classification, intrinsic vs time value breakdown
- Default risk-free rate: 6.5% (RBI repo rate)

**Strategy P&L Diagrams**
Interactive payoff charts at expiry for:
- Long Call / Long Put
- Bull Call Spread
- Long Straddle
- Iron Condor

**Options Chain**
- Full chain table for any spot price and expiry
- 11 strikes around ATM with call/put price + Greeks
- ATM strike highlighted

### 💼 Paper Trading Portfolio
- Virtual ₹10,00,000 starting capital
- Long and Short positions on any NSE/BSE/US stock
- Entry at current live market price
- Optional stop-loss and take-profit per position
- Real-time unrealized P&L with live price refresh
- Full trade history with realized P&L

### 📡 Live WebSocket Prices
- Real-time price streaming at `/ws/price/{ticker}`
- Broadcasts: price, change, change%, volume, OHLC, timestamp
- 5-second polling cycle

### 🔐 Authentication
- Email + password with bcrypt hashing
- JWT access tokens (60 min) + refresh tokens (30 days)
- Auto token refresh — seamless session management
- Google OAuth single sign-on

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Browser (React)                         │
│  Dashboard │ StockDetail │ Backtest │ Screener │ Options │ Portfolio │
└──────────────────────────┬──────────────────────────────────────┘
                           │ REST + WebSocket
┌──────────────────────────▼──────────────────────────────────────┐
│                      FastAPI Backend                             │
│  /auth  /stocks  /backtest  /screener  /options  /portfolio     │
│  /watchlist  /ws/price/{ticker}                                 │
└──────────┬──────────────────────────────────────┬───────────────┘
           │                                      │
┌──────────▼──────────┐               ┌───────────▼───────────────┐
│      MongoDB         │               │      Python Engine         │
│  users              │               │  engine/data/fetcher.py    │
│  watchlists         │               │  engine/indicators/        │
│  backtests          │               │  engine/strategies/        │
│  paper_portfolios   │               │  engine/backtester/        │
│  analysis_cache     │               │  engine/screener/          │
└─────────────────────┘               └───────────────────────────┘
                                                   │
                                      ┌────────────▼──────────────┐
                                      │      yfinance API          │
                                      │  NSE (.NS) / BSE (.BO)    │
                                      │  US stocks (plain ticker)  │
                                      └───────────────────────────┘
```

### Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React 18 + Vite + Tailwind CSS | UI framework |
| Charts | TradingView Lightweight Charts | OHLCV candlestick rendering |
| Backend | FastAPI 0.111 | REST API + WebSockets |
| Database | MongoDB + Motor (async) | Document store + caching |
| ML | XGBoost + scikit-learn | Signal prediction |
| Indicators | ta (Technical Analysis Library) | RSI, MACD, BB, ADX, etc. |
| Options | Custom Black-Scholes (scipy) | Options pricing + Greeks |
| Data | yfinance 0.2.40 | NSE/BSE/US market data |
| Auth | python-jose + passlib | JWT + bcrypt |
| Deployment | Railway (backend) + Vercel (frontend) | Cloud hosting |

---

## Project Structure

```
stocksense/
├── engine/                         # Pure Python analysis engine
│   ├── data/
│   │   └── fetcher.py              # Unified NSE/BSE/US data fetcher
│   ├── indicators/
│   │   ├── technical.py            # 30+ technical indicators
│   │   └── options.py              # Black-Scholes pricing + Greeks
│   ├── strategies/
│   │   ├── base.py                 # Abstract strategy base class
│   │   ├── momentum.py             # RSI + MACD strategy
│   │   ├── mean_reversion.py       # Bollinger Band strategy
│   │   ├── trend_following.py      # EMA crossover + ADX
│   │   ├── breakout.py             # Volume breakout strategy
│   │   └── ml_strategy.py          # XGBoost walk-forward model
│   ├── backtester/
│   │   ├── engine.py               # Event-driven backtesting loop
│   │   └── metrics.py              # Sharpe, Sortino, drawdown, etc.
│   └── screener/
│       └── screener.py             # Parallel multi-stock screener
│
├── backend/                        # FastAPI application
│   ├── api.py                      # App entry point + WebSocket route
│   ├── requirements.txt
│   ├── .env.example
│   ├── auth/
│   │   ├── dependencies.py         # JWT create/decode/verify
│   │   └── router.py               # Register, login, refresh, Google OAuth
│   ├── db/
│   │   └── client.py               # Motor async MongoDB client + settings
│   ├── routers/
│   │   ├── stocks.py               # OHLCV + indicators + ML signal
│   │   ├── backtest.py             # Run + retrieve backtests (background)
│   │   ├── screener.py             # Screen Nifty universe
│   │   ├── options.py              # Price + chain + payoff + IV
│   │   ├── portfolio.py            # Paper trading CRUD
│   │   └── watchlist.py            # Watchlist CRUD
│   └── websockets/
│       └── live.py                 # WebSocket price broadcaster
│
└── frontend/                       # React + Vite application
    ├── src/
    │   ├── App.jsx                 # Route definitions
    │   ├── context/
    │   │   └── AuthContext.jsx     # Global auth state + token management
    │   ├── lib/
    │   │   ├── api.js              # Axios instance + auto token refresh
    │   │   └── utils.js            # Currency formatting, signal colors
    │   ├── components/
    │   │   ├── Navbar.jsx          # Top navigation
    │   │   └── ProtectedRoute.jsx  # Auth guard
    │   └── pages/
    │       ├── Dashboard.jsx       # Watchlist with live signals
    │       ├── StockDetail.jsx     # Chart + indicators + ML signal
    │       ├── Backtest.jsx        # Strategy backtester + equity curve
    │       ├── Screener.jsx        # Multi-stock filter table
    │       ├── Options.jsx         # Pricer + chain + P&L diagram
    │       └── Portfolio.jsx       # Paper trading portfolio
    └── package.json
```

---

## Quick Start

### Prerequisites
- Python 3.12+
- Node.js 18+
- MongoDB (local install or [Atlas free tier](https://www.mongodb.com/atlas))

### 1. Clone the repository
```bash
git clone https://github.com/yourusername/stocksense.git
cd stocksense
```

### 2. Backend setup
```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Edit `.env`:
```env
MONGODB_URL=mongodb://localhost:27017
DB_NAME=stocksense
SECRET_KEY=your_64_char_secret_key_here
FRONTEND_URL=http://localhost:5173
```

Generate SECRET_KEY:
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Start backend:
```bash
uvicorn api:app --reload --port 8000
```

API docs available at `http://localhost:8000/docs`

### 3. Frontend setup
```bash
cd frontend
npm install
cp .env.example .env.local
```

Edit `.env.local`:
```env
VITE_API_URL=http://localhost:8000
```

Start frontend:
```bash
npm run dev
```

Open `http://localhost:5173`

### 4. (Optional) Google OAuth setup
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create project → APIs & Services → Credentials → OAuth 2.0 Client ID
3. Add `http://localhost:8000/auth/google/callback` to authorized redirect URIs
4. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to `.env`

---

## API Reference

Full interactive docs at `http://localhost:8000/docs` (Swagger UI)

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Email + password registration |
| POST | `/auth/login` | Login, returns JWT tokens |
| POST | `/auth/refresh` | Refresh access token |
| GET  | `/auth/me` | Get current user |
| GET  | `/auth/google` | Google OAuth redirect |

### Stocks
| Method | Endpoint | Description |
|---|---|---|
| GET | `/stocks/{ticker}` | OHLCV + all indicators + signal summary |
| GET | `/stocks/{ticker}/info` | Fundamental data (P/E, P/B, ROE, etc.) |
| GET | `/stocks/{ticker}/ml-signal` | XGBoost walk-forward prediction |
| POST | `/stocks/compare` | Side-by-side multi-stock comparison |

### Backtest
| Method | Endpoint | Description |
|---|---|---|
| POST | `/backtest/run` | Queue backtest (runs in background) |
| GET  | `/backtest/` | List all user's backtests |
| GET  | `/backtest/{id}` | Get backtest result |
| DELETE | `/backtest/{id}` | Delete backtest |

### Options
| Method | Endpoint | Description |
|---|---|---|
| POST | `/options/price` | Black-Scholes price + Greeks |
| POST | `/options/chain` | Full options chain for given spot/expiry |
| POST | `/options/payoff` | Strategy P&L diagram data |
| POST | `/options/iv` | Calculate implied volatility |

### Screener
| Method | Endpoint | Description |
|---|---|---|
| POST | `/screener/run` | Run screener across Nifty50/Next50 |
| GET  | `/screener/tickers` | Available tickers and strategies |

### Portfolio & Watchlist
| Method | Endpoint | Description |
|---|---|---|
| GET  | `/portfolio/` | Get portfolio with live P&L |
| POST | `/portfolio/open` | Open paper trade |
| POST | `/portfolio/close` | Close paper trade |
| POST | `/portfolio/reset` | Reset to ₹10,00,000 |
| GET  | `/watchlist/` | Get watchlist |
| POST | `/watchlist/add` | Add ticker |
| DELETE | `/watchlist/{ticker}` | Remove ticker |

### WebSocket
```
ws://localhost:8000/ws/price/{ticker}?exchange=NSE
```
Streams price updates every 5 seconds.

---

## Deployment

### Backend → Railway
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway new
railway add --database mongodb
railway up
```

Set environment variables in Railway dashboard from `.env.example`

### Frontend → Vercel
```bash
# Install Vercel CLI
npm install -g vercel

cd frontend
vercel --prod
```

Set `VITE_API_URL` to your Railway backend URL in Vercel environment variables.

---

## Key Technical Decisions

**Why FastAPI over Express.js?**
The analysis engine is pure Python. Having Express spawn Python subprocesses (as in the original) is slow, fragile, and unnecessary. FastAPI gives native Python async with better performance and auto-generated API docs.

**Why MongoDB over PostgreSQL?**
Stock data and backtest results are naturally document-shaped with variable schema (different indicators, different result structures). MongoDB's JSONB flexibility avoids complex migrations when adding new features.

**Why custom backtester over backtrader?**
backtrader is powerful but has a steep learning curve and generates hard-to-explain code. A custom event-driven engine in ~150 lines is transparent, easier to explain in interviews, and directly demonstrates understanding of how backtesting works.

**Data leakage fix (critical):**
The original `Trading_Bot.py` included `Future_Close` in ML features, producing a fraudulent 86% accuracy. Removing it and applying walk-forward cross-validation gives honest 52–58% — which is actually meaningful on financial data and far more defensible.

---

## Roadmap

- [ ] Zerodha Kite API integration for live order execution
- [ ] LSTM / Transformer model for price sequence prediction
- [ ] Earnings calendar and event-driven alerts
- [ ] Sector rotation analysis (Nifty sector indices)
- [ ] Portfolio optimization (Markowitz mean-variance)
- [ ] Multi-leg options strategy builder
- [ ] SMS/email alerts on signal triggers
- [ ] Mobile app (React Native)

---



[![GitHub](https://img.shields.io/badge/GitHub-Gaurang--Joshi--learner-181717?style=flat-square&logo=github)](https://github.com/Gaurang-Joshi-learner)

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">
  <sub>Built with Python, FastAPI, React, MongoDB, and yfinance · NSE/BSE/US Markets</sub>
</div>
