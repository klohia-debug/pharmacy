import { useEffect, useMemo, useState } from 'react'
import { supabase, fetchAll, rupees } from '../lib.js'

export default function Stock() {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [onlyBelow, setOnlyBelow] = useState(false)

  useEffect(() => {
    fetchAll(() =>
      supabase
        .from('v_item_stock')
        .select('item_id,item_name,category,abc_class,distributor_name,mrp,current_stock,reorder_level,order_up_to,below_reorder')
        .order('item_name')
    )
      .then(setRows)
      .catch((e) => setError(e.message))
  }, [])

  const shown = useMemo(() => {
    if (!rows) return []
    const q = search.trim().toLowerCase()
    return rows.filter(
      (r) => (!onlyBelow || r.below_reorder) && (!q || r.item_name.toLowerCase().includes(q) || r.category?.toLowerCase().includes(q))
    )
  }, [rows, search, onlyBelow])

  if (error) return <div className="card warn">Could not load stock: {error}</div>
  if (!rows) return <p className="muted">Loading…</p>

  return (
    <>
      <h1>Stock</h1>
      <div className="filters">
        <input type="search" placeholder="Search medicine or category" value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="check">
          <input type="checkbox" checked={onlyBelow} onChange={(e) => setOnlyBelow(e.target.checked)} />
          Below reorder only ({rows.filter((r) => r.below_reorder).length})
        </label>
      </div>
      <p className="muted">{shown.length} of {rows.length} items</p>
      <div className="list">
        {shown.map((r) => (
          <div key={r.item_id} className="row">
            <div className="grow">
              <div className="name">{r.item_name}</div>
              <div className="muted small">
                {r.category} · Class {r.abc_class} · {r.distributor_name} · MRP {rupees(r.mrp)}
              </div>
            </div>
            <div className="right">
              <div className="stockfig">
                {r.current_stock} <span className="muted small">/ reorder at {r.reorder_level}</span>
              </div>
              {r.below_reorder && <span className="badge red">Below reorder</span>}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
