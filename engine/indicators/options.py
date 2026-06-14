"""
engine/indicators/options.py - Black-Scholes options pricing with full Greeks.
"""
import numpy as np
from scipy.stats import norm
from dataclasses import dataclass

@dataclass
class OptionGreeks:
    delta: float; gamma: float; theta: float; vega: float; rho: float; price: float

def black_scholes(S, K, T, r, sigma, option_type="call") -> OptionGreeks:
    if T <= 0:
        intrinsic = max(S-K,0) if option_type=="call" else max(K-S,0)
        return OptionGreeks(delta=1.0 if option_type=="call" else -1.0, gamma=0, theta=0, vega=0, rho=0, price=intrinsic)
    d1 = (np.log(S/K) + (r + 0.5*sigma**2)*T) / (sigma*np.sqrt(T))
    d2 = d1 - sigma*np.sqrt(T)
    if option_type == "call":
        price = S*norm.cdf(d1) - K*np.exp(-r*T)*norm.cdf(d2)
        delta = norm.cdf(d1)
        rho   = K*T*np.exp(-r*T)*norm.cdf(d2)/100
    else:
        price = K*np.exp(-r*T)*norm.cdf(-d2) - S*norm.cdf(-d1)
        delta = norm.cdf(d1) - 1
        rho   = -K*T*np.exp(-r*T)*norm.cdf(-d2)/100
    gamma = norm.pdf(d1) / (S*sigma*np.sqrt(T))
    vega  = S*norm.pdf(d1)*np.sqrt(T)/100
    theta = (-(S*norm.pdf(d1)*sigma)/(2*np.sqrt(T)) - r*K*np.exp(-r*T)*(norm.cdf(d2) if option_type=="call" else norm.cdf(-d2)))/365
    return OptionGreeks(delta=round(delta,4), gamma=round(gamma,6), theta=round(theta,4), vega=round(vega,4), rho=round(rho,4), price=round(price,2))

def implied_volatility(market_price, S, K, T, r, option_type="call", max_iter=100, tol=1e-6):
    sigma = 0.2
    for _ in range(max_iter):
        g = black_scholes(S, K, T, r, sigma, option_type)
        diff = g.price - market_price
        if abs(diff) < tol: break
        vega = g.vega * 100
        if abs(vega) < 1e-10: break
        sigma -= diff / vega
        sigma = max(0.001, min(sigma, 10.0))
    return round(sigma, 4)

def payoff_diagram(S_range, K, premium, option_type, position="long"):
    intrinsic = np.maximum(S_range-K,0) if option_type=="call" else np.maximum(K-S_range,0)
    return intrinsic - premium if position=="long" else premium - intrinsic

def iron_condor_payoff(S_range, K_put_buy, K_put_sell, K_call_sell, K_call_buy, net_credit):
    return (payoff_diagram(S_range,K_put_buy,0,"put","long") + payoff_diagram(S_range,K_put_sell,0,"put","short") +
            payoff_diagram(S_range,K_call_sell,0,"call","short") + payoff_diagram(S_range,K_call_buy,0,"call","long") + net_credit)

def straddle_payoff(S_range, K, call_premium, put_premium, position="long"):
    return payoff_diagram(S_range,K,call_premium,"call",position) + payoff_diagram(S_range,K,put_premium,"put",position)

def bull_call_spread_payoff(S_range, K_buy, K_sell, net_debit):
    return payoff_diagram(S_range,K_buy,0,"call","long") + payoff_diagram(S_range,K_sell,0,"call","short") - net_debit

def calculate_options_chain(S, strikes, T, r=0.065, sigma=0.25):
    chain = []
    for K in strikes:
        call = black_scholes(S,K,T,r,sigma,"call")
        put  = black_scholes(S,K,T,r,sigma,"put")
        mono = "ATM" if abs(S-K)/S<0.01 else ("ITM" if S>K else "OTM")
        chain.append({"strike":K,"moneyness":mono,"call_price":call.price,"call_delta":call.delta,
                      "call_gamma":call.gamma,"call_theta":call.theta,"call_vega":call.vega,
                      "put_price":put.price,"put_delta":put.delta,"put_gamma":put.gamma,
                      "put_theta":put.theta,"put_vega":put.vega})
    return chain
