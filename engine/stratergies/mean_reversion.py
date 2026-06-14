import pandas as pd
from engine.stratergies.base import BaseStrategy

class MeanReversionStrategy(BaseStrategy):
    name = "Bollinger Band Mean Reversion"
    description = "Buy near lower BB with RSI confirmation. Sell near upper BB."
    parameters = {"rsi_low":35, "rsi_high":65, "bb_pct_low":0.05, "bb_pct_high":0.95}
    def generate_signals(self, df: pd.DataFrame) -> pd.Series:
        signals = pd.Series(0, index=df.index)
        p = self.params
        signals[(df["BB_pct"] < p["bb_pct_low"]) & (df["RSI"] < p["rsi_low"])] = 1
        signals[(df["BB_pct"] > p["bb_pct_high"]) & (df["RSI"] > p["rsi_high"])] = -1
        return signals
