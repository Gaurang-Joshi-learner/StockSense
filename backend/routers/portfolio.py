import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import uuid
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from datetime import datetime
from typing import Optional
from db.client import get_db
from auth.dependencies import get_current_user
from engine.data.fetcher import fetch_ohlcv

router = APIRouter(prefix="/portfolio", tags=["portfolio"])

class OpenReq(BaseModel):
    ticker: str; exchange: str = "NSE"; direction: str = "LONG"
    quantity: float; stop_loss: Optional[float] = None; take_profit: Optional[float] = None

class CloseReq(BaseModel):
    ticker: str

async def _get_or_create(user_id, db):
    p = await db.paper_portfolios.find_one({"user_id":user_id})
    if not p:
        p = {"id":str(uuid.uuid4()),"user_id":user_id,"portfolio_name":"Paper Portfolio",
             "initial_capital":1_000_000.0,"current_capital":1_000_000.0,
             "positions":[],"closed_trades":[],"total_pnl":0.0,
             "created_at":datetime.utcnow(),"updated_at":datetime.utcnow()}
        await db.paper_portfolios.insert_one(p)
    return p

@router.get("/")
async def get_portfolio(current_user: dict = Depends(get_current_user)):
    db = get_db()
    p  = await _get_or_create(current_user["id"], db)
    positions = p.get("positions", [])
    total_unrealized = 0.0
    for pos in positions:
        try:
            df = fetch_ohlcv(pos["ticker"], "1d", pos.get("exchange","NSE"))
            cp = float(df["Close"].iloc[-1])
            pos["current_price"] = round(cp,2)
            pnl = (cp - pos["entry_price"]) * pos["quantity"]
            if pos["direction"] == "SHORT": pnl = -pnl
            pos["unrealized_pnl"] = round(pnl,2)
            pos["return_pct"] = round((cp-pos["entry_price"])/pos["entry_price"]*100,2)
            total_unrealized += pnl
        except: pass
    closed  = p.get("closed_trades", [])
    realized = sum(t.get("pnl",0) for t in closed)
    p.pop("_id", None)
    p["positions"] = positions
    p["total_unrealized_pnl"] = round(total_unrealized,2)
    p["total_realized_pnl"]   = round(realized,2)
    p["total_portfolio_value"] = round(p["current_capital"]+total_unrealized,2)
    return p

@router.post("/open")
async def open_trade(req: OpenReq, current_user: dict = Depends(get_current_user)):
    db = get_db()
    p  = await _get_or_create(current_user["id"], db)
    try:
        df = fetch_ohlcv(req.ticker.upper(), "1d", req.exchange)
        ep = float(df["Close"].iloc[-1])
    except Exception as e:
        raise HTTPException(400, f"Cannot fetch price for {req.ticker}: {e}")
    cost = ep * req.quantity
    if cost > p["current_capital"]:
        raise HTTPException(400, f"Insufficient capital. Need ₹{cost:,.2f}, have ₹{p['current_capital']:,.2f}")
    position = {"id":str(uuid.uuid4()),"ticker":req.ticker.upper(),"exchange":req.exchange,
                "direction":req.direction,"entry_price":round(ep,2),"quantity":req.quantity,
                "stop_loss":req.stop_loss,"take_profit":req.take_profit,
                "entry_date":datetime.utcnow().isoformat(),"current_price":round(ep,2),"unrealized_pnl":0.0}
    await db.paper_portfolios.update_one({"user_id":current_user["id"]},
        {"$push":{"positions":position},"$inc":{"current_capital":-cost},"$set":{"updated_at":datetime.utcnow()}})
    return {"message":"Position opened","position":position,"entry_price":ep}

@router.post("/close")
async def close_trade(req: CloseReq, current_user: dict = Depends(get_current_user)):
    db = get_db()
    p  = await _get_or_create(current_user["id"], db)
    pos = next((x for x in p.get("positions",[]) if x["ticker"]==req.ticker.upper()), None)
    if not pos: raise HTTPException(404, f"No open position for {req.ticker}")
    try:
        df = fetch_ohlcv(req.ticker.upper(), "1d", pos.get("exchange","NSE"))
        xp = float(df["Close"].iloc[-1])
    except Exception as e: raise HTTPException(400, str(e))
    pnl = (xp-pos["entry_price"])*pos["quantity"]
    if pos["direction"]=="SHORT": pnl=-pnl
    closed = {**pos,"exit_price":round(xp,2),"exit_date":datetime.utcnow().isoformat(),
              "pnl":round(pnl,2),"return_pct":round((xp-pos["entry_price"])/pos["entry_price"]*100,2)}
    new_positions = [x for x in p.get("positions",[]) if x["ticker"]!=req.ticker.upper()]
    await db.paper_portfolios.update_one({"user_id":current_user["id"]},
        {"$set":{"positions":new_positions,"updated_at":datetime.utcnow()},
         "$push":{"closed_trades":closed},"$inc":{"current_capital":xp*pos["quantity"],"total_pnl":pnl}})
    return {"message":"Position closed","exit_price":xp,"pnl":round(pnl,2)}

@router.post("/reset")
async def reset(current_user: dict = Depends(get_current_user)):
    db = get_db()
    await db.paper_portfolios.update_one({"user_id":current_user["id"]},
        {"$set":{"current_capital":1_000_000.0,"positions":[],"closed_trades":[],"total_pnl":0.0,"updated_at":datetime.utcnow()}})
    return {"message":"Portfolio reset to ₹10,00,000"}
