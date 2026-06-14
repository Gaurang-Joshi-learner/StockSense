"""
engine/indicators/technical.py
Extended technical indicators. CRITICAL: No future data leakage.
"""
import pandas as pd
import numpy as np
from ta.trend import SMAIndicator, MACD, EMAIndicator, ADXIndicator, IchimokuIndicator,CCIIndicator
from ta.momentum import RSIIndicator, StochasticOscillator, WilliamsRIndicator
from ta.volatility import BollingerBands, AverageTrueRange
from ta.volume import OnBalanceVolumeIndicator


def _supertrend(df, period=10, multiplier=3.0):
    hl2 = (df["High"] + df["Low"]) / 2
    atr = AverageTrueRange(high=df["High"], low=df["Low"], close=df["Close"], window=period).average_true_range()
    upper = hl2 + multiplier * atr
    lower = hl2 - multiplier * atr
    st = pd.Series(index=df.index, dtype=float)
    direction = pd.Series(0, index=df.index, dtype=int)
    for i in range(1, len(df)):
        close = df["Close"].iloc[i]
        if close > upper.iloc[i-1]: direction.iloc[i] = 1
        elif close < lower.iloc[i-1]: direction.iloc[i] = -1
        else: direction.iloc[i] = direction.iloc[i-1]
        st.iloc[i] = lower.iloc[i] if direction.iloc[i] == 1 else upper.iloc[i]
    return st


