import { useEffect, useState } from 'react'
import { supabase, must, rupees, fmtDate, waLink } from '../lib.js'

const SELECT = 'order_id,created_date,distributor_id,item_id,qty,free_qty,value,status,approved_at,sent_at,items(item_name,purchase_rate),distributors(name,whatsapp)'

function groupBy(rows) {
  const g = {}
  for (const r of rows) (g[r.distributor_id] ||= { name: r.distributors?.name, whatsapp: r.distributors?.whatsapp, rows: [] }).rows.push(r)
  return Object.entries(g)
}

export default function Orders({ settings }) {
  const [drafts, setDrafts] = useState(null)
  const [approved, setApproved] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  async function load() {
    try {
      setDrafts(must(await supabase.from('orders').select(SELECT).eq('status', 'Draft').order('distributor_id')))
      setApproved(
        must(await supabase.from('orders').select(SELECT).in('status', ['Approved', 'Sent']).order('approved_at', { ascending: false }).limit(200))
      )
    } catch (e) {
      setError(e.message)
    }
  }
  useEffect(() => {
    load()
  }, [])

  async function changeQty(row, qty) {
    const q = Math.max(0, Number(qty) || 0)
    setDrafts((ds) => ds.map((d) => (d.order_id === row.order_id ? { ...d, qty: q } : d)))
    const { error } = await supabase
      .from('orders')
      .update({ qty: q, value: Math.round(q * Number(row.items?.purchase_rate || 0) * 100) / 100 })
      .eq('order_id', row.order_id)
    if (error) setError(error.message)
  }

  async function approve(distributorId) {
    setBusy(distributorId)
    const { error } = await supabase
      .from('orders')
      .update({ status: 'Approved', approved_at: new Date().toISOString() })
      .eq('distributor_id', distributorId)
      .eq('status', 'Draft')
      .gt('qty', 0)
    setBusy('')
    if (error) setError(error.message)
    else load()
  }

  function orderText(group) {
    const lines = group.rows.map((r, i) => `${i + 1}. ${r.items?.item_name} — ${r.qty}`)
    return `Order from Shree Krishna Medical Stores, Vile Parle (${fmtDate(settings.today)})\n${lines.join('\n')}\nPlease confirm availability. Thank you.`
  }

  if (error) return <div className="card warn">Could not load orders: {error}</div>
  if (!drafts) return <p className="muted">Loading…</p>

  const draftGroups = groupBy(drafts)
  const approvedGroups = groupBy(approved)
  return (
    <>
      <h1>Orders</h1>
      <h2 className="section">Waiting for your approval</h2>
      {draftGroups.length === 0 && (
        <div className="card empty">No draft orders. The nightly job drafts them at 10 pm for items below their reorder level.</div>
      )}
      {draftGroups.map(([id, g]) => {
        const total = g.rows.reduce((t, r) => t + Number(r.qty) * Number(r.items?.purchase_rate || 0), 0)
        return (
          <div key={id} className="card">
            <div className="group-head">
              <div>
                <h3>{g.name}</h3>
                <div className="muted small">
                  {g.rows.length} items · {rupees(total)}
                </div>
              </div>
              <button className="primary" disabled={busy === id} onClick={() => approve(id)}>
                {busy === id ? 'Approving…' : 'Approve order'}
              </button>
            </div>
            <table>
              <tbody>
                {g.rows.map((r) => (
                  <tr key={r.order_id}>
                    <td>
                      {r.items?.item_name}
                      {r.free_qty > 0 && <div className="muted small">+{r.free_qty} free (scheme)</div>}
                    </td>
                    <td className="num">
                      <input className="qty" type="number" min="0" inputMode="numeric" value={r.qty} onChange={(e) => changeQty(r, e.target.value)} />
                    </td>
                    <td className="num muted small">{rupees(Number(r.qty) * Number(r.items?.purchase_rate || 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      })}

      <h2 className="section">Approved and sent</h2>
      {approvedGroups.length === 0 && <div className="card empty">Nothing approved yet.</div>}
      {approvedGroups.map(([id, g]) => (
        <div key={id} className="card">
          <div className="group-head">
            <div>
              <h3>{g.name}</h3>
              <div className="muted small">
                {g.rows.length} items · {g.rows.every((r) => r.status === 'Sent') ? 'Emailed' : 'Waiting to be emailed'}
              </div>
            </div>
            <a className="button wa" href={waLink(g.whatsapp, orderText(g))} target="_blank" rel="noreferrer">
              Send on WhatsApp
            </a>
          </div>
        </div>
      ))}
    </>
  )
}
