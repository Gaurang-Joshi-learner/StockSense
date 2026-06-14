import os, sys
sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from db.client import connect_db, close_db, settings
from auth.router import router as auth_router
from routers.stocks import router as stocks_router
from routers.backtest import router as backtest_router
from routers.screener import router as screener_router
from routers.options import router as options_router
from routers.portfolio import router as portfolio_router
from routers.watchlist import router as watchlist_router
from websocket.live import websocket_endpoint

@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    yield
    await close_db()

app = FastAPI(title="StockSense API", version="1.0.0",
              description="India-first Algo Trading Platform", lifespan=lifespan)

app.add_middleware(CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL,"http://localhost:5173"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

app.include_router(auth_router)
app.include_router(stocks_router)
app.include_router(backtest_router)
app.include_router(screener_router)
app.include_router(options_router)
app.include_router(portfolio_router)
app.include_router(watchlist_router)

@app.websocket("/ws/price/{ticker}")
async def price_ws(websocket: WebSocket, ticker: str, exchange: str = "NSE"):
    await websocket_endpoint(websocket, ticker, exchange)

@app.get("/")
def root(): return {"service":"StockSense API","version":"1.0.0","market":"NSE/BSE/US"}

@app.get("/health")
def health(): return {"status":"ok"}