def add_all_indicators(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    close = df["Close"].squeeze()
    high  = df["High"].squeeze()
    low   = df["Low"].squeeze()
    vol   = df["Volume"].squeeze()

    df["SMA_20"]  = SMAIndicator(close, 20).sma_indicator()
    df["SMA_50"]  = SMAIndicator(close, 50).sma_indicator()
    df["SMA_200"] = SMAIndicator(close, 200).sma_indicator()
    df["EMA_9"]   = EMAIndicator(close, 9).ema_indicator()
    df["EMA_21"]  = EMAIndicator(close, 21).ema_indicator()
    df["EMA_50"]  = EMAIndicator(close, 50).ema_indicator()
    df["EMA_200"] = EMAIndicator(close, 200).ema_indicator()

    df["RSI"] = RSIIndicator(close, 14).rsi()
    macd = MACD(close)
    df["MACD"] = macd.macd()
    df["MACD_Signal"] = macd.macd_signal()
    df["MACD_Hist"]   = macd.macd_diff()

    stoch = StochasticOscillator(high, low, close, 14, 3)
    df["Stoch_K"] = stoch.stoch()
    df["Stoch_D"] = stoch.stoch_signal()
    df["Williams_R"] = WilliamsRIndicator(high, low, close, 14).williams_r()
    df["CCI"] = CCIIndicator(high, low, close, 20).cci()

    adx = ADXIndicator(high, low, close, 14)
    df["ADX"] = adx.adx()
    df["ADX_pos"] = adx.adx_pos()
    df["ADX_neg"] = adx.adx_neg()

    bb = BollingerBands(close, 20, 2)
    df["BB_upper"]  = bb.bollinger_hband()
    df["BB_lower"]  = bb.bollinger_lband()
    df["BB_middle"] = bb.bollinger_mavg()
    df["BB_width"]  = (df["BB_upper"] - df["BB_lower"]) / df["BB_middle"]
    df["BB_pct"]    = bb.bollinger_pband()

    df["ATR"] = AverageTrueRange(high, low, close, 14).average_true_range()
    df["Supertrend"] = _supertrend(df)
    df["OBV"] = OnBalanceVolumeIndicator(close, vol).on_balance_volume()
    df["Volume_SMA_20"] = vol.rolling(20).mean()
    df["Volume_ratio"]  = vol / df["Volume_SMA_20"]
    df["VWAP"] = (close * vol).rolling(20).sum() / vol.rolling(20).sum()

    df["Returns_1d"]  = close.pct_change(1)
    df["Returns_5d"]  = close.pct_change(5)
    df["Returns_20d"] = close.pct_change(20)
    df["Price_vs_SMA20"] = (close - df["SMA_20"]) / df["SMA_20"]
    df["Price_vs_SMA50"] = (close - df["SMA_50"]) / df["SMA_50"]
    df["High_Low_pct"]   = (high - low) / close
    df["Close_Open_pct"] = (close - df["Open"]) / df["Open"]

    df.dropna(inplace=True)
    return df


def get_signal_summary(df: pd.DataFrame) -> dict:
    if df.empty or len(df) < 2:
        return {"signal": "NEUTRAL", "strength": 0, "indicators": {}}
    latest = df.iloc[-1]
    prev   = df.iloc[-2]
    close  = float(latest["Close"])
    signals = {}

    rsi = float(latest.get("RSI", 50))
    if rsi < 30:   signals["RSI"] = {"signal":"BUY",    "value":rsi, "reason":"Oversold"}
    elif rsi > 70: signals["RSI"] = {"signal":"SELL",   "value":rsi, "reason":"Overbought"}
    else:          signals["RSI"] = {"signal":"NEUTRAL","value":rsi, "reason":"Neutral zone"}

    mh = float(latest.get("MACD_Hist", 0))
    ph = float(prev.get("MACD_Hist", 0))
    if mh > 0 and ph <= 0:   signals["MACD"] = {"signal":"BUY",     "value":mh, "reason":"Bullish crossover"}
    elif mh < 0 and ph >= 0: signals["MACD"] = {"signal":"SELL",    "value":mh, "reason":"Bearish crossover"}
    elif mh > 0:             signals["MACD"] = {"signal":"BUY",     "value":mh, "reason":"Above signal"}
    else:                    signals["MACD"] = {"signal":"SELL",    "value":mh, "reason":"Below signal"}

    bb_pct = float(latest.get("BB_pct", 0.5))
    if bb_pct < 0.05:   signals["BB"] = {"signal":"BUY",    "value":bb_pct, "reason":"Near lower band"}
    elif bb_pct > 0.95: signals["BB"] = {"signal":"SELL",   "value":bb_pct, "reason":"Near upper band"}
    else:               signals["BB"] = {"signal":"NEUTRAL","value":bb_pct, "reason":"Mid band"}

    sma20 = float(latest.get("SMA_20", close))
    sma50 = float(latest.get("SMA_50", close))
    if close > sma20 > sma50:   signals["SMA"] = {"signal":"BUY",    "value":close, "reason":"Price>SMA20>SMA50"}
    elif close < sma20 < sma50: signals["SMA"] = {"signal":"SELL",   "value":close, "reason":"Price<SMA20<SMA50"}
    else:                       signals["SMA"] = {"signal":"NEUTRAL","value":close, "reason":"Mixed"}

    adx     = float(latest.get("ADX", 0))
    adx_pos = float(latest.get("ADX_pos", 0))
    adx_neg = float(latest.get("ADX_neg", 0))
    if adx > 25 and adx_pos > adx_neg: signals["ADX"] = {"signal":"BUY",    "value":adx, "reason":f"Strong uptrend ADX={adx:.1f}"}
    elif adx > 25:                     signals["ADX"] = {"signal":"SELL",   "value":adx, "reason":f"Strong downtrend ADX={adx:.1f}"}
    else:                              signals["ADX"] = {"signal":"NEUTRAL","value":adx, "reason":f"Weak trend ADX={adx:.1f}"}

    st  = float(latest.get("Supertrend", 0))
    if st > 0 and close > st: signals["Supertrend"] = {"signal":"BUY", "value":st, "reason":"Above Supertrend"}
    elif st > 0:              signals["Supertrend"] = {"signal":"SELL","value":st, "reason":"Below Supertrend"}

    vol_ratio = float(latest.get("Volume_ratio", 1))
    signals["Volume"] = {"signal":"HIGH" if vol_ratio>1.5 else "NORMAL","value":vol_ratio,"reason":f"{vol_ratio:.1f}x avg"}

    buy_count  = sum(1 for v in signals.values() if v.get("signal")=="BUY")
    sell_count = sum(1 for v in signals.values() if v.get("signal")=="SELL")
    total      = buy_count + sell_count
    strength   = round((buy_count - sell_count) / max(total,1) * 100, 1)

    if strength > 30:    overall = "STRONG_BUY"
    elif strength > 0:   overall = "BUY"
    elif strength < -30: overall = "STRONG_SELL"
    elif strength < 0:   overall = "SELL"
    else:                overall = "NEUTRAL"

    return {"signal":overall, "strength":strength, "buy_signals":buy_count,
            "sell_signals":sell_count, "indicators":signals,
            "latest_close":round(close,2), "latest_rsi":round(rsi,2),
            "latest_adx":round(adx,2), "volume_ratio":round(vol_ratio,2)}
