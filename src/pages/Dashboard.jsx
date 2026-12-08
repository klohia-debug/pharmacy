import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { supabase, fetchAll, must, rupees, fmtDate, addDays } from '../lib.js'

export default function Dashboard({ settings, goTo }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const today = settings.today
    const from = addDays(today, -30)
    Promise.all([
      fetchAll(() => supabase.from('v_item_stock').select('item_id,item_name,stock_value,below_reorder')),
      fetchAll(() => supabase.from('v_batch_expiry').select('value_at_cost,days_to_expiry').lte('days_to_expiry', 90)),
      supabase.from('v_patients_due').select('patient_id', { count: 'exact', head: true }).eq('refill_action', 'Remind'),
      supabase.from('orders').select('order_id', { count: 'exact', head: true }).eq('status', 'Draft'),
      fetchAll(() => supabase.from('sales').select('sale_date,item_id,amount').gte('sale_date', from).lt('sale_date', today)),
    ])
      .then(([stock, expiring, remind, drafts, sales]) => {
        if (remind.error) throw remind.error
        if (drafts.error) throw drafts.error
        const names = Object.fromEntries(stock.map((s) => [s.item_id, s.item_name]))
        const byDay = {}
        const byItem = {}
        for (const s of sales) {
          byDay[s.sale_date] = (byDay[s.sale_date] || 0) + Number(s.amount)
          byItem[s.item_id] = (byItem[s.item_id] || 0) + Number(s.amount)
        }
        setData({
          stockValue: stock.reduce((t, s) => t + Number(s.stock_value), 0),
          below: stock.filter((s) => s.below_reorder).length,
          expiring: expiring.reduce((t, b) => t + Number(b.value_at_cost), 0),
          remind: remind.count,
          drafts: drafts.count,
          daily: Object.keys(byDay)
            .sort()
            .map((d) => ({ day: fmtDate(d).slice(0, 6), sales: Math.round(byDay[d]) })),
          top: Object.entries(byItem)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([id, amt]) => ({ id, name: names[id] || id, amt })),
          salesTotal: sales.reduce((t, s) => t + Number(s.amount), 0),
        })
      })
      .catch((e) => setError(e.message))
  }, [settings.today])

  if (error) return <div className="card warn">Could not load the dashboard: {error}</div>
  if (!data) return <p className="muted">Loading…</p>

  return (
    <>
      <h1>Today at a glance</h1>
      <div className="kpis">
        <Kpi label="Stock value (at cost)" value={rupees(data.stockValue)} />
        <Kpi label="Items below reorder level" value={data.below} tone={data.below ? 'red' : ''} onClick={() => goTo('stock')} />
        <Kpi label="Stock expiring in 90 days" value={rupees(data.expiring)} tone="amber" onClick={() => goTo('expiry')} />
        <Kpi label="Patients to remind" value={data.remind} />
        <Kpi label="Draft orders to approve" value={data.drafts} tone={data.drafts ? 'teal' : ''} onClick={() => goTo('orders')} />
      </div>

      <div className="card">
        <h2>Daily sales, last 30 days</h2>
        <p className="muted">Total {rupees(data.salesTotal)}</p>
        <div style={{ width: '100%', height: 220 }}>
          <ResponsiveContainer>
            <BarChart data={data.daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <XAxis dataKey="day" tick={{ fontSize: 10 }} interval={4} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} width={36} />
              <Tooltip formatter={(v) => rupees(v)} />
              <Bar dataKey="sales" fill="#0f766e" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h2>Top 10 items, last 30 days</h2>
        <table>
          <tbody>
            {data.top.map((t, i) => (
              <tr key={t.id}>
                <td className="muted">{i + 1}</td>
                <td>{t.name}</td>
                <td className="num">{rupees(t.amt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function Kpi({ label, value, tone = '', onClick }) {
  return (
    <button className={`kpi ${tone}`} onClick={onClick} disabled={!onClick}>
      <span className="kpi-value">{value}</span>
      <span className="kpi-label">{label}</span>
    </button>
  )
}
