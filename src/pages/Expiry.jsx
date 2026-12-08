import { useEffect, useState } from 'react'
import { supabase, fetchAll, must, rupees, fmtDate } from '../lib.js'

const TONE = { Expired: 'red', 'Pull now': 'red', Return: 'orange', Push: 'amber' }
const HELP = {
  Expired: 'Remove from shelf',
  'Pull now': 'Remove from shelf now',
  Return: 'Return to distributor for credit',
  Push: 'Move to front / offer first',
}

export default function Expiry() {
  const [rows, setRows] = useState(null)
  const [done, setDone] = useState(new Set())
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      fetchAll(() => supabase.from('v_batch_expiry').select('*').lte('days_to_expiry', 90).gt('qty', 0).order('days_to_expiry')),
      supabase.from('alerts').select('ref_id').eq('alert_type', 'expiry'),
    ])
      .then(([b, a]) => {
        setRows(b)
        setDone(new Set(must(a).map((x) => x.ref_id)))
      })
      .catch((e) => setError(e.message))
  }, [])

  async function markDone(r) {
    const { error } = await supabase
      .from('alerts')
      .insert({ alert_type: 'expiry', ref_id: r.batch_no, message: `${r.item_name}: ${r.qty} packs, expires ${fmtDate(r.expiry_date)}`, action_taken: r.expiry_action })
    if (error) setError(error.message)
    else setDone(new Set([...done, r.batch_no]))
  }

  if (error) return <div className="card warn">Could not load expiry list: {error}</div>
  if (!rows) return <p className="muted">Loading…</p>

  const total = rows.reduce((t, r) => t + Number(r.value_at_cost), 0)
  return (
    <>
      <h1>Expiry</h1>
      <p className="muted">
        {rows.length} batches expire within 90 days · {rupees(total)} at cost
      </p>
      <div className="list">
        {rows.map((r) => (
          <div key={r.batch_no} className={`row edge-${TONE[r.expiry_action] || 'none'}`}>
            <div className="grow">
              <div className="name">{r.item_name}</div>
              <div className="muted small">
                Batch {r.batch_no} · {r.qty} packs · {rupees(r.value_at_cost)} · expires {fmtDate(r.expiry_date)} ({r.days_to_expiry} days)
              </div>
              <div className="small">{HELP[r.expiry_action]}</div>
            </div>
            <div className="right">
              <span className={`badge ${TONE[r.expiry_action]}`}>{r.expiry_action}</span>
              {done.has(r.batch_no) ? (
                <span className="done">Done ✓</span>
              ) : (
                <button className="small-btn" onClick={() => markDone(r)}>
                  Done
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
