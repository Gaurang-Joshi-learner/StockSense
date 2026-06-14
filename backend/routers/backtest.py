import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import uuid
from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from pydantic import BaseModel
from datetime import datetime
from typing import Optional
from db.client import get_db
from auth.dependencies import get_current_user
from engine.data.fetcher import fetch_ohlcv
from engine.indicators.technical import add_all_indicators
from engine.stratergies.momentum import MomentumStrategy
from engine.stratergies.mean_reversion import MeanReversionStrategy
from engine.stratergies.trend_following import TrendFollowingStrategy
from engine.stratergies.breakout import BreakoutStrategy
from engine.backtester.engine import BacktestEngine, BacktestConfig

router = APIRouter(prefix="/backtest", tags=["backtest"])
STRATEGIES = {"momentum":MomentumStrategy,"mean_reversion":MeanReversionStrategy,
              "trend":TrendFollowingStrategy,"breakout":BreakoutStrategy}

class BacktestRequest(BaseModel):
    ticker: str; exchange: str = "NSE"; strategy: str = "momentum"
    timeframe: str = "2y"; initial_capital: float = 1_000_000.0
    position_size_pct: float = 0.10; stop_loss_pct: float = 0.05
    take_profit_pct: float = 0.10; commission_pct: float = 0.002
    strategy_params: Optional[dict] = None

async def _run_bg(bt_id, req, user_id):
    db = get_db()
    try:
        await db.backtests.update_one({"id":bt_id},{"$set":{"status":"running"}})
        df      = fetch_ohlcv(req.ticker.upper(), req.timeframe, req.exchange)
        df      = add_all_indicators(df)
        strat   = STRATEGIES.get(req.strategy, MomentumStrategy)(**(req.strategy_params or {}))
        signals = strat.generate_signals(df)
        cfg     = BacktestConfig(initial_capital=req.initial_capital,
                                  position_size_pct=req.position_size_pct,
                                  stop_loss_pct=req.stop_loss_pct,
                                  take_profit_pct=req.take_profit_pct,
                                  commission_pct=req.commission_pct)
        result  = BacktestEngine(cfg).run(df, signals, req.ticker.upper())
        await db.backtests.update_one({"id":bt_id},{"$set":{"status":"done","result":result,"completed_at":datetime.utcnow()}})
    except Exception as e:
        await db.backtests.update_one({"id":bt_id},{"$set":{"status":"failed","error":str(e)}})

@router.post("/run", status_code=201)
async def run_backtest(req: BacktestRequest, bg: BackgroundTasks, current_user: dict = Depends(get_current_user)):
    if req.strategy not in STRATEGIES:
        raise HTTPException(400, f"Unknown strategy. Choose: {list(STRATEGIES.keys())}")
    db    = get_db()
    bt_id = str(uuid.uuid4())
    await db.backtests.insert_one({"id":bt_id,"user_id":current_user["id"],"ticker":req.ticker.upper(),
        "exchange":req.exchange,"strategy":req.strategy,"timeframe":req.timeframe,
        "config":req.dict(),"status":"pending","created_at":datetime.utcnow()})
    bg.add_task(_run_bg, bt_id, req, current_user["id"])
    return {"id":bt_id,"status":"pending"}

@router.get("/")
async def list_backtests(current_user: dict = Depends(get_current_user)):
    db   = get_db()
    docs = await db.backtests.find({"user_id":current_user["id"]},
        {"_id":0,"result.trades":0,"result.equity_curve":0}).sort("created_at",-1).limit(50).to_list(50)
    return docs

@router.get("/{bt_id}")
async def get_backtest(bt_id: str, current_user: dict = Depends(get_current_user)):
    db  = get_db()
    doc = await db.backtests.find_one({"id":bt_id,"user_id":current_user["id"]},{"_id":0})
    if not doc: raise HTTPException(404,"Backtest not found")
    return doc

@router.delete("/{bt_id}", status_code=204)
async def delete_backtest(bt_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    r  = await db.backtests.delete_one({"id":bt_id,"user_id":current_user["id"]})
    if r.deleted_count == 0: raise HTTPException(404,"Backtest not found")
