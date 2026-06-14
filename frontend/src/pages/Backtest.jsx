import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../lib/api'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { FlaskConical, Loader, AlertTriangle } from 'lucide-react'
import { fmt, pnlColor } from '../lib/utils'

const STRATEGIES = [
  { id:'momentum',       label:'RSI + MACD Momentum',       desc:'Buy on RSI oversold + MACD bullish crossover' },
  { id:'mean_reversion', label:'Bollinger Mean Reversion',   desc:'Buy near lower BB with RSI confirmation' },
  { id:'trend',          label:'EMA Crossover + ADX',        desc:'EMA21/50 crossover with strong ADX filter' },
  { id:'breakout',       label:'Volume Breakout',            desc:'20-day high/low break on above-avg volume' },
]

export default function Backtest() {
  const [sp] = useSearchParams()
  const [form, setForm] = useState({
    ticker: sp.get('ticker') || 'RELIANCE',
    exchange: sp.get('exchange') || 'NSE',
    strategy: 'momentum', timeframe: '2y',
    initial_capital: 1000000, position_size_pct: 0.10,
    stop_loss_pct: 0.05, take_profit_pct: 0.10,
  })
  const [running, setRunning] = useState(false)
  const [btId, setBtId]       = useState(null)
  const [result, setResult]   = useState(null)
  const [history, setHistory] = useState([])
  const [tab, setTab]         = useState('config')

  useEffect(() => {
    api.get('/backtest/').then(({ data }) => setHistory(data)).catch(() => {})
  }, [result])

  useEffect(() => {
    if (!btId) return
    const poll = setInterval(async () => {
      try {
        const { data } = await api.get(`/backtest/${btId}`)
        if (data.status === 'done') {
          setResult(data); setRunning(false); setBtId(null); setTab('results'); clearInterval(poll)
        } else if (data.status === 'failed') {
          alert('Backtest failed: ' + (data.error || 'unknown')); setRunning(false); setBtId(null); clearInterval(poll)
        }
      } catch {}
    }, 2000)
    return () => clearInterval(poll)
  }, [btId])

  const run = async () => {
    setRunning(true); setResult(null)
    try {
      const { data } = await api.post('/backtest/run', {
        ticker: form.ticker.toUpperCase(), exchange: form.exchange,
        strategy: form.strategy, timeframe: form.timeframe,
        initial_capital: Number(form.initial_capital),
        position_size_pct: Number(form.position_size_pct),
        stop_loss_pct: Number(form.stop_loss_pct),
        take_profit_pct: Number(form.take_profit_pct),
      })
      setBtId(data.id)
    } catch (err) { alert(err.response?.data?.detail || 'Failed'); setRunning(false) }
  }

  const metrics = result?.result?.metrics
  const trades  = result?.result?.trades || []
  const equity  = result?.result?.equity_curve || []

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <FlaskConical className="w-6 h-6 text-green-400"/>
        <h1 className="text-2xl font-bold text-white">Strategy Backtester</h1>
      </div>

      <div className="flex gap-2 mb-6">
        {[['config','Configure'],['results','Results'],['history','History']].map(([t,l]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab===t ? 'bg-green-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>{l}
          </button>
        ))}
      </div>

      {tab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card border-gray-800 space-y-4">
            <h3 className="font-semibold text-white">Stock & Strategy</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Ticker</label>
                <input className="input" value={form.ticker} onChange={e => setForm({...form, ticker: e.target.value.toUpperCase()})} placeholder="RELIANCE"/>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Exchange</label>
                <select className="input" value={form.exchange} onChange={e => setForm({...form, exchange: e.target.value})}>
                  <option value="NSE">NSE</option><option value="BSE">BSE</option><option value="US">US</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-2">Strategy</label>
              <div className="space-y-2">
                {STRATEGIES.map(s => (
                  <div key={s.id} onClick={() => setForm({...form, strategy: s.id})}
                    className={`p-3 rounded-lg border cursor-pointer transition-all ${form.strategy===s.id ? 'border-green-500 bg-green-900/20' : 'border-gray-700 hover:border-gray-600'}`}>
                    <p className="text-sm font-medium text-white">{s.label}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Timeframe</label>
              <div className="flex gap-2">
                {['1y','2y','5y'].map(t => (
                  <button key={t} onClick={() => setForm({...form, timeframe: t})}
                    className={`px-3 py-1.5 rounded text-sm transition-colors ${form.timeframe===t ? 'bg-green-600 text-white' : 'bg-gray-800 text-gray-400'}`}>{t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="card border-gray-800 space-y-4">
            <h3 className="font-semibold text-white">Risk Parameters</h3>
            {[
              ['Initial Capital (₹)', 'initial_capital', 100000, 10000000, 50000],
              ['Position Size %',     'position_size_pct', 0.05, 0.50, 0.01],
              ['Stop Loss %',         'stop_loss_pct',     0.01, 0.20, 0.01],
              ['Take Profit %',       'take_profit_pct',   0.05, 0.50, 0.01],
            ].map(([label, key, min, max, step]) => (
              <div key={key}>
                <div className="flex justify-between mb-1">
                  <label className="text-xs text-gray-400">{label}</label>
                  <span className="text-xs text-green-400">
                    {key === 'initial_capital' ? fmt.currency(form[key]) : `${(form[key]*100).toFixed(0)}%`}
                  </span>
                </div>
                <input type="range" min={min} max={max} step={step} value={form[key]}
                  onChange={e => setForm({...form, [key]: Number(e.target.value)})}
                  className="w-full accent-green-500"/>
              </div>
            ))}
            <div className="p-3 bg-yellow-900/20 border border-yellow-700 rounded-lg">
              <p className="text-xs text-yellow-300 flex items-start gap-1">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5"/>
                Past performance does not guarantee future results. Includes 0.2% round-trip commission.
              </p>
            </div>
            <button onClick={run} disabled={running} className="btn-primary text-white w-full py-3 flex items-center justify-center gap-2">
              {running ? <><Loader className="w-5 h-5 animate-spin"/>Running...</> : <><FlaskConical className="w-5 h-5"/>Run Backtest</>}
            </button>
          </div>
        </div>
      )}

      {tab === 'results' && (
        <div className="space-y-6">
          {!metrics && <div className="text-center py-16 text-gray-500">Run a backtest first to see results</div>}
          {metrics && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  ['Total Return',  fmt.pct(metrics.total_return_pct), metrics.total_return_pct > 0],
                  ['CAGR',          fmt.pct(metrics.cagr_pct),         metrics.cagr_pct > 0],
                  ['Sharpe Ratio',  fmt.num(metrics.sharpe_ratio),     metrics.sharpe_ratio > 1],
                  ['Max Drawdown',  fmt.pct(metrics.max_drawdown_pct), false],
                  ['Win Rate',      fmt.pct(metrics.win_rate_pct),     metrics.win_rate_pct > 50],
                  ['Profit Factor', fmt.num(metrics.profit_factor),    metrics.profit_factor > 1],
                  ['Total Trades',  metrics.n_trades,                  null],
                  ['Final Value',   fmt.currency(metrics.final_value), metrics.final_value > metrics.initial_capital],
                ].map(([label, value, positive]) => (
                  <div key={label} className="card border-gray-800">
                    <p className="text-xs text-gray-500">{label}</p>
                    <p className={`text-xl font-bold mt-1 ${positive===null ? 'text-white' : positive ? 'text-green-400' : 'text-red-400'}`}>{value}</p>
                  </div>
                ))}
              </div>

              <div className="card border-gray-800">
                <h3 className="font-semibold text-white mb-4">Equity Curve</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <AreaChart data={equity.map((e,i) => ({ i, value: e.value, date: e.date }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937"/>
                    <XAxis dataKey="date" tick={{ fill:'#6b7280', fontSize:10 }} tickFormatter={d => d?.slice(0,7) || ''}/>
                    <YAxis tick={{ fill:'#6b7280', fontSize:10 }} tickFormatter={v => `₹${(v/1000).toFixed(0)}K`}/>
                    <Tooltip formatter={v => [fmt.currency(v),'Portfolio Value']} contentStyle={{ background:'#111827', border:'1px solid #374151', borderRadius:8 }} labelStyle={{ color:'#e5e7eb' }}/>
                    <Area type="monotone" dataKey="value" stroke="#16a34a" fill="#16a34a22" strokeWidth={2} dot={false}/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="card border-gray-800 p-0 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-800">
                  <h3 className="font-semibold text-white">Trade Log ({trades.length} trades)</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-800/50">
                      <tr>{['Entry','Exit','Direction','Entry ₹','Exit ₹','P&L','Return %','Reason'].map(h => (
                        <th key={h} className="px-3 py-2 text-left text-xs font-semibold text-gray-400 uppercase">{h}</th>
                      ))}</tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800">
                      {trades.slice(0,50).map((t,i) => (
                        <tr key={i} className="hover:bg-gray-800/30">
                          <td className="px-3 py-2 text-gray-300 text-xs">{t.entry_date}</td>
                          <td className="px-3 py-2 text-gray-300 text-xs">{t.exit_date || '—'}</td>
                          <td className="px-3 py-2"><span className={`text-xs font-bold ${t.direction==='LONG' ? 'text-green-400' : 'text-red-400'}`}>{t.direction}</span></td>
                          <td className="px-3 py-2 text-gray-200">₹{t.entry_price?.toFixed(2)}</td>
                          <td className="px-3 py-2 text-gray-200">₹{t.exit_price?.toFixed(2)}</td>
                          <td className={`px-3 py-2 font-medium ${pnlColor(t.pnl)}`}>₹{t.pnl?.toFixed(0)}</td>
                          <td className={`px-3 py-2 ${pnlColor(t.return_pct)}`}>{t.return_pct?.toFixed(2)}%</td>
                          <td className="px-3 py-2 text-xs text-gray-400">{t.exit_reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="card border-gray-800 p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-800"><h3 className="font-semibold text-white">Past Backtests</h3></div>
          {history.length === 0 ? <div className="text-center py-12 text-gray-500">No backtests yet</div> : (
            <div className="divide-y divide-gray-800">
              {history.map(bt => (
                <div key={bt.id} className="px-4 py-3 flex items-center justify-between hover:bg-gray-800/30">
                  <div>
                    <p className="font-medium text-white">{bt.ticker} — {bt.strategy}</p>
                    <p className="text-xs text-gray-500">{bt.timeframe} · {new Date(bt.created_at).toLocaleDateString('en-IN')}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded border ${bt.status==='done' ? 'bg-green-900/30 border-green-800 text-green-400' : bt.status==='failed' ? 'bg-red-900/30 border-red-800 text-red-400' : 'bg-yellow-900/30 border-yellow-800 text-yellow-400'}`}>{bt.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
