"""
engine/data/fetcher.py - Unified data fetcher for NSE/BSE/US stocks via yfinance.
Indian stocks: RELIANCE -> RELIANCE.NS (NSE), RELIANCE.BO (BSE)
"""
import yfinance as yf
import pandas as pd
from datetime import datetime

NIFTY50_TICKERS = [
    "RELIANCE.NS","TCS.NS","HDFCBANK.NS","INFY.NS","ICICIBANK.NS",
    "HINDUNILVR.NS","SBIN.NS","BHARTIARTL.NS","KOTAKBANK.NS","ITC.NS",
    "LT.NS","AXISBANK.NS","ASIANPAINT.NS","MARUTI.NS","SUNPHARMA.NS",
    "TITAN.NS","BAJFINANCE.NS","NESTLEIND.NS","WIPRO.NS","ULTRACEMCO.NS",
    "POWERGRID.NS","NTPC.NS","ONGC.NS","COALINDIA.NS","TECHM.NS",
    "HCLTECH.NS","BAJAJFINSV.NS","DIVISLAB.NS","DRREDDY.NS","CIPLA.NS",
    "ADANIENT.NS","ADANIPORTS.NS","TATASTEEL.NS","JSWSTEEL.NS","HINDALCO.NS",
    "TATAMOTORS.NS","M&M.NS","HEROMOTOCO.NS","EICHERMOT.NS","BAJAJ-AUTO.NS",
    "INDUSINDBK.NS","HDFCLIFE.NS","SBILIFE.NS","APOLLOHOSP.NS","DMART.NS",
    "BRITANNIA.NS","GRASIM.NS","BPCL.NS","IOC.NS","TATACONSUM.NS"
]

NIFTY_NEXT50 = [
    "SIEMENS.NS","HAVELLS.NS","PIDILITIND.NS","DABUR.NS","MARICO.NS",
    "COLPAL.NS","BERGEPAINT.NS","TORNTPHARM.NS","LUPIN.NS","BIOCON.NS",
    "AUROPHARMA.NS","GODREJCP.NS","AMBUJACEM.NS","SHREECEM.NS","RAMCOCEM.NS",
    "BANDHANBNK.NS","IDFCFIRSTB.NS","FEDERALBNK.NS","MCDOWELL-N.NS","PGHH.NS",
]

TIMEFRAME_MAP = {
    "1d":  {"period": "5d",   "interval": "5m"},
    "5d":  {"period": "1mo",  "interval": "15m"},
    "1mo": {"period": "3mo",  "interval": "1d"},
    "3mo": {"period": "6mo",  "interval": "1d"},
    "6mo": {"period": "1y",   "interval": "1d"},
    "1y":  {"period": "2y",   "interval": "1d"},
    "2y":  {"period": "5y",   "interval": "1wk"},
    "5y":  {"period": "10y",  "interval": "1wk"},
}


def normalize_ticker(ticker: str, exchange: str = "NSE") -> str:
    ticker = ticker.upper().strip()
    if "." in ticker:
        return ticker
    if exchange == "NSE": return f"{ticker}.NS"
    if exchange == "BSE": return f"{ticker}.BO"
    return ticker


def fetch_ohlcv(ticker: str, timeframe: str = "1y", exchange: str = "NSE") -> pd.DataFrame:
    if exchange != "US" and "." not in ticker:
        ticker = normalize_ticker(ticker, exchange)
    tf = TIMEFRAME_MAP.get(timeframe, TIMEFRAME_MAP["1y"])
    df = yf.download(ticker, period=tf["period"], interval=tf["interval"],
                     auto_adjust=True, progress=False, show_errors=False)
    if df.empty:
        raise ValueError(f"No data for {ticker}")
    if isinstance(df.columns, pd.MultiIndex):
        df.columns = df.columns.get_level_values(0)
    df = df[["Open","High","Low","Close","Volume"]].copy()
    df.dropna(subset=["Close"], inplace=True)
    df.index = pd.to_datetime(df.index)
    return df


def fetch_stock_info(ticker: str, exchange: str = "NSE") -> dict:
    if exchange != "US" and "." not in ticker:
        ticker = normalize_ticker(ticker, exchange)
    try:
        info = yf.Ticker(ticker).info
        return {
            "ticker": ticker, "name": info.get("longName", ticker),
            "sector": info.get("sector","N/A"), "industry": info.get("industry","N/A"),
            "market_cap": info.get("marketCap",0), "pe_ratio": info.get("trailingPE"),
            "pb_ratio": info.get("priceToBook"), "roe": info.get("returnOnEquity"),
            "debt_to_equity": info.get("debtToEquity"), "eps": info.get("trailingEps"),
            "dividend_yield": info.get("dividendYield"), "52w_high": info.get("fiftyTwoWeekHigh"),
            "52w_low": info.get("fiftyTwoWeekLow"), "beta": info.get("beta"),
            "currency": info.get("currency","INR"),
        }
    except Exception as e:
        return {"ticker": ticker, "error": str(e)}


def get_ohlcv_json(df: pd.DataFrame) -> list:
    return [{"time": int(idx.timestamp()), "open": round(float(r["Open"]),2),
             "high": round(float(r["High"]),2), "low": round(float(r["Low"]),2),
             "close": round(float(r["Close"]),2), "volume": int(r["Volume"])}
            for idx, r in df.iterrows()]
