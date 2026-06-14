import { useState } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from 'recharts'
import api from '../lib/api'
import { Calculator, Loader } from 'lucide-react'

const STRATEGIES = [
  { id:'long_call',        label:'Long Call',       params:['strike','premium'] },
  { id:'long_put',         label:'Long Put',        params:['strike','premium'] },
  { id:'bull_call_spread', label:'Bull Call Spread', params:['k_buy','k_sell','net_debit'] },
  { id:'straddle',         label:'Long Straddle',   params:['strike','call_premium','put_premium'] },
  { id:'iron_condor',      label:'Iron Condor',     params:['k_put_buy','k_put_sell','k_call_sell','k_call_buy','net_credit'] },
]

function GreekCard({ label, value, desc }) {
  return (
    <div className="card border-gray-700 text-center">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-xl font-bold text-white mt-1">{value}</p>
      <p className="text-xs text-gray-600 mt-0.5">{desc}</p>
    </div>
  )
}

export default function Options() {
  const [tab, setTab] = useState('price')
  const [pricer, setPricer] = useState({ spot:23000, strike:23000, days_to_expiry:30, volatility:0.18, risk_free_rate:0.065, option_type:'call' })
  const [priceResult, setPriceResult] = useState(null)
  const [priceLoading, setPriceLoading] = useState(false)
  const [payoff, setPayoff] = useState({ strategy:'long_call', spot:23000, params:{ strike:23000, premium:250 } })
  const [payoffResult, setPayoffResult] = useState(null)
  const [payoffLoading, setPayoffLoading] = useState(false)
  const [chain, setChain] = useState({ spot:23000, days_to_expiry:30, volatility:0.18 })
  const [chainResult, setChainResult] = useState(null)
  const [chainLoading, setChainLoading] = useState(false)

  const priceOption = async () => {
    setPriceLoading(true)
    try { const { data } = await api.post('/options/price', pricer); setPriceResult(data) }
    catch (e) { alert(e.response?.data?.detail || 'Failed') }
    finally { setPriceLoading(false) }
  }

  const getPayoff = async () => {
    setPayoffLoading(true)
    try { const { data } = await api.post('/options/payoff', { strategy:payoff.strategy, spot:payoff.spot, params:payoff.params }); setPayoffResult(data) }
    catch (e) { alert(e.response?.data?.detail || 'Failed') }
    finally { setPayoffLoading(false) }
  }

  const getChain = async () => {
    setChainLoading(true)
    try { const { data } = await api.post('/options/chain', chain); setChainResult(data) }
    catch (e) { alert(e.response?.data?.detail || 'Failed') }
    finally { setChainLoading(false) }
  }

  const chartData = payoffResult ? payoffResult.S_range.map((s,i) => ({ price:s, pnl:payoffResult.pnl[i] })) : []

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Calculator className="w-6 h-6 text-green-400"/>
        <div>
          <h1 className="text-2xl font-bold text-white">Options Calculator</h1>
          <p className="text-gray-400 text-sm">Black-Scholes pricing, Greeks & strategy P&L diagrams</p>
        </div>
      </div>

      <div className="flex gap-2 mb-6">
        {[['price','Option Pricer'],['payoff','Strategy P&L'],['chain','Options Chain']].map(([t,l]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab===t ? 'bg-green-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>{l}
          </button>
        ))}
      </div>

      {tab === 'price' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card border-gray-800 space-y-4">
            <h3 className="font-semibold text-white">Black-Scholes Pricer</h3>
            <div className="grid grid-cols-2 gap-3">
              {[['Spot Price','spot'],['Strike Price','strike']].map(([label,key]) => (
                <div key={key}>
                  <label className="block text-xs text-gray-400 mb-1">{label}</label>
                  <input type="number" className="input" value={pricer[key]} onChange={e => setPricer({...pricer,[key]:Number(e.target.value)})}/>
                </div>
              ))}
              <div>
                <label className="block text-xs text-gray-400 mb-1">Days to Expiry</label>
                <input type="number" className="input" value={pricer.days_to_expiry} onChange={e => setPricer({...pricer,days_to_expiry:Number(e.target.value)})}/>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Implied Volatility (%)</label>
                <input type="number" step="1" className="input" value={(pricer.volatility*100).toFixed(0)} onChange={e => setPricer({...pricer,volatility:Number(e.target.value)/100})}/>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Risk-Free Rate (%)</label>
                <input type="number" step="0.1" className="input" value={(pricer.risk_free_rate*100).toFixed(1)} onChange={e => setPricer({...pricer,risk_free_rate:Number(e.target.value)/100})}/>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Option Type</label>
                <select className="input" value={pricer.option_type} onChange={e => setPricer({...pricer,option_type:e.target.value})}>
                  <option value="call">Call</option><option value="put">Put</option>
                </select>
              </div>
            </div>
            <button onClick={priceOption} disabled={priceLoading} className="btn-primary text-white w-full py-2.5">
              {priceLoading ? <Loader className="w-4 h-4 animate-spin mx-auto"/> : 'Calculate Price & Greeks'}
            </button>
          </div>
          {priceResult && (
            <div className="space-y-4">
              <div className="card border-green-700 bg-green-900/20">
                <p className="text-sm text-gray-400">Option Price</p>
                <p className="text-4xl font-black text-green-300 mt-1">₹{priceResult.price}</p>
                <p className="text-sm text-gray-400 mt-1">{priceResult.moneyness} · Intrinsic: ₹{priceResult.intrinsic} · Time: ₹{priceResult.time_value}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <GreekCard label="Delta" value={priceResult.delta} desc="Price sensitivity"/>
                <GreekCard label="Gamma" value={priceResult.gamma} desc="Delta rate of change"/>
                <GreekCard label="Theta" value={priceResult.theta} desc="Daily time decay (₹)"/>
                <GreekCard label="Vega"  value={priceResult.vega}  desc="IV sensitivity"/>
              </div>
              <div className="card border-gray-700 space-y-1 text-xs text-gray-400">
                <p>• Δ={priceResult.delta} → option moves ₹{Math.abs(priceResult.delta).toFixed(2)} per ₹1 in spot</p>
                <p>• Θ={priceResult.theta} → loses ₹{Math.abs(priceResult.theta).toFixed(2)} per day (time decay)</p>
                <p>• V={priceResult.vega} → gains/loses ₹{priceResult.vega.toFixed(2)} per 1% IV change</p>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'payoff' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card border-gray-800 space-y-4">
            <h3 className="font-semibold text-white">Strategy Payoff Diagram</h3>
            <div>
              <label className="block text-xs text-gray-400 mb-2">Strategy</label>
              <div className="space-y-2">
                {STRATEGIES.map(s => (
                  <div key={s.id} onClick={() => setPayoff(p => ({...p, strategy:s.id}))}
                    className={`p-2 rounded-lg border cursor-pointer transition-all text-sm ${payoff.strategy===s.id ? 'border-green-500 bg-green-900/20 text-white' : 'border-gray-700 text-gray-400 hover:border-gray-600'}`}>
                    {s.label}
                  </div>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Spot Price</label>
              <input type="number" className="input" value={payoff.spot} onChange={e => setPayoff(p => ({...p,spot:Number(e.target.value)}))}/>
            </div>
            {STRATEGIES.find(s => s.id===payoff.strategy)?.params.map(param => (
              <div key={param}>
                <label className="block text-xs text-gray-400 mb-1">{param.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}</label>
                <input type="number" className="input" value={payoff.params[param] || ''}
                  onChange={e => setPayoff(p => ({...p, params:{...p.params,[param]:Number(e.target.value)}}))}/>
              </div>
            ))}
            <button onClick={getPayoff} disabled={payoffLoading} className="btn-primary w-full py-2.5">
              {payoffLoading ? <Loader className="w-4 h-4 animate-spin mx-auto"/> : 'Show P&L Diagram'}
            </button>
          </div>
          {payoffResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="card border-green-700 bg-green-900/20 text-center">
                  <p className="text-xs text-gray-400">Max Profit</p>
                  <p className="text-lg font-bold text-green-400 mt-1">₹{payoffResult.max_profit > 1e8 ? '∞' : payoffResult.max_profit}</p>
                </div>
                <div className="card border-red-700 bg-red-900/20 text-center">
                  <p className="text-xs text-gray-400">Max Loss</p>
                  <p className="text-lg font-bold text-red-400 mt-1">₹{payoffResult.max_loss}</p>
                </div>
                <div className="card border-yellow-700 bg-yellow-900/20 text-center">
                  <p className="text-xs text-gray-400">Breakeven</p>
                  <p className="text-sm font-bold text-yellow-400 mt-1">{payoffResult.breakevens.join(', ') || 'N/A'}</p>
                </div>
              </div>
              <div className="card border-gray-800">
                <h4 className="text-sm font-medium text-gray-300 mb-3">P&L at Expiry</h4>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937"/>
                    <XAxis dataKey="price" tick={{ fill:'#6b7280', fontSize:10 }} tickFormatter={v => `₹${v}`}/>
                    <YAxis tick={{ fill:'#6b7280', fontSize:10 }} tickFormatter={v => `₹${v}`}/>
                    <Tooltip formatter={v => [`₹${v}`,'P&L']} contentStyle={{ background:'#111827', border:'1px solid #374151', borderRadius:8 }}/>
                    <ReferenceLine y={0} stroke="#6b7280" strokeDasharray="4 4"/>
                    <Area type="monotone" dataKey="pnl" stroke="#16a34a" fill="#16a34a22" strokeWidth={2} dot={false}/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'chain' && (
        <div className="space-y-4">
          <div className="card border-gray-800">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Spot Price</label>
                <input type="number" className="input w-32" value={chain.spot} onChange={e => setChain(c => ({...c,spot:Number(e.target.value)}))}/>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Days to Expiry</label>
                <input type="number" className="input w-28" value={chain.days_to_expiry} onChange={e => setChain(c => ({...c,days_to_expiry:Number(e.target.value)}))}/>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">IV (%)</label>
                <input type="number" className="input w-24" value={(chain.volatility*100).toFixed(0)} onChange={e => setChain(c => ({...c,volatility:Number(e.target.value)/100}))}/>
              </div>
              <button onClick={getChain} disabled={chainLoading} className="btn-primary flex items-center gap-2">
                {chainLoading ? <Loader className="w-4 h-4 animate-spin"/> : 'Generate Chain'}
              </button>
            </div>
          </div>
          {chainResult && (
            <div className="card border-gray-800 p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-800/60">
                    <tr>
                      <th className="px-3 py-2 text-gray-400 text-center" colSpan={4}>CALLS</th>
                      <th className="px-3 py-2 text-gray-300 font-bold text-center bg-gray-700">STRIKE</th>
                      <th className="px-3 py-2 text-gray-400 text-center" colSpan={4}>PUTS</th>
                    </tr>
                    <tr className="border-b border-gray-700">
                      {['Price','Delta','Theta','Vega'].map(h => <th key={h} className="px-3 py-2 text-left text-gray-500 uppercase">{h}</th>)}
                      <th className="px-3 py-2 text-center text-gray-300 font-bold bg-gray-700/50">Strike</th>
                      {['Price','Delta','Theta','Vega'].map(h => <th key={h} className="px-3 py-2 text-left text-gray-500 uppercase">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {chainResult.chain.map(row => (
                      <tr key={row.strike} className={`hover:bg-gray-800/30 ${row.moneyness==='ATM' ? 'bg-yellow-900/10' : ''}`}>
                        <td className="px-3 py-2 text-green-300 font-medium">₹{row.call_price}</td>
                        <td className="px-3 py-2 text-gray-300">{row.call_delta}</td>
                        <td className="px-3 py-2 text-red-400">{row.call_theta}</td>
                        <td className="px-3 py-2 text-blue-400">{row.call_vega}</td>
                        <td className={`px-3 py-2 text-center font-bold bg-gray-700/30 ${row.moneyness==='ATM' ? 'text-yellow-300' : 'text-gray-200'}`}>
                          {row.strike}{row.moneyness==='ATM' && <span className="text-yellow-400 text-xs ml-1">ATM</span>}
                        </td>
                        <td className="px-3 py-2 text-green-300 font-medium">₹{row.put_price}</td>
                        <td className="px-3 py-2 text-gray-300">{row.put_delta}</td>
                        <td className="px-3 py-2 text-red-400">{row.put_theta}</td>
                        <td className="px-3 py-2 text-blue-400">{row.put_vega}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
