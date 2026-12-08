import { useEffect, useState } from 'react'
import { supabase, configured, must, fmtDate, loadPref, savePref } from './lib.js'
import Dashboard from './pages/Dashboard.jsx'
import Stock from './pages/Stock.jsx'
import Receive from './pages/Receive.jsx'
import Orders from './pages/Orders.jsx'
import Expiry from './pages/Expiry.jsx'
import Refills from './pages/Refills.jsx'
import StockCheck from './pages/StockCheck.jsx'

const TABS = {
  dashboard: { label: 'Dashboard', icon: '📊', page: Dashboard, roles: ['Owner'] },
  stock: { label: 'Stock', icon: '💊', page: Stock, roles: ['Owner', 'Staff'] },
  receive: { label: 'Receive', icon: '📦', page: Receive, roles: ['Staff'] },
  orders: { label: 'Orders', icon: '🧾', page: Orders, roles: ['Owner'] },
  expiry: { label: 'Expiry', icon: '⏳', page: Expiry, roles: ['Owner', 'Staff'] },
  refills: { label: 'Refills', icon: '🔔', page: Refills, roles: ['Staff'] },
  count: { label: 'Count', icon: '✅', page: StockCheck, roles: ['Staff'] },
}

export default function App() {
  const [role, setRole] = useState(() => loadPref('role', 'Owner'))
  const [tab, setTab] = useState(() => (loadPref('role', 'Owner') === 'Owner' ? 'dashboard' : 'stock'))
  const [settings, setSettings] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!configured) return
    supabase
      .from('settings')
      .select('key,value')
      .then((res) => {
        try {
          setSettings(Object.fromEntries(must(res).map((r) => [r.key, r.value])))
        } catch (e) {
          setError(e.message)
        }
      })
  }, [])

  const visible = Object.entries(TABS).filter(([, t]) => t.roles.includes(role))

  function switchRole(next) {
    setRole(next)
    savePref('role', next)
    if (!TABS[tab].roles.includes(next)) setTab(next === 'Owner' ? 'dashboard' : 'stock')
  }

  if (!configured) {
    return (
      <div className="shell">
        <div className="card warn">
          <h2>Database not connected</h2>
          <p>Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY as environment variables, then rebuild. See README.md.</p>
        </div>
      </div>
    )
  }

  const Page = TABS[tab].page
  return (
    <div className="shell">
      <header className="top">
        <div>
          <div className="brand">Shree Krishna Medical</div>
          <div className="sub">Stock Assistant · {settings ? fmtDate(settings.today) : '…'}</div>
        </div>
        <div className="toggle" role="group" aria-label="Role">
          {['Staff', 'Owner'].map((r) => (
            <button key={r} className={r === role ? 'on' : ''} onClick={() => switchRole(r)}>
              {r}
            </button>
          ))}
        </div>
      </header>
      <main>
        {error && <div className="card warn">Could not load settings: {error}</div>}
        {settings ? <Page settings={settings} role={role} goTo={setTab} /> : !error && <p className="muted">Loading…</p>}
      </main>
      <nav className="tabs">
        {visible.map(([key, t]) => (
          <button key={key} className={key === tab ? 'on' : ''} onClick={() => setTab(key)}>
            <span aria-hidden="true">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
