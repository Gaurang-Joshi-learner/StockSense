export const fmt = {
  currency: v => v == null ? 'N/A' : v >= 1e7 ? `₹${(v/1e7).toFixed(2)}Cr` : v >= 1e5 ? `₹${(v/1e5).toFixed(2)}L` : `₹${Number(v).toLocaleString('en-IN')}`,
  pct: v => v == null ? 'N/A' : `${v > 0 ? '+' : ''}${Number(v).toFixed(2)}%`,
  num: (v, d=2) => v == null ? 'N/A' : Number(v).toFixed(d),
  date: d => new Date(d).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }),
}
export const signalColor = s => ({ STRONG_BUY:'text-green-400', BUY:'text-green-400', NEUTRAL:'text-yellow-400', SELL:'text-red-400', STRONG_SELL:'text-red-400' })[s] || 'text-gray-400'
export const signalBg   = s => ({ STRONG_BUY:'bg-green-900/30 border-green-700', BUY:'bg-green-900/20 border-green-800', NEUTRAL:'bg-yellow-900/20 border-yellow-800', SELL:'bg-red-900/20 border-red-800', STRONG_SELL:'bg-red-900/30 border-red-700' })[s] || 'bg-gray-800 border-gray-700'
export const pnlColor   = v => v > 0 ? 'text-green-400' : v < 0 ? 'text-red-400' : 'text-gray-400'
