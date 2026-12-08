import { useEffect, useState } from 'react'
import { supabase, fetchAll, must, fmtDate, waLink } from '../lib.js'

export default function Refills() {
  const [rows, setRows] = useState(null)
  const [meds, setMeds] = useState({})
  const [sent, setSent] = useState(new Set())
  const [error, setError] = useState('')

  useEffect(() => {
    ;(async () => {
      try {
        const due = must(
          await supabase.from('v_patients_due').select('*').in('refill_action', ['Remind', 'Overdue']).order('days_to_due')
        )
        const ids = due.map((d) => d.patient_id)
        const pm = ids.length
          ? await fetchAll(() => supabase.from('patient_medicines').select('patient_id,monthly_qty,items(item_name)').in('patient_id', ids))
          : []
        const byPatient = {}
        for (const m of pm) (byPatient[m.patient_id] ||= []).push(`${m.items?.item_name} × ${m.monthly_qty}`)
        const alerts = must(await supabase.from('alerts').select('ref_id').eq('alert_type', 'refill'))
        setMeds(byPatient)
        setSent(new Set(alerts.map((a) => a.ref_id)))
        setRows(due)
      } catch (e) {
        setError(e.message)
      }
    })()
  }, [])

  function message(p) {
    const list = (meds[p.patient_id] || []).map((m) => m.replace(/ \(Brand [A-Z]\)/, '')).join(', ')
    return `Namaste, this is Shree Krishna Medical, Vile Parle. Your monthly medicines (${list}) are due on ${fmtDate(p.next_due)}. Reply YES and we will keep them ready.`
  }

  async function remind(p) {
    window.open(waLink(p.phone, message(p)), '_blank', 'noopener')
    const { error } = await supabase
      .from('alerts')
      .insert({ alert_type: 'refill', ref_id: p.patient_id, message: `Due ${fmtDate(p.next_due)}`, action_taken: 'Reminder sent' })
    if (error) setError(error.message)
    else setSent(new Set([...sent, p.patient_id]))
  }

  if (error) return <div className="card warn">Could not load refills: {error}</div>
  if (!rows) return <p className="muted">Loading…</p>

  return (
    <>
      <h1>Refills due</h1>
      <p className="muted">
        {rows.filter((r) => r.refill_action === 'Remind').length} to remind · {rows.filter((r) => r.refill_action === 'Overdue').length} overdue (call them)
      </p>
      <div className="list">
        {rows.map((p) => (
          <div key={p.patient_id} className={`row edge-${p.refill_action === 'Overdue' ? 'red' : 'teal'}`}>
            <div className="grow">
              <div className="name">{p.patient_name}</div>
              <div className="muted small">{(meds[p.patient_id] || []).join(' · ')}</div>
              <div className="small">
                Due {fmtDate(p.next_due)} {p.days_to_due < 0 ? `(${-p.days_to_due} days overdue)` : `(in ${p.days_to_due} days)`}
              </div>
            </div>
            <div className="right">
              {sent.has(p.patient_id) ? (
                <span className="done">Reminded ✓</span>
              ) : (
                <button className="small-btn wa" onClick={() => remind(p)}>
                  Send reminder
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
