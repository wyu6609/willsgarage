import * as T from 'three'
import { addHoodTip } from './nose.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// XV70 TRD. All four closures use the same profile as the fixed panels.
// https://www.toyota.com/content/dam/toyota/brochures/pdf/2022/camry_ebrochure.pdf
const lerp = T.MathUtils.lerp
const ramp = T.MathUtils.smoothstep
const samples = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n))
const mix = (a, b, t) => a.map((p, i) => lerp(p, b[i], t))
function at(x, rows) {
  for (let i = 1; i < rows.length; i++) {
    const [x1, a] = rows[i - 1], [x2, b] = rows[i]
    if (x <= x2) return lerp(a, b, Math.max(0, (x - x1) / (x2 - x1)))
  }
  return rows.at(-1)[1]
}

function mesh(g, mat, geometry) {
  const object = new T.Mesh(geometry, mat)
  g.add(object)
  return object
}

function surface(g, mat, rows) {
  const vertices = rows.flat(2), index = [], cols = rows[0].length
  for (let j = 1; j < rows.length; j++) for (let i = 1; i < cols; i++) {
    const a = (j - 1) * cols + i - 1
    index.push(a, a + 1, a + cols, a + cols, a + 1, a + cols + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return mesh(g, mat, geo)
}

// Keep every crease sample on its design station. Sampling by arc length
// rounds over door corners and can make the pinstripe sink into the panel.
function line(g, mat, pts, radius = .003, sides = radius < .006 ? 4 : 6) {
  const path = []
  for (const p of pts) {
    const v = new T.Vector3(...p)
    if (!path.length || v.distanceToSquared(path.at(-1)) > 1e-10) path.push(v)
  }
  const closed = path[0].distanceToSquared(path.at(-1)) < 1e-9
  const normal = new T.Vector3()
  const binormal = new T.Vector3()
  const rings = path.map((p, i) => {
    const next = path[i + 1] ?? (closed ? path[1] : p)
    const prev = path[i - 1] ?? (closed ? path.at(-2) : p)
    const tangent = next.clone().sub(prev).normalize()
    if (!i) normal.set(Math.abs(tangent.y) > .9 ? 1 : 0, 1, 0)
    binormal.crossVectors(tangent, normal).normalize()
    normal.crossVectors(binormal, tangent).normalize()
    return samples(sides, u => p.clone()
      .addScaledVector(normal, radius * Math.cos(u * 2 * Math.PI))
      .addScaledVector(binormal, radius * Math.sin(u * 2 * Math.PI)).toArray())
  })
  if (closed) rings[rings.length - 1] = rings[0]
  surface(g, mat, rings)
}
function box(g, mat, pos, size, radius = .004, pitch = 0, yaw = 0) {
  const geo = new RoundedBoxGeometry(...size, 1, radius)
  mesh(g, mat, geo.rotateZ(pitch).rotateY(yaw).translate(...pos))
}

const axle = 1.4125, r = .371
const half = y => y < .335 ? .371 + .019 * ((.335 - y) / .17) ** 2 :
  Math.sqrt(Math.max(0, r ** 2 - (y - .335) ** 2))
const belt = x => at(x, [[-1.94, .815], [-1.46, .876], [-.87, .92], [-.55, .905],
  [.17, .909], [1.05, .944], [1.6, .975], [1.94, .945]])
const upper = x => at(x, [[-1.94, .895], [-1.51, .856], [-.87, .81], [0, .805], [1.1, .82], [1.6, .816], [1.94, .8]])
const joinWidth = y => at(y, [[.165,.88],[.27,.903],[.55,.917],[.72,.912],[.815,.895],[.945,.8]])
function width(x, y) {
  const end = ramp(Math.abs(x), 1.62, 1.94)
  const flank = joinWidth(y) + (upper(x) - joinWidth(belt(x))) * ramp(y, .742, belt(x))
  const arch = Math.exp(-(((Math.abs(x) - axle) / .495) ** 4))
  const shoulder = .834 + .024 * x
  const crown = at(y, [[.165,.854],[.21,.865],[.26,.869],[.37,.878],[.5,.887],[.65,.896],[.75,.899],[.825,.878],[.96,.839]])
  const scallop = y - .49 - .138 * x
  const fold = -.013*ramp(scallop,-.34,-.127) + .017*ramp(scallop,-.127,.039) - .004*ramp(scallop,.039,.225)
  const reel = at(y - shoulder, [[-.095,0],[-.038,-.008],[-.028,-.008],[-.018,.001],[0,.009],[.012,.009],[.049,0]])
  const z = crown + arch * at(y, [[.165,.049],[.36,.041],[.55,.035],[.73,.021],[.86,0]]) +
    fold * (1 - ramp(Math.abs(x), .87, 1.28)) + reel
  const top = lerp(z, upper(x), ramp(y, Math.min(shoulder-.022, belt(x)-.057), belt(x)) ** 1.18)
  return lerp(top, flank, end)
}
const heights = [.165,.193,.228,.244,.255,.27,.305,.335, ...samples(23, u => .335 + r * Math.sin(u * Math.PI/2)).slice(1)]
const frontGap = y => at(y, [[.165,-.88],[.245,-.895],[.34,-.936],[.477,-.955],[.64,-.958],[.783,-.948],[.92,-.87]])
const centerGap = y => at(y, [[.165,.23],[.34,.222],[.55,.198],[.72,.209],[.91,.228]])
const backGap = y => at(y, [[.165,.89],[.245,.902],[.26,.945],[.29,.963],[.42,1.008],[.5,1.054],
  [.59,1.138],[.66,1.204],[.745,1.263],[.795,1.282],[.852,1.286],[.91,1.274],[.955,1.245]])
const edge = (x,y,s) => [x,y,width(x,y)*s]
const bounds = x => [x,belt(x),upper(x)]
const shoulderRows = [.706,.72,.741,.759,.779,.796,.81,.827,.844,.859,.882,.893,.906,.92,.94,.953,.967,.975]

// Return the stamped perimeter so the open door retains a hem and the
// aperture stays closed along its cut line at every steering angle.
function skin(g, m, s, first, last, levels, n, hem = false) {
  const rows = levels.map(level => samples(n,u => {
    let y = level
    // Intersect sloped shoulder and door cut curves on the shared skin.
    if (level > .706) for (let i = 0; i < 4; i++) {
      const x = lerp(first(y),last(y),u)
      const crease = Math.min(.834+.024*x,belt(x)-.056)
      y = level < .844 ? lerp(.706, crease, (level-.706)/.138)
        : lerp(crease, belt(x), (level-.844)/.131)
    }
    const x = lerp(first(y),last(y),u)
    return edge(x, y, s)
  }))
  const skinMesh = surface(g, m.paint, rows)
  const normal = skinMesh.geometry.attributes.normal
  const d = .008
  rows.flat().forEach(([x,y],i)=>{
    const dx = (width(x+d,y)-width(x-d,y))/(2*d)
    const dy = (width(x,y+d)-width(x,y-d))/(2*d)
    const length = Math.hypot(dx,dy,1)
    normal.setXYZ(i,-s*dx/length,-s*dy/length,1/length)
  })
  if (hem) {
    const boundary = [...rows[0], ...rows.slice(1).map(row=>row.at(-1)), ...rows.at(-1).slice(0,-1).reverse(),
      ...rows.slice(0,-1).reverse().map(row=>row[0])]
    const inset = boundary.map(([x,y,z])=>[x,y,z-s*.05])
    surface(g, m.paint, [boundary,inset])
    line(g, m.rubber, boundary,.0021)
    line(g, m.rubber, inset,.005)
    const inner = rows.filter((_,j)=>j%3===0 || j===rows.length-1)
      .map(row=>row.filter((_,i)=>i%3===0 || i===n).map(([x,y,z])=>[x,y,z-s*.051]))
    surface(g,m.interior,inner)
  }
}

function archLip(g,m,s,center) {
  const stations = [...heights.slice(0,-1).map(y=>[-1,y]), ...heights.slice().reverse().map(y=>[1,y])]
  const rim = (dr, dz) => stations.map(([dir,y])=>{
    const v = Math.max(0,(y-.335)/r)
    const x = center + dir * half(y) * (1+dr/r)
    return [x,y+dr*v,s*(width(x,y+dr*v)+dz)]
  })
  surface(g, m.paint, [rim(.038,.001),rim(.032,.003),rim(.01,.006),rim(.001,.005),rim(0,-.002),rim(0,-.031)])
  line(g, m.black, rim(0,-.024), .004)
}
function sides(g,m,s) {
  const lips = [-axle,axle]
  for (const x of lips) archLip(g,m,s,x)
  const beyond = (sign, side) => y => sign*axle + side*half(y)
  skin(g,m,s,()=>-1.94,beyond(-1,-1),heights,8)
  skin(g,m,s,beyond(-1,1),frontGap,heights,8)
  skin(g,m,s,backGap,beyond(1,-1),heights,9)
  skin(g,m,s,beyond(1,1),()=>1.94,heights,9)
  skin(g,m,s,()=>-1.94,frontGap,shoulderRows,24)
  skin(g,m,s,backGap,()=>1.94,shoulderRows,23)
  skin(g,m,s,frontGap,backGap,heights.filter(y=>y<=.244),30)
}

// Upper sections. Parametric windshield and backlight share their edges
// with the cowl, black roof, deck lid and both pillars.
const cowl = u => [-1.05+.18*u*u, .96-.04*u*u, .76*u]
const frontRoof = u => [-.345+.064*u*u, 1.378-.045*u*u, .615*u]
const rearRoof = u => [.77+.048*u*u, 1.315-.045*u*u, .615*u]
const back = u => [1.6,1-.025*u*u,.603*u]
const arch = t => 4*t*(1-t)
function crown(u,t) {
  const p = mix(frontRoof(u), rearRoof(u), t)
  p[1] += (.062+.022*(.5-t)) * arch(t)
  p[2] += .011 * u * arch(t)
  return p
}
function windshield(u,t) {
  const p = mix(cowl(u),frontRoof(u),t)
  p[1] += .017*arch(t)
  p[2] += .014*arch(t)*u
  return p
}
function rearWindow(u,t) {
  const p = mix(rearRoof(u),back(u),t)
  p[1] += .015 * arch(t)
  p[2] += .036*u*arch(t)
  return p
}
function upperBody(k) {
  const {group,m} = k
  const roof = group('Midnight Black roof', 'body',[0,1.32,0])
  const front = group('Laminated windshield','glass',[-.73,1.04,0])
  const rear = group('Heated rear glass','glass',[.69,1.11,0])
  for(const [g,mat,fn] of [[roof,m.gloss,crown],[front,m.glass,windshield],[rear,m.glass,rearWindow]]) {
    surface(g,mat,samples(12,t=>samples(24,u=>fn(2*u-1,t))))
    for(const sign of [-1,1]) {
      line(g,m.black,samples(14,t=>fn(sign,t)),.008)
      line(g,m.black,samples(20,u=>fn(2*u-1,(sign+1)/2)),.005)
    }
  }
  for(let j=0; j<10; j++) {
    const points = samples(10,u=>rearWindow(1.94*u-.97, .11+j*.087))
    for (const p of points) p[1]-=.001
    line(rear,m.trim,points,.0008,3)
  }
  // Glazed satellite antenna fairing.
  box(roof,m.gloss,[.635,1.364,0],[.163,.023,.083],.011,-.19)
  surface(roof,m.gloss,samples(12,t=>samples(18,v=>{
    const q = 2*Math.PI * v
    return [.635+.045*t+.08*(1-t*.94)*Math.cos(q),1.361-.014*Math.cos(q)*(1-t)+.048*t,.04*(1-t*.95)*Math.sin(q)]
  })))
  const shelf = group('Rear parcel shelf','cabin',[.51,.54,0])
  box(shelf,m.interior,[1.339,.938,0],[.507,.054,1.369],.021)
  box(shelf,m.black,[1.305,.608,0],[.065,.66,1.31],.01,-.12)
  box(shelf,m.black,[1.488,.977,0],[.092,.043,.33],.01)
  box(shelf,m.tail,[1.534,.976,0],[.008,.019,.277])
  for(const s of [-1,1]) {
    const speaker = new T.CylinderGeometry(.081,.081,.01,22).scale(1,1,.79)
    mesh(shelf,m.black,speaker.translate(1.324,.966,s*.445))
  }
}

const hoodPivot = {id:'hood',point:[-.953,.943,0],axis:'z',angle:-.996}

function hood(k) {
  const {group,m} = k
  const bonnet = group('Hood and acoustic liner','body',[-.75,.98,0],hoodPivot)
  const panel = group('Wiper cowl and blade arms','body',[-.34,.61,0])
  const span = t => lerp(.687,.731,t)
  const hoodAt = (u,t) => {
    const z = span(t)*u, h = .845 - .03*u*u*(.687/.80)**2
    const tip = cowl(u*.731/.76)
    const rise = .014 * Math.exp(-(((Math.abs(u)-.672+.145*t)/.054)**2)) +
      .01 * Math.exp(-(((Math.abs(u)-.98)/.046)**2))
    return [lerp(-1.94,tip[0]-.066,t),lerp(h,tip[1]-.009,t)+(.012+rise)*arch(t),z]
  }
  const top = samples(14,t=>samples(54,u=>hoodAt(2*u-1,t)))
  surface(bonnet,m.paint,top)
  const liner = samples(8,t=>samples(20,u=>{
    const [x,y,z] = hoodAt((2*u-1)*.945,.045+t*.91)
    return [x,y-.014,z]
  }))
  surface(bonnet,m.black,liner)
  const seal = row => {
    surface(bonnet,m.paint,[row,row.map(([x,y,z])=>[x,y-.011,z])])
    line(bonnet,m.black,row.map(([x,y,z])=>[x,y-.004,z]),.0045)
  }
  addHoodTip(bonnet, m)
  seal(top.at(-1))
  const atCowl = u => cowl(u*.731/.76)
  surface(panel,m.black,samples(4,t=>samples(26,v=>{
    const u=2*v-1
    return mix(hoodAt(u,1),atCowl(u),t)
  })))
  for(const s of [-1,1]) {
    const fender = group((s>0?'Left':'Right')+' front fender crown','body',[-.26,.27,s*.603])
    const sideEdge = t => bounds(-1.94+t*1.07).map((a,i)=>i===2?a*s:a)
    const inner = t => t<=.92?hoodAt(s,t/.92):mix(hoodAt(s,1),cowl(s), (t-.92)/.08)
    seal(top.map(row=>s===1?row.at(-1):row[0]))
    surface(fender,m.paint,samples(25,t=>samples(10,u=>{
      const p=mix(inner(t),sideEdge(t),u)
      const dy = .845-.03*Math.min(1,Math.abs(p[2])/.8)**2
      p[1]+= (.021*arch(t)+.002*t)*arch(u) + (1-t)**4 * (dy-lerp(.845-.03*(.687/.8)**2,.815,u))
      return p
    })))
    const wipers = group((s>0?'Driver':'Passenger')+' wiper blade','body',[-.29,.75,s*.129])
    const start = s>0?-.11:-.91
    const blade = samples(14,t=>{
      const p = windshield(start+.859*t,.04+.032*t)
      p[1]+=.007
      return p
    })
    line(wipers,m.black,blade,.009)
    line(wipers,m.trim,[windshield(start+.794,.022),blade[8],blade[6]],.008)
  }
}

const glassTop = x => at(x,[[-.87,.92],[-.772,.979],[-.632,1.052],[-.464,1.14],[-.31,1.217],
  [-.216,1.256],[-.12,1.286],[.025,1.313],[.203,1.329],[.347,1.33],[.527,1.323],[.671,1.311],
  [.828,1.29],[.916,1.266],[1.034,1.204],[1.15,1.126],[1.22,1.065],[1.245,1.026]])
function windowPoint(s,x,t,d=0) {
  const a = belt(x), b = Math.max(a,glassTop(x))
  const y=lerp(a,b,t)
  // Follow a continuous longitudinal curve so the side reflection passes
  // straight through the quarter light, the door glass and the mirror base.
  return [x,y,s*(upper(x)-.288*(y-a)-.241*(y-a)**2+d)]
}
function pillars(k,s,side) {
  const {group,m}=k
  const a = group(side+' A-pillar and roof rail','body',[-.031,.817,s*.418])
  const rail = x => windowPoint(s,x,1)
  const top = t => t<.36?windshield(s,t/.36):crown(s,(t-.36)/.64)
  surface(a,m.gloss,samples(50,t=>samples(6,u=>{
    const outer=rail(lerp(-.87,.856,t))
    const p=mix(top(t),outer,u)
    p[1]+=.012*arch(u)*ramp(t,0,.165)
    return p
  })))
  line(a,m.trim,samples(36,t=>rail(lerp(-.87,.856,t))),.011)
  const b=group(side+' centre pillar','body',[0,.17,s*.976])
  const spine = (x,y,z,d) => [x,y,s*(z+d)]
  surface(b,m.black,[[.205,.253,.762],[.194,.72,.769],[.218,.911,.756],[.245,1.318,.628]]
    .map(([x,y,z])=>[[x-.038,y,z],[x+.038,y,z],[x+.038,y,z-.036],[x-.038,y,z-.036],[x-.038,y,z]]
      .map(([u,v,w])=>spine(u,v,w,0))))
  const c=group(side+' C-pillar and deck return','body',[.47,.331,s*.673])
  // The black cap continues aft of the backlight's leading edge. Its
  // trailing edge forms a distinct angled Camry two-tone sail.
  const qs = t => t<=.5?rail(lerp(.856,1.245,t*2)):
    t<.65?windowPoint(s,1.245,(.65-t)/.15):edge(lerp(1.245,1.6,(t-.65)/.35),belt(lerp(1.245,1.6,(t-.65)/.35)),s)
  function surfacePoint(t,u) {
    const p=mix(rearWindow(s,t),qs(t),u)
    p[1]+=.012*arch(u)*(1-t)
    p[2]+=s*.008*arch(u)*(1-t)
    return p
  }
  for(const [start,end,mat] of [[0,.235,m.gloss],[.235,1,m.paint]]) {
    surface(c,mat,samples(30,t=>samples(8,u=>surfacePoint(lerp(start,end,t),u))))
  }
  const rim = t => lerp(.975,.976-.031*(.603/.8)**2,t)
  surface(c,m.paint,samples(12,t=>samples(10,u=>{
    const x=1.6+.34*t, z=lerp(.603,upper(x),u)
    const y=lerp(rim(t),belt(x),u)-.004*t*arch(u)
    return [x,y,s*z]
  })))
}

function glassPanel(g, m, s, left, right, front, fixed = false) {
  const border = (isLeft, t) => {
    if (fixed && !isLeft) return 1.245 - .05*(1-t)**2
    if (front && isLeft) return -.87 + .018*t
    return lerp(isLeft ? left : right, isLeft ? left+(fixed? .027 : .058) : right+(front?.058:.027),t)
  }
  const panel = (u,t) => windowPoint(s,lerp(border(true,t),border(false,t),u),t)
  surface(g,m.glass,samples(8,t=>samples(25,u=>panel(u,t))))
  for(const n of [0,1]) {
    line(g,m.gloss,samples(20,u=>panel(u,n)),n?.013:.009)
    line(g,m.black,samples(12,t=>panel(n,t)),.01)
  }
  // Deep gloss window channels frame the sliding glass.
  const trim = (isLeft,amount) => surface(g,m.gloss,samples(9,t=>samples(3,u=>{
    const p=panel(isLeft?0:1,t)
    const x=p[0]+(isLeft?1:-1)*u*amount
    return windowPoint(s,x,t,.004)
  })))
  if (front) trim(false,.059)
  else if (!fixed) {
    trim(true,.047)
    trim(false,.014)
  }
  if (fixed) {
    const apex=t=>windowPoint(s,1.245,t)
    surface(g,m.black,samples(9,t=>[panel(1,t),apex(t)]))
    line(g,m.gloss,samples(6,t=>apex(t)),.008)
  }
}

function visor(k,s,side,front,pivot) {
  // Wellvisors black-trim 3-847TY055 style deflector. The lower edge
  // curls out over the glass while the upper strip follows the frame.
  const g=k.group(side+(front?' front':' rear')+' smoke visor','visors',
    [front?-.48:.45,.49,s*1.61],pivot)
  const from=front?-.749:.294, end=front?.278:1.015
  const web=(t,v)=>{
    const x=lerp(from,end,t)
    const depth = .018+.045*ramp(t,0,.12)*(1-ramp(t,.93,1))
    const ratio=1-depth*v/Math.max(.1,glassTop(x)-belt(x))
    return windowPoint(s,x,ratio,.014+.029*Math.sin(v*1.88))
  }
  surface(g,k.m.gloss,samples(26,t=>samples(5,v=>web(t,v))))
  line(g,k.m.trim,samples(26,t=>web(t,.083)),.004)
  line(g,k.m.black,samples(26,t=>web(t,1)),.002)
}
function grip(g,m,s,x,y) {
  const z=width(x,y)
  function oval(mat,a,b,c,p,q,w) {
    const geo = new T.SphereGeometry(1,14,8).scale(p,q,w)
    mesh(g,mat,geo.rotateZ(.026).translate(x+a,y+b,s*(z+c)))
  }
  oval(m.trim,0,0,.002,.076,.035,.006)
  oval(m.paint,0,0,.003,.069,.03,.007)
  oval(m.paint,-.093,0,.012,.034,.017,.024)
  oval(m.paint,.087,.004,.012,.039,.019,.026)
  oval(m.paint,-.006,0,.032,.12,.018,.016)
  oval(m.gloss,.108,.003,.039,.006,.006,.003)
  box(g,m.trim,[x-.062,y,s*(z+.047)],[.022,.003,.002],.001)
}
function liner(g,m,s,front) {
  const x = front?-.354:.598, width=front?.922:.682
  box(g,m.interior,[x,.586,s*.788],[width,.496,.057],.033)
  box(g,m.black,[x,.817,s*.783],[width,.083,.073],.018)
  box(g,m.black,[x,.564,s*.749],[width*.728,.086,.109],.026,.042)
  box(g,m.trim,[x-.083,.604,s*.738],[.134,.024,.043],.007)
  for (let i=0;i<(front && s>0?4:1);i++) {
    box(g,m.black,[x-.13+.027*i,.616,s*.738],[.02,.009,.031],.002)
  }
  box(g,m.gloss,[x-.135,.758,s*.755],[.17,.061,.021],.017,.05)
  box(g,m.metal,[x-.142,.766,s*.74],[.117,.021,.012],.007,.05)
  line(g,m.red,[[x-width*.43,.666,s*.758],[x-.166,.679,s*.758],[x+.194,.691,s*.758],[x+width*.46,.738,s*.758]],.0016)
  const speaker = new T.CylinderGeometry(.076,.076,.018,26).rotateX(Math.PI/2)
  mesh(g,m.black,speaker.translate(x-width*.329,.423,s*.753))
  box(g,m.black,[x+.059,.424,s*.762],[width*.45,.103,.042],.018)
}

function mirror(g,m,s) {
  // Door-mounted pedestal and a subtly convex glass, inset within
  // a swept shell. Glazing edge is a rounded trapezoid, not an ellipse.
  line(g,m.black,[[-.637,.878,s*.861],[-.636,.864,s*.914],[-.636,.923,s*.954]],.034,10)
  box(g,m.black,[-.63,.867,s*.859],[.108,.065,.047],.019)
  const ring=(t,d,scale=1) => {
    const v=Math.PI*2*t, profile=a=>Math.sign(a)*Math.abs(a)**.68
    const z=profile(Math.cos(v))*scale, y=profile(Math.sin(v))*scale
    return [-.59-.031*z-d,.953+.061*y+.008*z+.011*y*z,s*(.983+.109*z-.008*y)]
  }
  const shell = [[.132,0],[.127,.41],[.112,.72],[.088,.891],[.051,1],[.015,1.01],[0,.991],[-.006,.903]]
  surface(g,m.gloss,shell.map(([d,r])=>samples(36,t=>ring(t,d,r))))
  surface(g,m.black,[[-.006,.903],[.005,.89]].map(([d,r])=>samples(36,t=>ring(t,d,r))))
  surface(g,m.mirror,[[.005,.89],[.002,.56],[.001,0]].map(([d,r])=>samples(36,t=>ring(t,d,r))))
  // Trace the turn lens along the same stations as the cap, wrapping
  // around its outboard corner at the parting line.
  const turn = shell.slice(0,6).map(([d,r]) => ring(.996,d+.002,r*1.018))
  const start = ring(.5,.125,.45)
  const lens = [start, ...turn]
  const border = sign => lens.map(([x,y,z], i) => [x, y+sign*[.001,.003,.004,.005,.006,.006,.004][i],z])
  surface(g,m.metal,[border(-1),border(1)])
  line(g,m.black,border(-1),.002)
  line(g,m.black,border(1),.002)
}

function door(k,s,side,front) {
  const {group,m}=k
  const id=(front?'front':'rear')+side
  const pivot={id,point:[front?-.88:.24,.67,s*.866],axis:'y',angle:-s*(front?1.155:1.092)}
  const g=group(side+(front?' front':' rear')+' door','doors',
    [front?-.297:.205,.141,s*(front?1.39:1.28)],pivot)
  const gap=.002
  const from=front?frontGap:centerGap, to=front?centerGap:backGap
  const rows=[...heights.filter(y=>y>=.244),...shoulderRows.slice(1)]
  skin(g,m,s,y=>from(y)+gap,y=>to(y)-gap,rows,front?24:21,true)
  grip(g,m,s,front?.055:1.041,front?.834:.861)
  liner(g,m,s,front)
  const left=front?-.87:.232, right=front?.222:.988
  glassPanel(g,m,s,left,right,front)
  if(front) mirror(g,m,s)
  visor(k,s,side,front,pivot)
}

function skirt(k,s,side) {
  const {group,m}=k
  const g=group(side+' TRD side skirt','aero',[0,-.35,s*.58])
  const stations=[[-1.018,.23],[-.89,.218],[-.82,.216],[-.748,.195],[-.68,.174],[-.61,.171],
    [0,.17],[.823,.17],[.878,.184],[.905,.214],[.936,.226],[1.016,.226]]
  const row=([x,y],dz,h) => [x,h??y,s*(dz+.009*x*x)]
  const curve=(dz,h) => stations.map(st=>row(st,dz,h))
  const top=stations.map(([x,h])=>row([x,h],.903))
  surface(g,m.paint,[curve(.847,.253),curve(.882,.227),curve(.88,.173),curve(.857,.163)])
  surface(g,m.gloss,[curve(.857,.158),curve(.875,.156),curve(.902,.156),curve(.921,.163),curve(.92,.171),top,curve(.873)])
  surface(g,m.red,[curve(.917,.152),curve(.923,.155),curve(.923,.161),curve(.92,.163)])
  line(g,m.black,top,.0035)
}
function filler(g,m,s) {
  const seam=[]
  for(let i=0;i<=48;i++) {
    const angle=i*Math.PI/24
    const p = n=>Math.sign(n)*Math.abs(n)**.55
    const x=1.566+.111*p(Math.cos(angle)), y=.867+.075*p(Math.sin(angle))
    seam.push([x, y, s * (width(x,y) + .0013)])
  }
  line(g,m.trim,seam,.002)
}
export function addShell(k) {
  hood(k)
  upperBody(k)
  for (const s of [-1,1]) {
    const side=s>0?'Left':'Right'
    const g=k.group(side+' quarter panel and front wing','body',[.04,.03,s*.87])
    sides(g,k.m,s)
    if(s>0) filler(g,k.m,s)
    pillars(k,s,side)
    const fixed=k.group(side+' rear quarter glass','glass',[.438,.615,s*.879])
    glassPanel(fixed,k.m,s,.999,1.245,false,true)
    door(k,s,side,true)
    door(k,s,side,false)
    skirt(k,s,side)
  }
}
