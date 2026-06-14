import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import pandas as pd
from fastapi import APIRouter, HTTPException, Depends, Query
from datetime import datetime, timedelta
from db.client import get_db
from auth.dependencies import get_current_user
from engine.data.fetcher import fetch_ohlcv, fetch_stock_info, get_ohlcv_json
from engine.indicators.technical import add_all_indicators, get_signal_summary
from engine.stratergies.ml_strategy import train_model

router = APIRouter(prefix="/stocks", tags=["stocks"])
CACHE_TTL = 15

async def _get_or_fetch(ticker, exchange, timeframe, db):
    cached = await db.analysis_cache.find_one(
        {"ticker":ticker,"exchange":exchange,"timeframe":timeframe,
         "expires_at":{"$gt":datetime.utcnow()}})
    if cached:
        cached.pop("_id", None)
        return cached
    df      = fetch_ohlcv(ticker, timeframe, exchange)
    df      = add_all_indicators(df)
    summary = get_signal_summary(df)
    ohlcv   = get_ohlcv_json(df)
    latest  = df.iloc[-1]
    ind_latest = {}
    for col in df.columns:
        if col not in ["Open","High","Low","Close","Volume"]:
            v = latest[col]
            ind_latest[col] = round(float(v),4) if not pd.isna(v) else None
    doc = {"ticker":ticker,"exchange":exchange,"timeframe":timeframe,
           "cached_at":datetime.utcnow(),
           "expires_at":datetime.utcnow()+timedelta(minutes=CACHE_TTL),
           "signal_summary":summary,"indicators_latest":ind_latest,"ohlcv_json":ohlcv[-500:]}
    await db.analysis_cache.replace_one(
        {"ticker":ticker,"exchange":exchange,"timeframe":timeframe}, doc, upsert=True)
    return doc

@router.get("/{ticker}")
async def get_stock(ticker: str, exchange: str = Query("NSE"), timeframe: str = Query("1y"),
                    current_user: dict = Depends(get_current_user)):
    db = get_db()
    try:
        data = await _get_or_fetch(ticker.upper(), exchange, timeframe, db)
        return {"ticker":ticker.upper(),"exchange":exchange,"timeframe":timeframe,
                "signal_summary":data["signal_summary"],"ohlcv":data["ohlcv_json"],
                "indicators":data.get("indicators_latest",{}),"cached_at":data["cached_at"].isoformat()}
    except ValueError as e: raise HTTPException(400, str(e))
    except Exception as e:  raise HTTPException(500, f"Data fetch failed: {e}")

@router.get("/{ticker}/info")
async def get_stock_info(ticker: str, exchange: str = Query("NSE"),
                         current_user: dict = Depends(get_current_user)):
    try: return fetch_stock_info(ticker.upper(), exchange)
    except Exception as e: raise HTTPException(500, str(e))

@router.get("/{ticker}/ml-signal")
async def get_ml_signal(ticker: str, exchange: str = Query("NSE"), timeframe: str = Query("1y"),
                        current_user: dict = Depends(get_current_user)):
    try:
        df  = fetch_ohlcv(ticker.upper(), timeframe, exchange)
        df  = add_all_indicators(df)
        res = train_model(df)
        return {"ticker":ticker.upper(),"exchange":exchange,"ml_signal":res["metrics"]}
    except Exception as e: raise HTTPException(500, str(e))

@router.post("/compare")
async def compare_stocks(tickers: list[str], exchange: str = Query("NSE"),
                         timeframe: str = Query("1y"), current_user: dict = Depends(get_current_user)):
    results = []
    for t in tickers[:10]:
        try:
            df = fetch_ohlcv(t.upper(), timeframe, exchange)
            df = add_all_indicators(df)
            s  = get_signal_summary(df)
            results.append({"ticker":t.upper(),"signal":s["signal"],"strength":s["strength"],
                            "rsi":s.get("latest_rsi"),"adx":s.get("latest_adx"),
                            "close":s.get("latest_close"),"volume_ratio":s.get("volume_ratio")})
        except: pass
    return results
