// Both GitHub Pages projects share one origin. Isolate every test build
// from the original garage, including mileage, service log and plates.
const keys = {
  camryOdo: 'willsgarage-camry-odo-v1',
  camryRecords: 'willsgarage-camry-records-v1',
  car: 'willsgarage-model-v1',
  camry: 'willsgarage-camry-v1',
  odo: 'willsgarage-pearl-odo-v1',
  custom: 'willsgarage-pearl-records-v1',
  hybrid: 'willsgarage-pearl-hybrid-power-v1',
  plate: 'willsgarage-pearl-plate-v1',
  builds: 'willsgarage-pearl-builds-v1',
}

export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(keys[key])) ?? fallback
  } catch {
    return fallback
  }
}

export function persist(key, value) {
  try {
    localStorage.setItem(keys[key], JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
