import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { TrendingUp, TrendingDown, Search, Plus, Trash2, Loader, Star } from 'lucide-react'
import { fmt, signalColor, signalBg } from '../lib/utils'

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [watchlist, setWatchlist] = useState([])
  const [stockData, setStockData] = useState({})
  const [ticker, setTicker] = useState('')
  const [exchange, setExchange] = useState('NSE')
  const [loading, setLoading] = useState(false)

  const fetchWatchlist = async () => {
    try { const { data } = await api.get('/watchlist/'); setWatchlist(data.items || []) }
    catch {}
  }

  const fetchStockData = async (items) => {
    for (const item of items) {
      try {
        const { data } = await api.get(`/stocks/${item.ticker}`, { params: { exchange: item.exchange, timeframe: '5d' } })
        setStockData(prev => ({ ...prev, [item.ticker]: data }))
      } catch {}
    }
  }

  useEffect(() => { fetchWatchlist() }, [])
  useEffect(() => { if (watchlist.length > 0) fetchStockData(watchlist) }, [watchlist.length])

  const addTicker = async () => {
    if (!ticker.trim()) return
    setLoading(true)
    try {
      await api.post('/watchlist/add', { ticker: ticker.toUpperCase(), exchange })
      setTicker('')
      await fetchWatchlist()
    } catch (err) { alert(err.response?.data?.detail || 'Failed to add') }
    finally { setLoading(false) }
  }

  const removeTicker = async (t) => {
    try { await api.delete(`/watchlist/${t}`); setWatchlist(prev => prev.filter(i => i.ticker !== t)) }
    catch {}
  }

  const indices = [
    { label: 'Nifty 50',   value: '22,147', change: '+0.8%', up: true },
    { label: 'Sensex',     value: '73,215', change: '+0.6%', up: true },
    { label: 'Bank Nifty', value: '47,832', change: '-0.2%', up: false },
    { label: 'Nifty IT',   value: '34,521', change: '+1.1%', up: true },
  ]

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">
          Good morning, {user?.full_name?.split(' ')[0] || 'Trader'} 🚀
        </h1>
        <p className="text-gray-400 mt-1">NSE/BSE Markets — India Algo Platform</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {indices.map(s => (
          <div key={s.label} className="card">
            <p className="text-xs text-gray-500">{s.label}</p>
            <p className="text-lg font-bold text-white mt-1">{s.value}</p>
            <p className={`text-sm font-medium flex items-center gap-1 ${s.up ? 'text-green-400' : 'text-red-400'}`}>
              {s.up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {s.change}
            </p>
          </div>
        ))}
      </div>

      <div className="card border-gray-800">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <Star className="w-4 h-4 text-yellow-400" />Watchlist
          </h2>
          <div className="flex items-center gap-2">
            <input value={ticker} onChange={e => setTicker(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && addTicker()}
              className="input w-32 text-sm" placeholder="RELIANCE" />
            <select value={exchange} onChange={e => setExchange(e.target.value)} className="input w-20 text-sm">
              <option value="NSE">NSE</option>
              <option value="BSE">BSE</option>
              <option value="US">US</option>
            </select>
            <button onClick={addTicker} disabled={loading} className="btn-primary px-3 py-2">
              {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {watchlist.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>Add stocks to your watchlist</p>
            <p className="text-sm mt-1 text-gray-600">Try: RELIANCE, TCS, INFY, HDFCBANK</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800">
                  {['Ticker','Exchange','Price','Signal','Strength','RSI','ADX','Actions'].map(h => (
                    <th key={h} className="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {watchlist.map(item => {
                  const d   = stockData[item.ticker]
                  const sig = d?.signal_summary
                  return (
                    <tr key={item.ticker}
                      className="hover:bg-gray-800/40 transition-colors cursor-pointer"
                      onClick={() => navigate(`/stock/${item.ticker}?exchange=${item.exchange}`)}>
                      <td className="px-3 py-3 font-bold text-white">{item.ticker.replace('.NS','').replace('.BO','')}</td>
                      <td className="px-3 py-3 text-gray-400 text-xs">{item.exchange}</td>
                      <td className="px-3 py-3 text-white">
                        {sig ? fmt.currency(sig.latest_close) : <Loader className="w-3 h-3 animate-spin text-gray-500" />}
                      </td>
                      <td className="px-3 py-3">
                        {sig ? (
                          <span className={`text-xs font-bold px-2 py-0.5 rounded border ${signalBg(sig.signal)} ${signalColor(sig.signal)}`}>
                            {sig.signal}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-3 py-3">
                        {sig ? <span className={signalColor(sig.signal)}>{sig.strength > 0 ? '+' : ''}{sig.strength}%</span> : '—'}
                      </td>
                      <td className="px-3 py-3">
                        {sig ? (
                          <span className={sig.latest_rsi < 30 ? 'text-green-400' : sig.latest_rsi > 70 ? 'text-red-400' : 'text-gray-300'}>
                            {Number(sig.latest_rsi).toFixed(1)}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-3 py-3 text-gray-300">{sig ? Number(sig.latest_adx).toFixed(1) : '—'}</td>
                      <td className="px-3 py-3">
                        <button onClick={e => { e.stopPropagation(); removeTicker(item.ticker) }}
                          className="p-1.5 hover:bg-red-900/30 rounded text-red-400 transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
