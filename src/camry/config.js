// Store stable identifiers, never mesh references or transient camera positions.
export const colors = [
  ['Cavalry Blue', '#51738C'], ['Wind Chill Pearl', '#F4F3EF'],
  ['Midnight Black', '#18191F'], ['Ruby Flare', '#AB1026'],
  ['Titanium', '#979BA0'], ['Forest', '#275142'],
]
export const mods = {
  burble: { name: 'Overrun burbles', detail: 'Sound effect on throttle lift', seconds: .65, angle: 2.53 },
  showFront: { name: 'Projector headlights', detail: 'Smoked lenses · amber DRLs', seconds: 3.85, angle: .51, detailView: [-2.25, .66, .06, 1.7] },
  showRear: { name: 'LED taillights', detail: 'Smoked three-bar clusters', seconds: 2.4, angle: 2.72, detailView: [2.34, .85, 0, 1.48] },
  roofLip: { name: 'Rear window spoiler', detail: 'Gloss black roof lip', seconds: 1.7, angle: 2.42, detailView: [1.2, 1.35, 0, 1.66] },
  lip: { name: 'Duckbill spoiler', detail: 'Paint-matched trunk lip', seconds: 2.1, angle: 2.34, detailView: [2.16, 1.24, 0, 1.6] },
  quad: { name: 'Quad exhaust', detail: 'Polished tips · silver diffuser', seconds: 3.6, angle: 2.76, detailView: [2.04, .66, 0, 1.4] },
  bronze: { name: 'Bronze wheels', detail: '19-inch six-spoke alloys', seconds: 5.2, angle: 1.08, detailView: [-1.41, .42, .85, 2.25] },
  lowered: { name: 'Coilovers', detail: '22 mm lower stance', seconds: 6.15, angle: 1.26, detailView: [-1.41, .44, .85, 2.14] },
  canards: { name: 'Front canards', detail: 'Gloss black fins', seconds: 1.7, angle: 0.56 },
  spats: { name: 'Rear spats', detail: 'Diffuser extensions', seconds: 1.7, angle: 2.54 },
  visors: { name: 'Rain guards', detail: 'Smoked window visors', seconds: 1.9, angle: 1.22 },
  coldAir: { name: 'Cold air intake', detail: 'Shielded cone filter', seconds: 4.2, angle: 0.6, detailView: [-1.68, .93, .22, 2.25] },
  tint: { name: 'Window tint', detail: 'Smoked glass', seconds: 1.35, angle: 1.94 },
}
export const modIds = Object.keys(mods)
export const sections = {
  all: 'Overview', chassis: 'Chassis', engine: 'V6', suspension: 'Suspension', wiring: 'Wiring', exhaust: 'Exhaust',
  bay: 'Engine bay', wheels: 'Wheels', body: 'Body', lights: 'Lights', cabin: 'Cabin', aero: 'Aero',
}
export const family = {
  showFront: 'lights', frontLamps: 'lights', showRear: 'lights', rearLamps: 'lights',
  wing: 'aero', lip: 'aero', roofLip: 'aero', pipes: 'chassis', quad: 'chassis',
  struts: 'wheels', coilovers: 'wheels',
  glass: 'body', doors: 'body', bronze: 'wheels', brakes: 'wheels',
  canards: 'aero', spats: 'aero', visors: 'aero', intake: 'engine', coldAir: 'engine' }
export const stock = { paint: colors[0][1], ...Object.fromEntries(modIds.map(id => [id, false])) }
export const showBuild = { ...stock, paint: colors[1][1], lowered: true, showFront: true, showRear: true,
  lip: true, roofLip: true, quad: true, spats: true, tint: true, burble: true }
export const presets = [
  ['Factory', stock],
  ['Show', showBuild],
  ['Street', { ...stock, paint: colors[1][1], lowered: true, bronze: true, visors: true, tint: true }],
  ['Track', { ...stock, paint: colors[2][1], lowered: true, coldAir: true, canards: true, spats: true }],
  ['Blackout', { ...showBuild, paint: colors[2][1], canards: true, visors: true, lip: false }],
  ['Silver', { ...stock, paint: colors[4][1] }],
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
