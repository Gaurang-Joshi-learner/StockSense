import pandas as pd
import numpy as np
from dataclasses import dataclass
from typing import Optional
from engine.backtester.metrics import compute_metrics

@dataclass
class Trade:
    entry_date: pd.Timestamp; exit_date: Optional[pd.Timestamp]
    ticker: str; direction: int; entry_price: float; exit_price: Optional[float]
    quantity: float; pnl: float = 0.0; return_pct: float = 0.0; exit_reason: str = ""

@dataclass
class BacktestConfig:
    initial_capital: float = 1_000_000.0
    position_size_pct: float = 0.10
    max_positions: int = 5
    slippage_pct: float = 0.001
    commission_pct: float = 0.002
    stop_loss_pct: float = 0.05
    take_profit_pct: float = 0.10
    allow_short: bool = False

class BacktestEngine:
    def __init__(self, config: BacktestConfig = None):
        self.config = config or BacktestConfig()
        self.reset()

    def reset(self):
        self.capital = self.config.initial_capital
        self.positions = {}; self.trades = []; self.equity_curve = []

    def run(self, df: pd.DataFrame, signals: pd.Series, ticker: str = "STOCK") -> dict:
        self.reset()
        cfg = self.config
        for date, row in df.iterrows():
            sig   = signals.get(date, 0)
            price = float(row["Close"])
            high  = float(row["High"])
            low   = float(row["Low"])
            if ticker in self.positions:
                pos   = self.positions[ticker]
                entry = pos["entry_price"]
                if pos["direction"] == 1:
                    if low  <= entry*(1-cfg.stop_loss_pct):  self._close(ticker, entry*(1-cfg.stop_loss_pct), date, "STOP_LOSS")
                    elif high >= entry*(1+cfg.take_profit_pct): self._close(ticker, entry*(1+cfg.take_profit_pct), date, "TAKE_PROFIT")
                    elif sig == -1: self._close(ticker, price, date, "SIGNAL")
            elif sig == 1 and len(self.positions) < cfg.max_positions:
                ep  = price*(1+cfg.slippage_pct)
                pv  = self.capital*cfg.position_size_pct
                qty = pv/ep
                if pv*(1+cfg.commission_pct/2) <= self.capital:
                    self.capital -= pv*(1+cfg.commission_pct/2)
                    self.positions[ticker] = {"entry_price":ep,"quantity":qty,"entry_date":date,"direction":1}
            pv = self.capital + sum(pos["quantity"]*price for pos in self.positions.values())
            self.equity_curve.append({"date":str(date.date()),"value":round(pv,2)})

        last_price = float(df["Close"].iloc[-1])
        last_date  = df.index[-1]
        for t in list(self.positions.keys()):
            self._close(t, last_price, last_date, "END_OF_DATA")

        eq_df   = pd.DataFrame(self.equity_curve)
        metrics = compute_metrics(eq_df, self.trades, cfg.initial_capital)
        return {
            "trades": [self._td(t) for t in self.trades],
            "equity_curve": self.equity_curve,
            "metrics": metrics,
            "config": {"initial_capital":cfg.initial_capital,"position_size_pct":cfg.position_size_pct,
                       "stop_loss_pct":cfg.stop_loss_pct,"take_profit_pct":cfg.take_profit_pct,
                       "commission_pct":cfg.commission_pct}
        }

    def _close(self, ticker, price, date, reason):
        pos = self.positions.pop(ticker, None)
        if not pos: return
        cfg = self.config
        ep  = price*(1-cfg.slippage_pct)
        proceeds  = pos["quantity"]*ep*(1-cfg.commission_pct/2)
        pnl       = proceeds - pos["quantity"]*pos["entry_price"]
        ret_pct   = (ep-pos["entry_price"])/pos["entry_price"]*100
        self.capital += proceeds
        self.trades.append(Trade(entry_date=pos["entry_date"],exit_date=date,ticker=ticker,
            direction=pos["direction"],entry_price=round(pos["entry_price"],2),
            exit_price=round(ep,2),quantity=round(pos["quantity"],4),
            pnl=round(pnl,2),return_pct=round(ret_pct,2),exit_reason=reason))

    @staticmethod
    def _td(t):
        return {"entry_date":str(t.entry_date.date()),"exit_date":str(t.exit_date.date()) if t.exit_date else None,
                "ticker":t.ticker,"direction":"LONG" if t.direction==1 else "SHORT",
                "entry_price":t.entry_price,"exit_price":t.exit_price,"quantity":t.quantity,
                "pnl":t.pnl,"return_pct":t.return_pct,"exit_reason":t.exit_reason}
