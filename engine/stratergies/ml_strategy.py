"""
engine/strategies/ml_strategy.py
XGBoost ML strategy with data leakage fix.
ORIGINAL BUG: Future_Close in features = data leakage = fake 86% accuracy.
FIX: Only use past/present indicators as features.
"""
import pandas as pd
import numpy as np
from xgboost import XGBClassifier
from sklearn.model_selection import TimeSeriesSplit
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score
import joblib, os, json

ML_FEATURES = [
    "RSI","MACD","MACD_Signal","MACD_Hist","BB_pct","BB_width",
    "ATR","ADX","ADX_pos","ADX_neg","Stoch_K","Stoch_D",
    "SMA_20","SMA_50","EMA_9","EMA_21",
    "Price_vs_SMA20","Price_vs_SMA50",
    "Returns_1d","Returns_5d","Returns_20d",
    "Volume_ratio","High_Low_pct","Close_Open_pct","Supertrend",
]
HORIZON = 5

def build_target(df, horizon=HORIZON):
    future_close = df["Close"].shift(-horizon)
    return (future_close > df["Close"]).astype(int)

def train_model(df: pd.DataFrame, save_path: str = None) -> dict:
    target = build_target(df)
    feature_cols = [f for f in ML_FEATURES if f in df.columns]
    X = df[feature_cols].copy()
    y = target
    valid = X.notna().all(axis=1) & y.notna()
    X, y = X[valid], y[valid]
    if len(X) < 100:
        raise ValueError(f"Insufficient data: {len(X)} rows")

    tscv = TimeSeriesSplit(n_splits=5)
    fold_accs = []
    for train_idx, test_idx in tscv.split(X):
        X_tr, X_te = X.iloc[train_idx], X.iloc[test_idx]
        y_tr, y_te = y.iloc[train_idx], y.iloc[test_idx]
        sc = StandardScaler()
        model = XGBClassifier(n_estimators=200, max_depth=4, learning_rate=0.05,
                               subsample=0.8, colsample_bytree=0.8,
                               use_label_encoder=False, eval_metric="logloss", random_state=42)
        model.fit(sc.fit_transform(X_tr), y_tr, eval_set=[(sc.transform(X_te), y_te)], verbose=False)
        fold_accs.append(accuracy_score(y_te, model.predict(sc.transform(X_te))))

    scaler = StandardScaler()
    X_all  = scaler.fit_transform(X)
    final  = XGBClassifier(n_estimators=300, max_depth=4, learning_rate=0.05,
                            subsample=0.8, colsample_bytree=0.8,
                            use_label_encoder=False, eval_metric="logloss", random_state=42)
    final.fit(X_all, y, verbose=False)

    latest_prob = float(final.predict_proba(scaler.transform(X.iloc[[-1]]))[0][1])
    cv_acc = float(np.mean(fold_accs))

    metrics = {
        "cv_accuracy": round(cv_acc,4), "cv_std": round(float(np.std(fold_accs)),4),
        "fold_scores": [round(f,4) for f in fold_accs],
        "n_features": len(feature_cols), "n_samples": len(X),
        "feature_importance": dict(sorted(zip(feature_cols, final.feature_importances_.tolist()), key=lambda x:-x[1])[:10]),
        "prediction_horizon_days": HORIZON,
        "latest_buy_probability": round(latest_prob,4),
        "latest_signal": "BUY" if latest_prob>=0.55 else "SELL" if latest_prob<=0.45 else "NEUTRAL",
        "disclaimer": "Walk-forward CV accuracy. Not a guarantee of future performance.",
    }
    if save_path:
        os.makedirs(save_path, exist_ok=True)
        joblib.dump(final,  os.path.join(save_path,"model.pkl"))
        joblib.dump(scaler, os.path.join(save_path,"scaler.pkl"))
        with open(os.path.join(save_path,"metrics.json"),"w") as f: json.dump(metrics,f,indent=2)
    return {"model":final, "scaler":scaler, "metrics":metrics}

def predict_latest(df, model, scaler):
    feature_cols = [f for f in ML_FEATURES if f in df.columns]
    X = df[feature_cols].dropna()
    if X.empty: return {"signal":"NEUTRAL","probability":0.5}
    prob = float(model.predict_proba(scaler.transform(X.iloc[[-1]]))[0][1])
    return {"signal":"BUY" if prob>=0.55 else "SELL" if prob<=0.45 else "NEUTRAL", "probability":round(prob,4)}
