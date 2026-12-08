import { useEffect, useState } from 'react'
import { supabase, fetchAll, must } from '../lib.js'

export default function StockCheck({ settings }) {
  const today = settings.today
  const [list, setList] = useState(null)
  const [counts, setCounts] = useState({})
  const [saved, setSaved] = useState({})
  const [accuracy, setAccuracy] = useState(null)
  const [error, setError] = useState('')

  async function load() {
    try {
      const history = must(await supabase.from('stock_counts').select('item_id,count_date,system_qty,counted_qty'))
      const counted = new Set(history.map((h) => h.item_id))
      const todays = history.filter((h) => h.count_date === today)
      const stock = await fetchAll(() =>
        supabase.from('v_item_stock').select('item_id,item_name,abc_class,current_stock').order('abc_class').order('item_id')
      )
      // Today's list: items already counted today, then A-class items first that have never been counted, up to 10.
      const todayIds = new Set(todays.map((t) => t.item_id))
      const pick = [...stock.filter((s) => todayIds.has(s.item_id)), ...stock.filter((s) => !counted.has(s.item_id))].slice(0, 10)
      setSaved(Object.fromEntries(todays.map((t) => [t.item_id, t.counted_qty])))
      setList(pick)
      setAccuracy(history.length ? { n: history.length, match: history.filter((h) => h.system_qty === h.counted_qty).length } : null)
    } catch (e) {
      setError(e.message)
    }
  }
  useEffect(() => {
    load()
  }, [])

  async function save(item) {
    const v = counts[item.item_id]
    if (v === undefined || v === '') return
    const { error } = await supabase
      .from('stock_counts')
      .insert({ count_date: today, item_id: item.item_id, system_qty: item.current_stock, counted_qty: Number(v) })
    if (error) setError(error.message)
    else load()
  }

  if (error) return <div className="card warn">Could not load the count list: {error}</div>
  if (!list) return <p className="muted">Loading…</p>

  return (
    <>
      <h1>Stock check</h1>
      <p className="muted">
        Count these 10 items on the shelf and enter what you find.
        {accuracy && ` Record accuracy so far: ${Math.round((accuracy.match / accuracy.n) * 100)}% of ${accuracy.n} counts match.`}
      </p>
      <div className="list">
        {list.map((s) => {
          const done = saved[s.item_id] !== undefined
          return (
            <div key={s.item_id} className="row">
              <div className="grow">
                <div className="name">{s.item_name}</div>
                <div className="muted small">
                  Class {s.abc_class} · system shows {s.current_stock}
                </div>
              </div>
              <div className="right">
                {done ? (
                  <span className={saved[s.item_id] === s.current_stock ? 'done' : 'badge amber'}>
                    Counted {saved[s.item_id]}
                    {saved[s.item_id] === s.current_stock ? ' ✓' : ' (differs)'}
                  </span>
                ) : (
                  <div className="inline">
                    <input
                      className="qty"
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={counts[s.item_id] ?? ''}
                      onChange={(e) => setCounts({ ...counts, [s.item_id]: e.target.value })}
                    />
                    <button className="small-btn" onClick={() => save(s)}>
                      Save
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
