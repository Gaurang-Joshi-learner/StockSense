import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import numpy as np
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional
from auth.dependencies import get_current_user
from engine.indicators.options import (black_scholes, implied_volatility,
    calculate_options_chain, payoff_diagram, iron_condor_payoff,
    straddle_payoff, bull_call_spread_payoff)

router = APIRouter(prefix="/options", tags=["options"])

class PriceReq(BaseModel):
    spot: float; strike: float; days_to_expiry: int
    volatility: float = 0.25; risk_free_rate: float = 0.065; option_type: str = "call"

class ChainReq(BaseModel):
    spot: float; days_to_expiry: int; volatility: float = 0.25
    risk_free_rate: float = 0.065; n_strikes: int = 11
    strike_interval: Optional[float] = None

class PayoffReq(BaseModel):
    strategy: str; spot: float; params: dict

class IVReq(BaseModel):
    market_price: float; spot: float; strike: float
    days_to_expiry: int; risk_free_rate: float = 0.065; option_type: str = "call"

@router.post("/price")
async def price_option(req: PriceReq, current_user: dict = Depends(get_current_user)):
    T = req.days_to_expiry / 365
    g = black_scholes(req.spot, req.strike, T, req.risk_free_rate, req.volatility, req.option_type)
    mono = ("ATM" if abs(req.spot-req.strike)/req.spot < 0.01 else
            "ITM" if (req.option_type=="call" and req.spot>req.strike) or (req.option_type=="put" and req.spot<req.strike) else "OTM")
    return {"price":g.price,"delta":g.delta,"gamma":g.gamma,"theta":g.theta,"vega":g.vega,"rho":g.rho,
            "moneyness":mono,
            "intrinsic":round(max(req.spot-req.strike,0) if req.option_type=="call" else max(req.strike-req.spot,0),2),
            "time_value":round(g.price - max(req.spot-req.strike,0) if req.option_type=="call" else g.price - max(req.strike-req.spot,0),2)}

@router.post("/chain")
async def options_chain(req: ChainReq, current_user: dict = Depends(get_current_user)):
    interval = req.strike_interval or round(req.spot*0.025)
    n_side   = req.n_strikes // 2
    strikes  = [round(req.spot+(i-n_side)*interval,2) for i in range(req.n_strikes)]
    T        = req.days_to_expiry / 365
    chain    = calculate_options_chain(req.spot, strikes, T, req.risk_free_rate, req.volatility)
    return {"spot":req.spot,"days_to_expiry":req.days_to_expiry,"volatility":req.volatility,"chain":chain}

@router.post("/payoff")
async def strategy_payoff(req: PayoffReq, current_user: dict = Depends(get_current_user)):
    S_range  = np.linspace(req.spot*0.7, req.spot*1.3, 100)
    p        = req.params
    strategy = req.strategy.lower()
    if strategy in ("long_call","short_call","long_put","short_put"):
        opt  = "call" if "call" in strategy else "put"
        pos  = "long" if "long" in strategy else "short"
        pnl  = payoff_diagram(S_range, p["strike"], p["premium"], opt, pos).tolist()
    elif strategy == "iron_condor":
        pnl = iron_condor_payoff(S_range,p["k_put_buy"],p["k_put_sell"],p["k_call_sell"],p["k_call_buy"],p["net_credit"]).tolist()
    elif strategy == "straddle":
        pnl = straddle_payoff(S_range,p["strike"],p["call_premium"],p["put_premium"],p.get("position","long")).tolist()
    elif strategy == "bull_call_spread":
        pnl = bull_call_spread_payoff(S_range,p["k_buy"],p["k_sell"],p["net_debit"]).tolist()
    else:
        pnl = [0.0]*100
    breakevens = []
    for i in range(len(pnl)-1):
        if pnl[i]*pnl[i+1] < 0:
            be = S_range[i]+(S_range[i+1]-S_range[i])*abs(pnl[i])/(abs(pnl[i])+abs(pnl[i+1]))
            breakevens.append(round(float(be),2))
    return {"strategy":req.strategy,"spot":req.spot,
            "S_range":[round(float(s),2) for s in S_range],
            "pnl":[round(float(v),2) for v in pnl],
            "breakevens":breakevens,"max_profit":round(float(max(pnl)),2),"max_loss":round(float(min(pnl)),2)}

@router.post("/iv")
async def calc_iv(req: IVReq, current_user: dict = Depends(get_current_user)):
    T  = req.days_to_expiry / 365
    iv = implied_volatility(req.market_price, req.spot, req.strike, T, req.risk_free_rate, req.option_type)
    return {"implied_volatility":iv,"iv_pct":round(iv*100,2)}
