import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../lib/api'
import { Search, Loader, Filter } from 'lucide-react'
import { signalColor, signalBg } from '../lib/utils'

const STRATEGIES = ['momentum','mean_reversion','trend','breakout']
const UNIVERSES  = ['nifty50','nifty_next50','both']

export default function Screener() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ strategy:'momentum', signal_filter:'BUY', universe:'nifty50', timeframe:'1y', exchange:'NSE' })
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [meta, setMeta] = useState(null)

  const run = async () => {
    setLoading(true); setResults([])
    try {
      const { data } = await api.post('/screener/run', form)
      setResults(data.results)
      setMeta({ total: data.total_screened, matches: data.matches })
    } catch (e) { alert(e.response?.data?.detail || 'Screener failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Search className="w-6 h-6 text-green-400"/>
        <div>
          <h1 className="text-2xl font-bold text-white">Stock Screener</h1>
          <p className="text-gray-400 text-sm">Filter NSE/BSE stocks by strategy signals</p>
        </div>
      </div>

      <div className="card border-gray-800 mb-6">
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Strategy</label>
            <select className="input w-44" value={form.strategy} onChange={e => setForm({...form, strategy: e.target.value})}>
              {STRATEGIES.map(s => <option key={s} value={s}>{s.replace(/_/g,' ').replace(/\b\w/g, c => c.toUpperCase())}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Signal</label>
            <select className="input w-28" value={form.signal_filter} onChange={e => setForm({...form, signal_filter: e.target.value})}>
              <option value="BUY">BUY</option><option value="SELL">SELL</option><option value="ALL">ALL</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Universe</label>
            <select className="input w-36" value={form.universe} onChange={e => setForm({...form, universe: e.target.value})}>
              {UNIVERSES.map(u => <option key={u} value={u}>{u.replace(/_/g,' ').toUpperCase()}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Timeframe</label>
            <select className="input w-24" value={form.timeframe} onChange={e => setForm({...form, timeframe: e.target.value})}>
              {['1y','2y'].map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <button onClick={run} disabled={loading} className="btn-primary text-white flex items-center gap-2 px-6 py-2.5">
            {loading ? <><Loader className="w-4 h-4 animate-spin"/>Scanning...</> : <><Filter className="w-4 h-4"/>Run Screener</>}
          </button>
        </div>
        {loading && <p className="text-xs text-yellow-400 mt-3">⏳ Scanning {form.universe==='nifty50' ? 50 : form.universe==='nifty_next50' ? 20 : 70} stocks in parallel. Takes 30–60 seconds.</p>}
      </div>

      {meta && (
        <div className="flex items-center gap-4 mb-4">
          <p className="text-gray-400 text-sm">Scanned <span className="text-white font-medium">{meta.total}</span> stocks</p>
          <p className="text-green-400 text-sm font-medium">{meta.matches} matches found</p>
        </div>
      )}

      {results.length > 0 && (
        <div className="card border-gray-800 p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-800/60">
                <tr>{['Ticker','Signal','Strength','Close','RSI','ADX','Vol Ratio','MACD','5d Ret','20d Ret'].map(h => (
                  <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-gray-400 uppercase">{h}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {results.map(r => (
                  <tr key={r.ticker} className="hover:bg-gray-800/40 cursor-pointer transition-colors"
                    onClick={() => navigate(`/stock/${r.ticker}?exchange=${r.exchange || form.exchange}`)}>
                    <td className="px-3 py-3">
                      <p className="font-bold text-white">{r.ticker.replace('.NS','').replace('.BO','')}</p>
                      <p className="text-xs text-gray-500">{r.exchange || form.exchange}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded border ${signalBg(r.overall_signal)} ${signalColor(r.overall_signal)}`}>{r.overall_signal}</span>
                    </td>
                    <td className={`px-3 py-3 font-medium ${r.signal_strength > 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {r.signal_strength > 0 ? '+' : ''}{r.signal_strength}%
                    </td>
                    <td className="px-3 py-3 text-gray-200">₹{r.close?.toFixed(2)}</td>
                    <td className="px-3 py-3"><span className={r.rsi < 30 ? 'text-green-400' : r.rsi > 70 ? 'text-red-400' : 'text-gray-300'}>{r.rsi?.toFixed(1)}</span></td>
                    <td className="px-3 py-3 text-gray-300">{r.adx?.toFixed(1)}</td>
                    <td className="px-3 py-3"><span className={r.volume_ratio > 1.5 ? 'text-yellow-400' : 'text-gray-400'}>{r.volume_ratio?.toFixed(1)}x</span></td>
                    <td className={`px-3 py-3 ${r.macd_hist > 0 ? 'text-green-400' : 'text-red-400'}`}>{r.macd_hist?.toFixed(4)}</td>
                    <td className={`px-3 py-3 font-medium ${r.returns_5d > 0 ? 'text-green-400' : 'text-red-400'}`}>{r.returns_5d > 0 ? '+' : ''}{r.returns_5d?.toFixed(2)}%</td>
                    <td className={`px-3 py-3 font-medium ${r.returns_20d > 0 ? 'text-green-400' : 'text-red-400'}`}>{r.returns_20d > 0 ? '+' : ''}{r.returns_20d?.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && results.length === 0 && meta && (
        <div className="text-center py-16 text-gray-500">
          <Search className="w-12 h-12 mx-auto mb-3 opacity-30"/>
          <p>No {form.signal_filter} signals found in {form.universe}</p>
          <p className="text-sm mt-1">Try a different strategy or timeframe</p>
        </div>
      )}
    </div>
  )
}
