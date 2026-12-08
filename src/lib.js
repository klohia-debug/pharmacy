import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const configured = Boolean(url && key)
export const supabase = configured ? createClient(url, key) : null

// Supabase returns at most 1,000 rows per request, so larger reads are paged.
export async function fetchAll(buildQuery, pageSize = 1000) {
  let from = 0
  const rows = []
  for (;;) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < pageSize) return rows
    from += pageSize
  }
}

export function must({ data, error }) {
  if (error) throw error
  return data
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
export const rupees = (n) => `₹${inr.format(Math.round(Number(n) || 0))}`

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
// Dates come from Postgres as 'YYYY-MM-DD'; format without time zones to avoid off-by-one days.
export function fmtDate(iso) {
  if (!iso) return '—'
  const [y, m, d] = String(iso).slice(0, 10).split('-')
  return `${d}-${MONTHS[Number(m) - 1]}-${y}`
}

export function addDays(iso, days) {
  const t = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`)
  t.setUTCDate(t.getUTCDate() + days)
  return t.toISOString().slice(0, 10)
}

export function addMonths(iso, months) {
  const t = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`)
  t.setUTCMonth(t.getUTCMonth() + months)
  return t.toISOString().slice(0, 10)
}

export function waLink(phone, text) {
  const digits = String(phone || '').replace(/\D/g, '')
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

export function loadPref(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

export function savePref(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* storage unavailable: keep the in-memory value only */
  }
}
