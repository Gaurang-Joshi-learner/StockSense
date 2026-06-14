import uuid
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from datetime import datetime
from typing import Optional
from db.client import get_db
from auth.dependencies import get_current_user

router = APIRouter(prefix="/watchlist", tags=["watchlist"])

class AddReq(BaseModel):
    ticker: str; exchange: str = "NSE"
    notes: Optional[str] = None; alert_price: Optional[float] = None

@router.get("/")
async def get_watchlist(current_user: dict = Depends(get_current_user)):
    db = get_db()
    wl = await db.watchlists.find_one({"user_id":current_user["id"]},{"_id":0})
    return wl or {"user_id":current_user["id"],"items":[]}

@router.post("/add")
async def add_ticker(req: AddReq, current_user: dict = Depends(get_current_user)):
    db   = get_db()
    item = {"ticker":req.ticker.upper(),"exchange":req.exchange,
            "added_at":datetime.utcnow().isoformat(),"notes":req.notes,"alert_price":req.alert_price}
    wl   = await db.watchlists.find_one({"user_id":current_user["id"]})
    if not wl:
        await db.watchlists.insert_one({"id":str(uuid.uuid4()),"user_id":current_user["id"],"items":[item],"created_at":datetime.utcnow()})
    else:
        if req.ticker.upper() in [i["ticker"] for i in wl.get("items",[])]:
            raise HTTPException(409,"Ticker already in watchlist")
        await db.watchlists.update_one({"user_id":current_user["id"]},
            {"$push":{"items":item},"$set":{"updated_at":datetime.utcnow()}})
    return {"message":f"{req.ticker.upper()} added to watchlist"}

@router.delete("/{ticker}")
async def remove_ticker(ticker: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    await db.watchlists.update_one({"user_id":current_user["id"]},{"$pull":{"items":{"ticker":ticker.upper()}}})
    return {"message":f"{ticker.upper()} removed"}
