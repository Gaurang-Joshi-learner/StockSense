import pandas as pd
from engine.stratergies.base import BaseStrategy

class TrendFollowingStrategy(BaseStrategy):
    name = "EMA Crossover + ADX"
    description = "EMA21/50 crossover confirmed by ADX > 25."
    parameters = {"fast_ema":"EMA_21", "slow_ema":"EMA_50", "adx_threshold":25}
    def generate_signals(self, df: pd.DataFrame) -> pd.Series:
        signals = pd.Series(0, index=df.index)
        p = self.params
        fast = df[p["fast_ema"]]; slow = df[p["slow_ema"]]
        adx = df["ADX"]; strong = adx > p["adx_threshold"]
        signals[(fast > slow) & (fast.shift(1) <= slow.shift(1)) & strong] = 1
        signals[(fast < slow) & (fast.shift(1) >= slow.shift(1)) & strong] = -1
        return signals
