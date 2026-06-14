import numpy as np

def compute_metrics(equity_df, trades, initial_capital=1_000_000.0, risk_free_rate=0.065):
    if equity_df.empty or len(equity_df) < 2:
        return {"error":"Insufficient data"}
    values  = equity_df["value"].values
    final   = float(values[-1])
    n_days  = len(values)
    n_years = n_days / 252
    daily_rets = np.diff(values) / values[:-1]
    total_ret  = (final - initial_capital) / initial_capital * 100
    cagr       = ((final/initial_capital)**(1/max(n_years,0.01)) - 1) * 100
    daily_rf   = risk_free_rate / 252
    excess     = daily_rets - daily_rf
    sharpe     = float(np.sqrt(252) * np.mean(excess) / (np.std(excess)+1e-10))
    downside   = daily_rets[daily_rets < daily_rf]
    sortino    = float(np.sqrt(252)*np.mean(excess)/(np.std(downside)+1e-10)) if len(downside)>0 else 0
    peak       = np.maximum.accumulate(values)
    drawdowns  = (values - peak) / peak * 100
    max_dd     = float(np.min(drawdowns))
    calmar     = cagr / abs(max_dd) if max_dd != 0 else 0
    wins  = [t for t in trades if t.pnl > 0]
    loses = [t for t in trades if t.pnl <= 0]
    win_rate = len(wins)/max(len(trades),1)*100
    avg_win  = float(np.mean([t.pnl for t in wins]))  if wins  else 0
    avg_loss = float(np.mean([t.pnl for t in loses])) if loses else 0
    pf       = abs(avg_win*len(wins)/(avg_loss*len(loses)+1e-10))
    return {
        "initial_capital":round(initial_capital,2), "final_value":round(final,2),
        "total_return_pct":round(total_ret,2), "cagr_pct":round(cagr,2),
        "sharpe_ratio":round(sharpe,3), "sortino_ratio":round(sortino,3),
        "calmar_ratio":round(calmar,3), "max_drawdown_pct":round(max_dd,2),
        "n_trades":len(trades), "win_rate_pct":round(win_rate,2),
        "avg_win_inr":round(avg_win,2), "avg_loss_inr":round(avg_loss,2),
        "profit_factor":round(pf,3),
        "expectancy_inr":round((win_rate/100*avg_win)+((1-win_rate/100)*avg_loss),2),
        "n_days":n_days, "n_years":round(n_years,2),
    }
