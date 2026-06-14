import pandas as pd
from engine.stratergies.base import BaseStrategy

class MomentumStrategy(BaseStrategy):
    name = "RSI + MACD Momentum"
    description = "Buy on RSI oversold + MACD bullish crossover. Sell on overbought + bearish crossover."
    parameters = {"rsi_oversold":30, "rsi_overbought":70}
    def generate_signals(self, df: pd.DataFrame) -> pd.Series:
        signals = pd.Series(0, index=df.index)
        p = self.params
        rsi = df["RSI"]; mh = df["MACD_Hist"]; ph = mh.shift(1)
        signals[(rsi < p["rsi_oversold"]) & (mh > 0) & (ph <= 0)] = 1
        signals[(rsi > p["rsi_overbought"]) & (mh < 0) & (ph >= 0)] = -1
        return signals
