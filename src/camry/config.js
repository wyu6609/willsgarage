// Store stable identifiers, never mesh references or transient camera positions.
export const colors = [
  ['Cavalry Blue', '#51738C'], ['Wind Chill Pearl', '#F4F3EF'],
  ['Midnight Black', '#18191F'], ['Ruby Flare', '#AB1026'],
  ['Titanium', '#979BA0'], ['Forest', '#275142'],
]
export const mods = {
  bronze: { name: 'Bronze wheels', detail: '19-inch six-spoke alloys', seconds: 3.2, angle: 1.08 },
  lowered: { name: 'Coilovers', detail: '22 mm lower stance', seconds: 2.4, angle: 1.45 },
  canards: { name: 'Front canards', detail: 'Gloss black fins', seconds: 1.7, angle: 0.56 },
  spats: { name: 'Rear spats', detail: 'Diffuser extensions', seconds: 1.7, angle: 2.54 },
  visors: { name: 'Rain guards', detail: 'Smoked window visors', seconds: 1.9, angle: 1.22 },
  coldAir: { name: 'Cold air intake', detail: 'Shielded cone filter', seconds: 4.2, angle: 0.6 },
  tint: { name: 'Window tint', detail: 'Smoked glass', seconds: 1.35, angle: 1.94 },
}
export const modIds = Object.keys(mods)
export const sections = {
  all: 'Overview', body: 'Body', wheels: 'Wheels', engine: 'V6', cabin: 'Cabin',
  aero: 'Aero', lights: 'Lights', chassis: 'Chassis',
}
export const family = { glass: 'body', doors: 'body', bronze: 'wheels', brakes: 'wheels',
  canards: 'aero', spats: 'aero', visors: 'aero', intake: 'engine', coldAir: 'engine' }
export const stock = { paint: colors[0][1], ...Object.fromEntries(modIds.map(id => [id, false])) }
export const presets = [
  ['Factory', stock],
  ['Street', { ...stock, paint: colors[1][1], lowered: true, bronze: true, visors: true, tint: true }],
  ['Track', { ...stock, paint: colors[2][1], lowered: true, coldAir: true, canards: true, spats: true }],
]
export function cleanBuild(data) {
  const result = { ...stock }
  if (typeof data?.paint === 'string' && /^#[0-9a-f]{6}$/i.test(data.paint))
    result.paint = data.paint.toUpperCase()
  for (const key of modIds) result[key] = data?.[key] === true
  return result
}
export function loadCamry(saved) {
  const builds = Array.isArray(saved?.builds) ? saved.builds.filter(b =>
    typeof b?.name === 'string' && b.name.trim()).map(b =>
    ({ name: b.name.trim().slice(0, 32), build: cleanBuild(b.build) })) : []
  return { current: cleanBuild(saved?.current), instant: saved?.instant === true, builds }
}
export function carFromLocation(url, previous) {
  const car = new URLSearchParams(url.search).get('car')
  if (car === 'rav4' || car === 'camry') return car
  return previous === 'rav4' ? 'rav4' : 'camry'
}
export const modelUrl = (path, car) => path + '?car=' + (car === 'rav4' ? 'rav4' : 'camry')
