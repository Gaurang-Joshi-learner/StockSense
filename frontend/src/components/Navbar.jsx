import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { TrendingUp, LayoutDashboard, Search, FlaskConical, Calculator, Briefcase, LogOut, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import clsx from 'clsx'

const NAV = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/screener',  icon: Search,          label: 'Screener'  },
  { to: '/backtest',  icon: FlaskConical,    label: 'Backtest'  },
  { to: '/options',   icon: Calculator,      label: 'Options'   },
  { to: '/portfolio', icon: Briefcase,       label: 'Portfolio' },
]

export default function Navbar() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  return (
    <nav className="bg-gray-900 border-b border-gray-800 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-16">
        <Link to="/dashboard" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center">
            <TrendingUp className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-white text-lg">StockSense</span>
          <span className="text-xs text-green-400 font-medium hidden sm:block">NSE/BSE</span>
        </Link>

        <div className="flex items-center gap-1">
          {NAV.map(({ to, icon: Icon, label }) => (
            <Link key={to} to={to} className={clsx(
              'flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
              pathname.startsWith(to)
                ? 'bg-green-900/40 text-green-300'
                : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
            )}>
              <Icon className="w-4 h-4" />
              <span className="hidden md:block">{label}</span>
            </Link>
          ))}
        </div>

        <div className="relative">
          <button onClick={() => setOpen(!open)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-800 transition-colors">
            <div className="w-8 h-8 bg-green-800 rounded-full flex items-center justify-center">
              <span className="text-green-200 text-sm font-bold">
                {user?.full_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase()}
              </span>
            </div>
            <span className="hidden sm:block text-sm text-gray-300 max-w-[120px] truncate">
              {user?.full_name || user?.email}
            </span>
            <ChevronDown className="w-4 h-4 text-gray-500" />
          </button>
          {open && (
            <div className="absolute right-0 mt-1 w-44 bg-gray-800 rounded-lg shadow-xl border border-gray-700 py-1 z-50">
              <div className="px-4 py-2 text-xs text-gray-500 border-b border-gray-700">
                {user?.plan?.toUpperCase() || 'FREE'} plan
              </div>
              <button onClick={() => { logout(); navigate('/login') }}
                className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-400 hover:bg-gray-700">
                <LogOut className="w-4 h-4" />Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  )
}
