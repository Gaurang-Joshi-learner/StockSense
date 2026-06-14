import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional, List
from auth.dependencies import get_current_user
from engine.screener.screener import run_screener, STRATEGIES
from engine.data.fetcher import NIFTY50_TICKERS, NIFTY_NEXT50

router = APIRouter(prefix="/screener", tags=["screener"])

class ScreenerRequest(BaseModel):
    tickers: Optional[List[str]] = None
    strategy: str = "momentum"; timeframe: str = "1y"
    exchange: str = "NSE"; signal_filter: str = "BUY"
    universe: str = "nifty50"

@router.post("/run")
async def run_screen(req: ScreenerRequest, current_user: dict = Depends(get_current_user)):
    if req.tickers:
        tickers = [t.upper() for t in req.tickers]
    elif req.universe == "nifty50":      tickers = NIFTY50_TICKERS
    elif req.universe == "nifty_next50": tickers = NIFTY_NEXT50
    else:                                tickers = NIFTY50_TICKERS + NIFTY_NEXT50
    results = run_screener(tickers=tickers, strategy_name=req.strategy,
                           timeframe=req.timeframe, exchange=req.exchange,
                           signal_filter=req.signal_filter)
    return {"universe":req.universe,"strategy":req.strategy,"signal_filter":req.signal_filter,
            "total_screened":len(tickers),"matches":len(results),"results":results}

@router.get("/tickers")
async def get_tickers(current_user: dict = Depends(get_current_user)):
    return {"nifty50":NIFTY50_TICKERS,"nifty_next50":NIFTY_NEXT50,"strategies":list(STRATEGIES.keys())}
