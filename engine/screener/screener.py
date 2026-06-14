from concurrent.futures import ThreadPoolExecutor, as_completed
from engine.data.fetcher import fetch_ohlcv, NIFTY50_TICKERS
from engine.indicators.technical import add_all_indicators, get_signal_summary
from engine.stratergies.momentum import MomentumStrategy
from engine.stratergies.mean_reversion import MeanReversionStrategy
from engine.stratergies.trend_following import TrendFollowingStrategy
from engine.stratergies.breakout import BreakoutStrategy

STRATEGIES = {
    "momentum": MomentumStrategy, "mean_reversion": MeanReversionStrategy,
    "trend": TrendFollowingStrategy, "breakout": BreakoutStrategy,
}

def screen_single(ticker, strategy_name="momentum", timeframe="1y", exchange="NSE"):
    try:
        df = fetch_ohlcv(ticker, timeframe, exchange)
        df = add_all_indicators(df)
        if df.empty or len(df) < 50: return None
        strategy = STRATEGIES[strategy_name]()
        signals  = strategy.generate_signals(df)
        summary  = get_signal_summary(df)
        latest_signal = int(signals.iloc[-1]) if len(signals) > 0 else 0
        if latest_signal == 0: return None
        latest = df.iloc[-1]
        return {
            "ticker": ticker, "signal": "BUY" if latest_signal==1 else "SELL",
            "strategy": strategy_name,
            "close": round(float(latest["Close"]),2),
            "rsi": round(float(latest.get("RSI",0)),1),
            "adx": round(float(latest.get("ADX",0)),1),
            "volume_ratio": round(float(latest.get("Volume_ratio",1)),2),
            "macd_hist": round(float(latest.get("MACD_Hist",0)),4),
            "bb_pct": round(float(latest.get("BB_pct",0.5)),3),
            "overall_signal": summary["signal"],
            "signal_strength": summary["strength"],
            "buy_signals": summary["buy_signals"],
            "sell_signals": summary["sell_signals"],
            "returns_5d": round(float(latest.get("Returns_5d",0))*100,2),
            "returns_20d": round(float(latest.get("Returns_20d",0))*100,2),
        }
    except: return None

def run_screener(tickers=None, strategy_name="momentum", timeframe="1y",
                 exchange="NSE", signal_filter="BUY", max_workers=8):
    if tickers is None: tickers = NIFTY50_TICKERS
    results = []
    with ThreadPoolExecutor(max_workers=max_workers) as ex:
        futures = {ex.submit(screen_single, t, strategy_name, timeframe, exchange): t for t in tickers}
        for f in as_completed(futures):
            r = f.result()
            if r and (signal_filter=="ALL" or r["signal"]==signal_filter):
                results.append(r)
    results.sort(key=lambda x: -abs(x.get("signal_strength",0)))
    return results
