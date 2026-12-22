import { INTERVAL } from '../data.js'

export const CAMRY_ODO = Object.freeze({ miles: null, date: '', annual: null })
const mileage = (n) => Number.isSafeInteger(n) && n >= 0
function validDate(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false
  const day = new Date(d + 'T00:00:00Z')
  return Number.isFinite(+day) && day.toISOString().slice(0, 10) === d
}

// The Camry starts with an empty history. Never infer work from the 3D
// build, or show the RAV4's archived invoices as Camry maintenance.
export function camryHistory(records = [], type) {
  if (!Array.isArray(records)) return []
  return records
    .filter((r) => r?.custom === true && validDate(r.date) && (!type || r.type === type))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.odo ?? -1) - (a.odo ?? -1))
}

export function camryReading(odo, entry) {
  if (!mileage(entry.odo) || !validDate(entry.date)) return odo
  if (mileage(odo.miles) && (entry.odo < odo.miles || entry.date < odo.date)) return odo
  if (entry.odo === odo.miles && entry.date === odo.date) return odo
  return { ...odo, miles: entry.odo, date: entry.date }
}

export function camryForecast(odo, records) {
  if (!mileage(odo.miles) || !validDate(odo.date)) return null
  const last = camryHistory(records, 'Maintenance').find((r) => mileage(r.odo))
  if (!last || last.odo > odo.miles || last.date > odo.date) return null
  return intervalForecast(odo, last)
}

// Both dashboards use the same planning interval. Each vehicle chooses its own
// service baseline. A projected date requires an annual mileage estimate.
export function intervalForecast(odo, last) {
  const target = last.odo + INTERVAL
  const remaining = Math.max(0, target - odo.miles)
  const used = Math.max(0, odo.miles - last.odo)
  const progress = Math.min(100, (used / INTERVAL) * 100)
  const label = (dt) =>
    dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  let estimated = 'Set annual mileage'
  if (Number.isFinite(odo.annual) && odo.annual > 0) {
    const projection = new Date(odo.date + 'T12:00:00')
    projection.setDate(projection.getDate() + Math.ceil((remaining / odo.annual) * 365))
    estimated = label(projection)
  }
  const checkpoint = new Date(last.date + 'T12:00:00')
  const day = checkpoint.getDate()
  checkpoint.setDate(1)
  checkpoint.setMonth(checkpoint.getMonth() + 6)
  checkpoint.setDate(
    Math.min(day, new Date(checkpoint.getFullYear(), checkpoint.getMonth() + 1, 0).getDate()),
  )
  return { target, remaining, progress, used, last, estimated, checkpoint: label(checkpoint) }
}
