import pandas as pd
from engine.stratergies.base import BaseStrategy

class BreakoutStrategy(BaseStrategy):
    name = "Volume Breakout"
    description = "Buy on 20-day high breakout with volume > 1.5x average."
    parameters = {"lookback":20, "volume_factor":1.5}
    def generate_signals(self, df: pd.DataFrame) -> pd.Series:
        signals = pd.Series(0, index=df.index)
        p = self.params
        rh = df["High"].rolling(p["lookback"]).max().shift(1)
        rl = df["Low"].rolling(p["lookback"]).min().shift(1)
        vr = df["Volume_ratio"]
        signals[(df["Close"] > rh) & (vr > p["volume_factor"])] = 1
        signals[(df["Close"] < rl) & (vr > p["volume_factor"])] = -1
        return signals
