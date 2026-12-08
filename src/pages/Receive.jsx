import { useEffect, useMemo, useState } from 'react'
import { supabase, fetchAll, must, fmtDate, addMonths } from '../lib.js'

export default function Receive({ settings }) {
  const today = settings.today
  const [items, setItems] = useState([])
  const [recent, setRecent] = useState([])
  const [search, setSearch] = useState('')
  const [form, setForm] = useState({ item_id: '', batch_no: '', expiry_date: '', qty: '', received_date: today })
  const [confirmShort, setConfirmShort] = useState(false)
  const [msg, setMsg] = useState(null)

  const loadRecent = () =>
    supabase
      .from('batches')
      .select('batch_no,item_id,expiry_date,qty,received_date,items(item_name)')
      .not('received_date', 'is', null)
      .order('received_date', { ascending: false })
      .limit(10)
      .then((r) => setRecent(must(r)))
      .catch((e) => setMsg({ tone: 'warn', text: e.message }))

  useEffect(() => {
    fetchAll(() => supabase.from('items').select('item_id,item_name').order('item_name'))
      .then(setItems)
      .catch((e) => setMsg({ tone: 'warn', text: e.message }))
    loadRecent()
  }, [])

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q ? items.filter((i) => i.item_name.toLowerCase().includes(q)).slice(0, 8) : []
  }, [items, search])

  const months = Number(settings.short_dated_months || 6)
  const shortDated = form.expiry_date && form.expiry_date < addMonths(today, months)
  const chosen = items.find((i) => i.item_id === form.item_id)
  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value })
    if (k === 'expiry_date') setConfirmShort(false)
  }

  async function save(e) {
    e.preventDefault()
    setMsg(null)
    if (!form.item_id || !form.batch_no || !form.expiry_date || !(Number(form.qty) > 0)) {
      setMsg({ tone: 'warn', text: 'Fill in item, batch, expiry and a quantity above zero.' })
      return
    }
    if (shortDated && !confirmShort) {
      setConfirmShort(true)
      return
    }
    const { error } = await supabase.from('batches').insert({
      batch_no: form.batch_no.trim(),
      item_id: form.item_id,
      expiry_date: form.expiry_date,
      qty: Number(form.qty),
      received_date: form.received_date,
    })
    if (error) {
      setMsg({ tone: 'warn', text: error.code === '23505' ? 'That batch number is already recorded.' : error.message })
      return
    }
    setMsg({ tone: 'ok', text: `Saved ${form.qty} × ${chosen?.item_name}, batch ${form.batch_no}.` })
    setForm({ item_id: '', batch_no: '', expiry_date: '', qty: '', received_date: today })
    setSearch('')
    setConfirmShort(false)
    loadRecent()
  }

  return (
    <>
      <h1>Receive stock</h1>
      <form className="card form" onSubmit={save}>
        <label>
          Medicine
          {chosen ? (
            <div className="chosen">
              {chosen.item_name}
              <button type="button" className="link" onClick={() => setForm({ ...form, item_id: '' })}>
                change
              </button>
            </div>
          ) : (
            <>
              <input type="search" placeholder="Type to search" value={search} onChange={(e) => setSearch(e.target.value)} />
              {matches.length > 0 && (
                <div className="picker">
                  {matches.map((m) => (
                    <button type="button" key={m.item_id} onClick={() => setForm({ ...form, item_id: m.item_id })}>
                      {m.item_name}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </label>
        <label>
          Batch number
          <input value={form.batch_no} onChange={set('batch_no')} placeholder="As printed on the pack" />
        </label>
        <div className="two">
          <label>
            Expiry date
            <input type="date" value={form.expiry_date} onChange={set('expiry_date')} />
          </label>
          <label>
            Quantity (packs)
            <input type="number" min="1" inputMode="numeric" value={form.qty} onChange={set('qty')} />
          </label>
        </div>
        <label>
          Received on
          <input type="date" value={form.received_date} onChange={set('received_date')} />
        </label>
        {shortDated && (
          <div className="callout amber">
            Short-dated batch: expires within {months} months. Ask the owner before accepting.
            {confirmShort && ' Tap Save again to record it anyway.'}
          </div>
        )}
        {msg && <div className={`callout ${msg.tone === 'ok' ? 'green' : 'amber'}`}>{msg.text}</div>}
        <button className="primary" type="submit">
          {shortDated && confirmShort ? 'Save anyway' : 'Save receipt'}
        </button>
      </form>

      <div className="card">
        <h2>Last 10 receipts</h2>
        <table>
          <tbody>
            {recent.map((r) => (
              <tr key={r.batch_no}>
                <td>
                  {r.items?.item_name}
                  <div className="muted small">
                    Batch {r.batch_no} · expires {fmtDate(r.expiry_date)}
                  </div>
                </td>
                <td className="num">{r.qty}</td>
                <td className="muted small">{fmtDate(r.received_date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
