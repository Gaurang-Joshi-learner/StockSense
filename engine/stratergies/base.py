from abc import ABC, abstractmethod
import pandas as pd

class BaseStrategy(ABC):
    name: str = "Base"
    description: str = ""
    parameters: dict = {}
    def __init__(self, **params):
        self.params = {**self.parameters, **params}
    @abstractmethod
    def generate_signals(self, df: pd.DataFrame) -> pd.Series:
        pass
    def get_info(self) -> dict:
        return {"name":self.name, "description":self.description, "parameters":self.params}
