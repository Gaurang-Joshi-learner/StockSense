import { useState, useEffect } from 'react'
import api from '../lib/api'
import { Briefcase, Plus, Loader, RotateCcw, AlertTriangle } from 'lucide-react'
import { fmt, pnlColor } from '../lib/utils'

export default function Portfolio() {
  const [portfolio, setPortfolio] = useState(null)
  const [loading, setLoading]     = useState(true)
  const [form, setForm]           = useState({ ticker:'', exchange:'NSE', direction:'LONG', quantity:1, stop_loss:'', take_profit:'' })
  const [openLoading, setOpenLoading] = useState(false)
  const [tab, setTab]             = useState('positions')

  const fetchPortfolio = async () => {
    try { const { data } = await api.get('/portfolio/'); setPortfolio(data) }
    catch {}
    finally { setLoading(false) }
  }

  useEffect(() => { fetchPortfolio() }, [])

  const openTrade = async () => {
    if (!form.ticker) return
    setOpenLoading(true)
    try {
      await api.post('/portfolio/open', {
        ticker: form.ticker.toUpperCase(), exchange: form.exchange,
        direction: form.direction, quantity: Number(form.quantity),
        stop_loss:   form.stop_loss   ? Number(form.stop_loss)   : undefined,
        take_profit: form.take_profit ? Number(form.take_profit) : undefined,
      })
      setForm({ ticker:'', exchange:'NSE', direction:'LONG', quantity:1, stop_loss:'', take_profit:'' })
      await fetchPortfolio()
    } catch (e) { alert(e.response?.data?.detail || 'Failed to open trade') }
    finally { setOpenLoading(false) }
  }

  const closeTrade = async (ticker) => {
    if (!confirm(`Close position in ${ticker}?`)) return
    try { await api.post('/portfolio/close', { ticker }); await fetchPortfolio() }
    catch (e) { alert(e.response?.data?.detail || 'Failed') }
  }

  const resetPortfolio = async () => {
    if (!confirm('Reset portfolio to ₹10,00,000? All positions and history will be cleared.')) return
    try { await api.post('/portfolio/reset'); await fetchPortfolio() }
    catch {}
  }

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader className="w-8 h-8 text-green-500 animate-spin"/></div>

  const positions    = portfolio?.positions || []
  const closedTrades = portfolio?.closed_trades || []

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Briefcase className="w-6 h-6 text-green-400"/>
          <div>
            <h1 className="text-2xl font-bold text-white">Paper Portfolio</h1>
            <p className="text-gray-400 text-sm">Virtual trading — no real money at risk</p>
          </div>
        </div>
        <button onClick={resetPortfolio} className="btn-secondary flex items-center gap-2 text-sm">
          <RotateCcw className="w-4 h-4"/>Reset
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {[
          ['Available Capital',  fmt.currency(portfolio?.current_capital),       null],
          ['Portfolio Value',    fmt.currency(portfolio?.total_portfolio_value),  portfolio?.total_portfolio_value > portfolio?.initial_capital],
          ['Unrealized P&L',    fmt.currency(portfolio?.total_unrealized_pnl),   (portfolio?.total_unrealized_pnl || 0) > 0],
          ['Realized P&L',      fmt.currency(portfolio?.total_realized_pnl),     (portfolio?.total_realized_pnl || 0) > 0],
        ].map(([label, value, positive]) => (
          <div key={label} className="card border-gray-800">
            <p className="text-xs text-gray-500">{label}</p>
            <p className={`text-lg font-bold mt-1 ${positive === null ? 'text-white' : positive ? 'text-green-400' : 'text-red-400'}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-2 mb-6">
        {[['positions',`Open Positions (${positions.length})`],['history',`Trade History (${closedTrades.length})`],['open','Open New Trade']].map(([t,l]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab===t ? 'bg-green-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>{l}
          </button>
        ))}
      </div>

      {tab === 'positions' && (
        <div className="card border-gray-800 p-0 overflow-hidden">
          {positions.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-30"/>
              <p>No open positions</p>
              <button onClick={() => setTab('open')} className="btn-primary mt-3 text-sm">Open a trade</button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-800/60">
                  <tr>{['Ticker','Direction','Qty','Entry ₹','Current ₹','Unrealized P&L','Return %','Stop Loss','Take Profit','Action'].map(h => (
                    <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-gray-400 uppercase">{h}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {positions.map(pos => (
                    <tr key={pos.ticker} className="hover:bg-gray-800/30">
                      <td className="px-3 py-3 font-bold text-white">{pos.ticker.replace('.NS','').replace('.BO','')}</td>
                      <td className="px-3 py-3"><span className={`text-xs font-bold ${pos.direction==='LONG' ? 'text-green-400' : 'text-red-400'}`}>{pos.direction}</span></td>
                      <td className="px-3 py-3 text-gray-300">{pos.quantity}</td>
                      <td className="px-3 py-3 text-gray-200">₹{pos.entry_price?.toFixed(2)}</td>
                      <td className="px-3 py-3 text-white font-medium">₹{pos.current_price?.toFixed(2) || '...'}</td>
                      <td className={`px-3 py-3 font-medium ${pnlColor(pos.unrealized_pnl)}`}>₹{pos.unrealized_pnl?.toFixed(0)}</td>
                      <td className={`px-3 py-3 font-medium ${pnlColor(pos.return_pct)}`}>{pos.return_pct?.toFixed(2)}%</td>
                      <td className="px-3 py-3 text-gray-400">{pos.stop_loss ? `₹${pos.stop_loss}` : '—'}</td>
                      <td className="px-3 py-3 text-gray-400">{pos.take_profit ? `₹${pos.take_profit}` : '—'}</td>
                      <td className="px-3 py-3">
                        <button onClick={() => closeTrade(pos.ticker)} className="text-xs btn-danger px-2 py-1">Close</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="card border-gray-800 p-0 overflow-hidden">
          {closedTrades.length === 0 ? (
            <div className="text-center py-16 text-gray-500"><p>No closed trades yet</p></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-800/60">
                  <tr>{['Ticker','Direction','Qty','Entry ₹','Exit ₹','P&L','Return %','Exit Date'].map(h => (
                    <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-gray-400 uppercase">{h}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {[...closedTrades].reverse().map((t,i) => (
                    <tr key={i} className="hover:bg-gray-800/30">
                      <td className="px-3 py-3 font-bold text-white">{t.ticker?.replace('.NS','')}</td>
                      <td className="px-3 py-3"><span className={`text-xs font-bold ${t.direction==='LONG' ? 'text-green-400' : 'text-red-400'}`}>{t.direction}</span></td>
                      <td className="px-3 py-3 text-gray-300">{t.quantity}</td>
                      <td className="px-3 py-3 text-gray-200">₹{t.entry_price?.toFixed(2)}</td>
                      <td className="px-3 py-3 text-gray-200">₹{t.exit_price?.toFixed(2)}</td>
                      <td className={`px-3 py-3 font-bold ${pnlColor(t.pnl)}`}>₹{t.pnl?.toFixed(0)}</td>
                      <td className={`px-3 py-3 font-medium ${pnlColor(t.return_pct)}`}>{t.return_pct?.toFixed(2)}%</td>
                      <td className="px-3 py-3 text-gray-400 text-xs">{t.exit_date ? new Date(t.exit_date).toLocaleDateString('en-IN') : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'open' && (
        <div className="max-w-lg card border-gray-800 space-y-4">
          <h3 className="font-semibold text-white">Open Paper Trade</h3>
          <div className="p-3 bg-yellow-900/20 border border-yellow-700 rounded-lg text-xs text-yellow-300 flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5"/>
            Paper trading only. Current market price used as entry. No real money involved.
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Ticker</label>
              <input className="input" placeholder="RELIANCE" value={form.ticker}
                onChange={e => setForm({...form, ticker: e.target.value.toUpperCase()})}/>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Exchange</label>
              <select className="input" value={form.exchange} onChange={e => setForm({...form, exchange: e.target.value})}>
                <option value="NSE">NSE</option><option value="BSE">BSE</option><option value="US">US</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Direction</label>
              <select className="input" value={form.direction} onChange={e => setForm({...form, direction: e.target.value})}>
                <option value="LONG">LONG (Buy)</option><option value="SHORT">SHORT (Sell)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Quantity</label>
              <input type="number" min="1" className="input" value={form.quantity}
                onChange={e => setForm({...form, quantity: e.target.value})}/>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Stop Loss (optional)</label>
              <input type="number" className="input" placeholder="e.g. 2400" value={form.stop_loss}
                onChange={e => setForm({...form, stop_loss: e.target.value})}/>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Take Profit (optional)</label>
              <input type="number" className="input" placeholder="e.g. 2700" value={form.take_profit}
                onChange={e => setForm({...form, take_profit: e.target.value})}/>
            </div>
          </div>
          <button onClick={openTrade} disabled={openLoading || !form.ticker}
            className="btn-primary text-white w-full py-2.5 flex items-center justify-center gap-2">
            {openLoading ? <><Loader className="w-4 h-4 animate-spin"/>Opening...</> : <><Plus className="w-4 h-4"/>Open Trade</>}
          </button>
        </div>
      )}
    </div>
  )
}
