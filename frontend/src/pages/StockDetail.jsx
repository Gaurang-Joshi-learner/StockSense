import { useState, useEffect, useRef } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { createChart } from 'lightweight-charts'
import api from '../lib/api'
import { ArrowLeft, Loader, AlertCircle } from 'lucide-react'
import { fmt, signalColor, signalBg } from '../lib/utils'

const TIMEFRAMES = ['1d','5d','1mo','3mo','6mo','1y','2y']

function IndicatorRow({ label, value, signal, reason }) {
  const color = signal==='BUY' ? 'text-green-400' : signal==='SELL' ? 'text-red-400' : 'text-yellow-400'
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-800 last:border-0">
      <span className="text-sm text-gray-400">{label}</span>
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-300">{Number(value).toFixed(2)}</span>
        <span className={`text-xs font-bold ${color}`}>{signal}</span>
      </div>
    </div>
  )
}

export default function StockDetail() {
  const { ticker } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const exchange = params.get('exchange') || 'NSE'
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [timeframe, setTimeframe] = useState('1y')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mlLoading, setMlLoading] = useState(false)
  const [mlSignal, setMlSignal] = useState(null)

  const fetchData = async (tf) => {
    setLoading(true); setError('')
    try {
      const { data: d } = await api.get(`/stocks/${ticker}`, { params: { exchange, timeframe: tf } })
      setData(d)
    } catch (e) { setError(e.response?.data?.detail || 'Failed to load') }
    finally { setLoading(false) }
  }

  useEffect(() => { fetchData(timeframe) }, [ticker, timeframe])

  useEffect(() => {
    if (!data?.ohlcv || !chartRef.current) return
    if (chartInstance.current) { chartInstance.current.remove(); chartInstance.current = null }
    const chart = createChart(chartRef.current, {
      width: chartRef.current.clientWidth, height: 350,
      layout: { background: { color: '#030712' }, textColor: '#9ca3af' },
      grid: { vertLines: { color: '#1f2937' }, horzLines: { color: '#1f2937' } },
      crosshair: { mode: 1 },
      rightPriceScale: { borderColor: '#374151' },
      timeScale: { borderColor: '#374151', timeVisible: true },
    })
    const candles = chart.addCandlestickSeries({
      upColor: '#16a34a', downColor: '#dc2626',
      borderUpColor: '#16a34a', borderDownColor: '#dc2626',
      wickUpColor: '#16a34a', wickDownColor: '#dc2626',
    })
    candles.setData(data.ohlcv)
    const vols = chart.addHistogramSeries({
      color: '#1f2937', priceFormat: { type: 'volume' },
      priceScaleId: '', scaleMargins: { top: 0.8, bottom: 0 },
    })
    vols.setData(data.ohlcv.map(d => ({
      time: d.time, value: d.volume,
      color: d.close >= d.open ? '#16a34a33' : '#dc262633',
    })))
    chart.timeScale().fitContent()
    chartInstance.current = chart
    const onResize = () => { if (chartRef.current) chart.applyOptions({ width: chartRef.current.clientWidth }) }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [data])

  const fetchML = async () => {
    setMlLoading(true)
    try {
      const { data: d } = await api.get(`/stocks/${ticker}/ml-signal`, { params: { exchange, timeframe } })
      setMlSignal(d.ml_signal)
    } catch {}
    finally { setMlLoading(false) }
  }

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader className="w-8 h-8 text-green-500 animate-spin"/></div>
  if (error) return (
    <div className="max-w-xl mx-auto px-4 py-16 text-center">
      <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3"/>
      <p className="text-gray-300">{error}</p>
      <button onClick={() => navigate('/dashboard')} className="btn-secondary mt-4">Back</button>
    </div>
  )

  const sig = data?.signal_summary

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/dashboard')} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400">
          <ArrowLeft className="w-5 h-5"/>
        </button>
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-white">{ticker.replace('.NS','').replace('.BO','')}</h1>
            <span className="text-xs text-gray-500 border border-gray-700 px-2 py-0.5 rounded">{exchange}</span>
            {sig && (
              <span className={`text-sm font-bold px-3 py-1 rounded-full border ${signalBg(sig.signal)} ${signalColor(sig.signal)}`}>
                {sig.signal}
              </span>
            )}
          </div>
          {sig && <p className="text-gray-400 text-sm mt-0.5">₹{sig.latest_close} · RSI {sig.latest_rsi} · ADX {sig.latest_adx}</p>}
        </div>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {TIMEFRAMES.map(tf => (
          <button key={tf} onClick={() => setTimeframe(tf)}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${timeframe===tf ? 'bg-green-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>
            {tf}
          </button>
        ))}
      </div>

      <div className="card border-gray-800 mb-6 p-2">
        <div ref={chartRef} className="w-full" style={{ height: '350px' }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card border-gray-800">
          <h3 className="font-semibold text-white mb-4">Signal Summary</h3>
          {sig && (
            <>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className={`text-2xl font-black ${signalColor(sig.signal)}`}>{sig.signal}</p>
                  <p className="text-sm text-gray-400">{sig.buy_signals} buy · {sig.sell_signals} sell</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500">Strength</p>
                  <p className={`text-xl font-bold ${signalColor(sig.signal)}`}>{sig.strength > 0 ? '+' : ''}{sig.strength}%</p>
                </div>
              </div>
              {Object.entries(sig.indicators || {}).map(([name, ind]) => (
                <IndicatorRow key={name} label={name} value={ind.value} signal={ind.signal} reason={ind.reason} />
              ))}
            </>
          )}
        </div>

        <div className="card border-gray-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-white">ML Signal (XGBoost)</h3>
            <button onClick={fetchML} disabled={mlLoading} className="btn-secondary text-xs px-3 py-1.5">
              {mlLoading ? <Loader className="w-3 h-3 animate-spin"/> : 'Run ML'}
            </button>
          </div>
          {!mlSignal && !mlLoading && (
            <div className="text-center py-8 text-gray-500">
              <p className="text-sm">Click "Run ML" to train XGBoost</p>
              <p className="text-xs mt-1">Walk-forward cross-validation</p>
              <p className="text-xs text-yellow-400 mt-2">⚠ Takes 20–60 seconds on CPU</p>
            </div>
          )}
          {mlLoading && <div className="flex items-center justify-center py-8"><Loader className="w-6 h-6 text-green-500 animate-spin"/></div>}
          {mlSignal && (
            <div className="space-y-3">
              <div className={`p-3 rounded-lg border ${mlSignal.latest_signal==='BUY' ? 'bg-green-900/20 border-green-700' : mlSignal.latest_signal==='SELL' ? 'bg-red-900/20 border-red-700' : 'bg-yellow-900/20 border-yellow-700'}`}>
                <p className="text-xs text-gray-400">ML Signal</p>
                <p className={`text-2xl font-black ${mlSignal.latest_signal==='BUY' ? 'text-green-400' : mlSignal.latest_signal==='SELL' ? 'text-red-400' : 'text-yellow-400'}`}>{mlSignal.latest_signal}</p>
                <p className="text-sm text-gray-300">Buy probability: {(mlSignal.latest_buy_probability*100).toFixed(1)}%</p>
              </div>
              {[
                ['CV Accuracy', `${(mlSignal.cv_accuracy*100).toFixed(1)}% ± ${(mlSignal.cv_std*100).toFixed(1)}%`],
                ['Samples', mlSignal.n_samples],
                ['Features', mlSignal.n_features],
                ['Horizon', `${mlSignal.prediction_horizon_days} days`],
              ].map(([k,v]) => (
                <div key={k} className="flex justify-between text-sm">
                  <span className="text-gray-500">{k}</span>
                  <span className="text-gray-200">{v}</span>
                </div>
              ))}
              <p className="text-xs text-yellow-400 mt-2">⚠ {mlSignal.disclaimer}</p>
            </div>
          )}
        </div>

        <div className="card border-gray-800">
          <h3 className="font-semibold text-white mb-4">Quick Actions</h3>
          <div className="space-y-2">
            <button onClick={() => navigate(`/backtest?ticker=${ticker}&exchange=${exchange}`)}
              className="w-full btn-secondary text-left flex items-center gap-2 text-sm">
              📊 Backtest this stock
            </button>
            <button onClick={() => navigate('/options')}
              className="w-full btn-secondary text-left flex items-center gap-2 text-sm">
              📐 Options calculator
            </button>
            <button onClick={() => navigate('/portfolio')}
              className="w-full btn-secondary text-left flex items-center gap-2 text-sm">
              💼 Paper trade
            </button>
            <button onClick={() => navigate('/screener')}
              className="w-full btn-secondary text-left flex items-center gap-2 text-sm">
              🔍 Find similar stocks
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
