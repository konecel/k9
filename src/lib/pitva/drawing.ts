// Tvary svalů: z bodů v muscles.ts spočítá obrys, vlákna, šlachy a povázky při daných úhlech v kloubech.
import { L, P, REST, curve, d, joints, mix, tr, type Angles, type Joint, type Pt, type XY } from './rig'
import { SOURCE, type Belly, type MuscleSource, type Region } from './muscles'

export type { Angles, Pt, XY }

/** jedno místo začátku nebo úponu na kostře */
export interface Spot { pts: Pt[]; area: boolean; medial: boolean; both: boolean }
const spot = (s: string): Spot => ({ pts: L(s.replace(/^[*+]/, '').replace(/ ?Z$/, '')), area: s.endsWith('Z'), medial: s.startsWith('*'), both: s.startsWith('+') })

export interface Muscle extends Omit<MuscleSource, 'a' | 'b' | 'oc' | 'ic' | 'to' | 'ten' | 'apo' | 'af' | 'pale' | 'ax' | 'sep' | 'inner' | 'also' | 'reg' | 'att'> {
  reg: Region[]
  att?: { o: Spot[]; i: Spot[] }
  a: Pt[]
  b: Pt[]
  oc: Pt[]
  ic: Pt[]
  to: Pt[]
  ten: Pt[][]
  apo: Pt[]
  af: Pt[][]
  pale: Pt[][]
  ax: Pt[]
  sep: Pt[]
  /** délka a délka bříška v klidu */
  L0: number
  belly0: number
  /** sval z modelu: střední čára, podle které se hýbe, a síť, která podle ní ohýbá obrázek */
  axis: Pt[]
  mesh?: Mesh
  /** tvar pro pohled zevnitř, pokud se liší */
  inner?: Muscle
  /** další bříška */
  also: Muscle[]
  /** klouby, které se svalem nějak hýbou */
  deps: Joint[]
}

/** Sval mezi kostmi, které se v postoji posunuly různě: konce okrajů zůstávají na svých kostech a body mezi nimi
 *  se posouvají plynule s oběma, takže se tvar z původní kresby nezkroutí. */
function flow(m: Muscle, from: number) {
  const old = (p: Pt): XY => [p.ox!, p.oy!], shift = (p: Pt): XY => [p.x - p.ox!, p.y - p.oy!]
  const [a0, b0, a1, b1] = [m.a[from], m.b[from], m.a.at(-1)!, m.b.at(-1)!]
  const O = mix(old(a0), old(b0), .5), I = mix(old(a1), old(b1), .5), ax = I[0] - O[0], ay = I[1] - O[1]
  const dO = mix(shift(a0), shift(b0), .5), dI = mix(shift(a1), shift(b1), .5)
  const place = (p: Pt, u: number, from: XY, to: XY) => {
    const [x, y] = mix(from, to, u)
    p.x = p.ox! + x
    p.y = p.oy! + y
  }
  for (const edge of [m.a.slice(from), m.b.slice(from)]) {
    const acc = len(edge.map(old)), d0 = shift(edge[0]), d1 = shift(edge.at(-1)!)
    edge.forEach((p, i) => place(p, acc[i] / (acc.at(-1)! || 1), d0, d1))
  }
  for (const p of [...m.sep, ...m.pale.flat()]) place(p, Math.min(1, Math.max(0, ((p.ox! - O[0]) * ax + (p.oy! - O[1]) * ay) / (ax * ax + ay * ay || 1))), dO, dI)
}

const build = ({ inner, also, reg, att, ...s }: MuscleSource): Muscle => {
  // další tvary téhož svalu přebírají všechno kromě geometrie
  const shared = { ...s, model: undefined, flow: undefined, oc: undefined, ic: undefined, to: undefined, ten: undefined, apo: undefined, af: undefined, pale: undefined, ax: undefined, sep: undefined }
  const part = (belly: Belly) => build({ ...shared, reg, ...belly })
  const muscle: Muscle = {
    ...s,
    reg: reg ?? ['pk'],
    att: att && { o: att.o.map(spot), i: att.i.map(spot) },
    a: L(s.a), b: L(s.b), oc: L(s.oc), ic: L(s.ic), to: L(s.to), apo: L(s.apo), ax: L(s.ax), sep: L(s.sep),
    ten: (s.ten ?? []).map(L), af: (s.af ?? []).map(L), pale: (s.pale ?? []).map(L),
    axis: L(s.model?.axis), L0: 0, belly0: 1, deps: [],
    inner: inner && part(inner),
    also: also ? [also].flat().map(part) : [],
  }
  if (s.flow !== undefined) flow(muscle, s.flow)
  return muscle
}
export const MUSCLES: Muscle[] = SOURCE.map(build)
/** všechny tvary svalu: hlavní, pohled zevnitř a jejich další bříška */
const shapesOf = (m: Muscle) => [m, ...(m.inner ? [m.inner, ...m.inner.also] : []), ...m.also]
const SHAPES = MUSCLES.flatMap(shapesOf)
/** řídicí body: 'h-128,326@.5' = bod urazí jen polovinu cesty, kterou by urazil s kostí (zbytek drží na místě) */
const pinsOf = (m: Muscle) => (m.model?.skin?.p.split(' ') ?? []).map((s) => { const [pt, part = '1'] = s.split('@'); return { pt: P(pt), part: +part } })
const points = (m: Muscle) => [m.a, m.b, m.oc, m.ic, m.ax, m.to, m.sep, m.apo, m.axis, pinsOf(m).map((q) => q.pt), ...m.ten, ...m.af, ...m.pale].flat()

// svaly, které začínají na pánvi, hrudníku, lopatce, krku nebo hlavě, přemosťují měkké tkáně:
// ke každému bodu, jak daleko leží na cestě od začátku k úponu
const SOFT = new Set(['p', 'x', 's', 'n', 'd'])
const mid = (p: Pt, q: Pt): XY => [(p.x + q.x) / 2, (p.y + q.y) / 2]
/** body pts natáhne plynule mezi začátkem O (na úseku seg) a úponem I */
function bridge(pts: Pt[], O: XY, seg: Pt['b'], I: Pt, lin?: number) {
  const x = I.x - O[0], y = I.y - O[1]
  for (const p of pts) {
    p.t = Math.min(1, Math.max(0, (((p.x - O[0]) * x + (p.y - O[1]) * y) / (x * x + y * y || 1)) * 1.1))
    p.I = I
    p.O = seg
    p.lin = lin
  }
}
for (const m of SHAPES) {
  if (m.model) {
    const [first] = m.axis
    if (!m.seg && SOFT.has(first.b)) bridge(m.axis, [first.x, first.y], first.b, { ...m.axis.at(-1)! }, m.lin)
    continue
  }
  if (m.seg || !(SOFT.has(m.a[0].b) || m.flow !== undefined)) continue
  const O = mid(m.a[0], m.b[0]), ma = m.a.at(-1)!, mb = m.b.at(-1)!,
    I: Pt = m.ax.at(-1) ?? m.ten[0]?.at(-1) ?? { b: ma.b, x: (ma.x + mb.x) / 2, y: (ma.y + mb.y) / 2, w: ma.w }
  // povázka (apo, af) se nenatahuje od začátku, drží se kostí pod ní, jinak se při pohybu rozjede
  bridge([m.a, m.b, m.oc, m.ic, m.ax, m.to, m.sep, ...m.ten, ...m.pale].flat(), O, m.a[0].b, I, m.lin)
  // šlachy se drží svých kostí, i když se bříško natahuje rovnoměrně
  for (const p of m.ten.flat()) p.lin = undefined
}
for (const m of MUSCLES) m.deps = joints(shapesOf(m).flatMap(points))

// ---------- geometrie ----------
function len(c: XY[]): number[] {const acc=[0];for(let i=1;i<c.length;i++)acc.push(acc[i-1]+Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]));return acc}
function resample(c: XY[], n: number): XY[] {const acc=len(c),T=acc.at(-1)!,o: XY[] = [];let j=0;
  for(let i=0;i<n;i++){const s=T*i/(n-1);while(j<acc.length-2&&acc[j+1]<s)j++;const t=(s-acc[j])/(acc[j+1]-acc[j]||1);o.push(mix(c[j],c[j+1],t))}
  return o}
const N=36
const posed = (pts: Pt[], a: Angles) => pts.map((p) => tr(p, a))
const path = (pts: XY[]) => len(curve(pts)).at(-1)!
function spine(m: Muscle, a: Angles) {
  const A=resample(curve(posed(m.a,a)),N),B=resample(curve(posed(m.b,a)),N),C=A.map((p,i)=>mix(p,B[i],.5));
  const ax=posed(m.ax.length?m.ax:m.ten[0]||[],a),to=posed(m.to,a),belly=len(C).at(-1)!;
  return{A,B,C,belly,ax,to,total:belly+(ax.length?path([C[N-1],...ax]):0)+(to.length?path([...to,C[0]]):0)}}
for(const m of SHAPES){
  if(m.model){m.L0=m.belly0=len(posed(m.axis,REST)).at(-1)!;continue}
  const s=spine(m,REST);m.L0=s.total;m.belly0=s.belly}
/** jak se hne obrázek svalu z modelu: buď celý (matrix), nebo po trojúhelnících (tiles), každý se svým výřezem
 *  v klidové poloze a maticí; null = stojí */
export interface Warp { matrix?: string; tiles?: { clip: string; matrix: string }[] }

export interface Shape {
  warp: Warp | null
  /** bod, ke kterému míří popisek */
  c: XY
  /** délka bříška vůči klidu */
  ratio: number
  outline: string
  pts: XY[]
  line: string
  light: string
  dark: string
  cords: string[]
  spear: string
  apo: string
  sep: string
  pale: string
  af: string
}

// ---------- svaly z modelu: obrázek se ohýbá podél střední čáry ----------
// Kolem střední čáry je pás trojúhelníků. Při pohybu se čára posune s kostmi, pás s ní a každý trojúhelník
// svůj kousek obrázku natáhne tak, aby na sousední navazoval.

interface Mesh {
  /** poloviční šířky pásu po obou stranách v každém bodě čáry a přesah za oba její konce */
  left: number[]
  right: number[]
  over: [number, number]
  /** široký sval má vrcholy i na střední čáře, ať se vlákna v ohybu nelámou */
  mid: boolean
  /** vrcholy trojúhelníků v klidu a které tři tvoří každý z nich */
  rest: XY[]
  tri: [number, number, number][]
  /** body obrysu: ve kterém trojúhelníku leží a s jakými váhami */
  edge: { t: number; w: number[] }[]
  /** řídicí body navázané na kosti (model.skin): místo pásu podél čáry se sval hýbe s nimi */
  pins?: ReturnType<typeof pinsOf>
}

const unit = (p: XY, q: XY): XY => {const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]}

/** vrcholy pásu v každém bodě čáry: konce se protáhnou podél krajního úseku, šířka se násobí wide */
function band(axis: XY[], mesh: Pick<Mesh, 'left' | 'right' | 'over' | 'mid'>, wide: number[], long: [number, number]): XY[] {
  const n = axis.length
  return axis.flatMap((p, k): XY[] => {
    const [tx, ty] = unit(axis[Math.max(0, k - 1)], axis[Math.min(n - 1, k + 1)])
    let [x, y] = p
    if (k === 0 || k === n - 1) {
      const [ex, ey] = k ? unit(axis[n - 2], p) : unit(axis[1], p), e = mesh.over[k ? 1 : 0] * long[k ? 1 : 0]
      x += ex * e
      y += ey * e
    }
    const left: XY = [x - ty * mesh.left[k] * wide[k], y + tx * mesh.left[k] * wide[k]], right: XY = [x + ty * mesh.right[k] * wide[k], y - tx * mesh.right[k] * wide[k]]
    return mesh.mid ? [left, [x, y], right] : [left, right]
  })
}

function weights(p: XY, [a, b, c]: XY[]): number[] {
  const det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) || 1e-9
  const v = ((p[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (p[1] - a[1])) / det
  const w = ((b[0] - a[0]) * (p[1] - a[1]) - (p[0] - a[0]) * (b[1] - a[1])) / det
  return [1 - v - w, v, w]
}

/** pás podle obrysu v klidu: tak široký a dlouhý, aby se do něj celý sval vešel */
function meshOf(m: Muscle): Mesh {
  if (m.mesh) return m.mesh
  const outline = m.model!.o.split(' ').map((s) => s.split(',').map(Number) as XY), skin = m.model!.skin
  // plošný sval: jedna síť trojúhelníků pro všechny jeho části, takže se při pohybu nerozjedou
  if (skin) {
    const pins = pinsOf(m), rest = posed(pins.map((q) => q.pt), REST), tri = skin.t.split(' ').map((t) => t.split(',').map(Number) as Mesh['tri'][number])
    return (m.mesh = { left: [], right: [], over: [0, 0], mid: false, pins, rest, tri, edge: locate(outline, rest, tri) })
  }
  const axis = posed(m.axis, REST), n = axis.length, left = axis.map(() => 0), right = axis.map(() => 0), over: [number, number] = [0, 0]
  for (const p of outline) {
    let best = { d: Infinity, k: 0, t: 0, side: 0 }
    for (let k = 0; k < n - 1; k++) {
      const [tx, ty] = unit(axis[k], axis[k + 1]), span = Math.hypot(axis[k + 1][0] - axis[k][0], axis[k + 1][1] - axis[k][1])
      const dx = p[0] - axis[k][0], dy = p[1] - axis[k][1], along = dx * tx + dy * ty
      const near = Math.min(span, Math.max(0, along)), dist = Math.hypot(dx - tx * near, dy - ty * near)
      if (dist < best.d) best = { d: dist, k, t: k === 0 && along < 0 ? along : k === n - 2 && along > span ? along - span : 0, side: tx * dy - ty * dx }
    }
    over[0] = Math.max(over[0], -best.t)
    over[1] = Math.max(over[1], best.t)
    for (const k of [best.k, best.k + 1]) {
      left[k] = Math.max(left[k], best.side)
      right[k] = Math.max(right[k], -best.side)
    }
  }
  const sizes = { left: left.map((v) => v + 6), right: right.map((v) => v + 6), over: [over[0] + 6, over[1] + 6] as [number, number], mid: left.some((v, i) => v + right[i] > 70) }
  const rest = band(axis, sizes, axis.map(() => 1), [1, 1])
  // úhlopříčky na obou stranách střední čáry míří k sobě
  const cols = sizes.mid ? 3 : 2
  const tri = axis.slice(1).flatMap((_, k) => Array.from({ length: cols - 1 }, (_, c): Mesh['tri'] => {
    const a = k * cols + c, b = a + 1, e = a + cols, f = b + cols
    return cols === 3 && !c ? [[a, b, f], [a, f, e]] : [[a, b, e], [b, f, e]]
  }).flat())
  return (m.mesh = { ...sizes, rest, tri, edge: locate(outline, rest, tri) })
}

/** ke každému bodu trojúhelník, ve kterém leží (nebo je mu nejblíž), a jeho váhy v něm */
function locate(pts: XY[], rest: XY[], tri: Mesh['tri']): Mesh['edge'] {
  return pts.map((p) => {
    let found = { t: 0, w: [1, 0, 0], low: -Infinity }
    tri.forEach((v, t) => {
      const w = weights(p, v.map((i) => rest[i])), low = Math.min(...w)
      if (low > found.low) found = { t, w, low }
    })
    return { t: found.t, w: found.w }
  })
}

/** matice, která trojúhelník from přenese na trojúhelník to */
function affine([a, b, c]: XY[], [A, B, C]: XY[]) {
  const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - a[0], vy = c[1] - a[1], det = ux * vy - vx * uy || 1e-9
  const Ux = B[0] - A[0], Uy = B[1] - A[1], Vx = C[0] - A[0], Vy = C[1] - A[1]
  const p = (Ux * vy - Vx * uy) / det, q = (Uy * vy - Vy * uy) / det, r = (Vx * ux - Ux * vx) / det, s = (Vy * ux - Uy * vx) / det
  return `matrix(${[p, q, r, s].map((v) => v.toFixed(4)).join(' ')} ${(A[0] - p * a[0] - r * a[1]).toFixed(2)} ${(A[1] - q * a[0] - s * a[1]).toFixed(2)})`
}

/** výřez trojúhelníku o kousek větší, ať mezi sousedy neprosvítá vlasová škvíra */
function grown([a, b, c]: XY[]) {
  const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ca = Math.hypot(a[0] - c[0], a[1] - c[1])
  const around = ab + bc + ca || 1, x = (bc * a[0] + ca * b[0] + ab * c[0]) / around, y = (bc * a[1] + ca * b[1] + ab * c[1]) / around
  const radius = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / around
  const k = 1 + Math.min(.5, .9 / (radius || 1))
  return d([a, b, c].map(([px, py]): XY => [x + (px - x) * k, y + (py - y) * k])) + 'Z'
}

/** je celý pohyb jen posun a otočení? pak stačí pohnout obrázkem v jednom kuse */
function solid(from: XY[], to: XY[]): string | null | undefined {
  const n = from.length, centre = (p: XY[]): XY => [p.reduce((s, q) => s + q[0], 0) / n, p.reduce((s, q) => s + q[1], 0) / n]
  const [px, py] = centre(from), [qx, qy] = centre(to)
  let along = 0, across = 0, size = 0
  from.forEach(([x, y], i) => {
    const u = to[i][0] - qx, v = to[i][1] - qy
    along += (x - px) * u + (y - py) * v
    across += (x - px) * v - (y - py) * u
    size += (x - px) ** 2 + (y - py) ** 2
  })
  const a = along / size, b = across / size, tx = qx - a * px + b * py, ty = qy - b * px - a * py
  if (from.some(([x, y], i) => Math.hypot(a * x - b * y + tx - to[i][0], b * x + a * y + ty - to[i][1]) > .4)) return undefined
  if (Math.abs(a - 1) < 1e-4 && Math.abs(b) < 1e-4 && Math.abs(tx) < .05 && Math.abs(ty) < .05) return null
  return `matrix(${[a, b, -b, a].map((v) => v.toFixed(4)).join(' ')} ${tx.toFixed(2)} ${ty.toFixed(2)})`
}

/** přechod svalu do povázky: shift = o kolik se posunul, at = který konec kresby ho drží (úpon svalu, začátek povázky) */
export interface Drag { shift: XY; at: 'start' | 'end' }

/** o kolik se posune úpon svalu, když za sebou povázku přitáhne o by směrem ke svému začátku */
export function pullOf(m: Muscle, a: Angles, by: number): XY {
  const axis = posed(m.axis, a), [x, y] = unit(axis.at(-1)!, axis[0])
  return [x * by, y * by]
}

/** posune konec čáry, který přechází do povázky, a dál od něj posunu plynule ubývá */
function dragged(line: XY[], { shift, at }: Drag): XY[] {
  const acc = len(line), total = acc.at(-1)! || 1
  return line.map(([x, y], i): XY => {
    const w = at === 'end' ? acc[i] / total : 1 - acc[i] / total
    return [x + shift[0] * w, y + shift[1] * w]
  })
}

function modelShape(m: Muscle, a: Angles, boost: number, drag?: Drag): Shape {
  const mesh = meshOf(m), from = posed(m.axis, REST), bent = posed(m.axis, a), to = drag ? dragged(bent, drag) : bent, before = len(from), after = len(to)
  const total = after.at(-1)!, end = m.model!.belly ?? 1
  // u svalu, jehož obrázek zahrnuje i šlachu, se mění a vyklene jen bříško (end = jeho díl délky)
  const ratio = 1 + (total - m.L0) / (m.belly0 * end)
  const k0 = boost ? 1 + .45 * boost : Math.min(1.7, Math.max(.8, Math.pow(Math.max(.5, ratio), -1.8))), k = 1 + (k0 - 1) * (m.bk ?? 1)
  const wide = to.map((_, i) => 1 + (k - 1) * Math.sin(Math.PI * Math.min(1, after[i] / total / end)))
  const stretch = (i: number) => (after[i + 1] - after[i]) / (before[i + 1] - before[i] || 1)
  const now = mesh.pins ? mesh.pins.map((q, i) => mix(mesh.rest[i], tr(q.pt, a), q.part)) : band(to, mesh, wide, [stretch(0), stretch(to.length - 2)])
  const whole = mesh.pins ? solid(mesh.rest, now) : wide.every((w) => Math.abs(w - 1) < .012) ? solid(from, to) : undefined
  const warp: Warp | null = whole === null ? null : whole ? { matrix: whole }
    : { tiles: mesh.tri.map((v) => { const rest = v.map((i) => mesh.rest[i]); return { clip: grown(rest), matrix: affine(rest, v.map((i) => now[i])) } }) }
  const pts = mesh.edge.map(({ t, w }): XY => {
    const [p, q, r] = mesh.tri[t].map((i) => now[i])
    return [p[0] * w[0] + q[0] * w[1] + r[0] * w[2], p[1] * w[0] + q[1] * w[1] + r[1] * w[2]]
  })
  let half = 1
  while (half < to.length - 1 && after[half] < total / 2) half++
  return { warp, c: mix(to[half - 1], to[half], (total / 2 - after[half - 1]) / (after[half] - after[half - 1] || 1)), ratio, outline: d(pts) + 'Z', pts, line: d(to),
    light: '', dark: '', cords: [], spear: '', apo: '', sep: '', pale: '', af: '' }
}
// šlacha jako pásek, který se od bříška zužuje
function cord(pts: XY[], w0: number, w1: number, max = 30) {const c=curve(pts),acc=len(c),fade=Math.min(acc.at(-1)!,max)||1;
  const side=(s: number)=>c.map((p,i): XY=>{const q=c[Math.min(i+1,c.length-1)],o=c[Math.max(i-1,0)],x=q[0]-o[0],y=q[1]-o[1],n=Math.hypot(x,y)||1,w=(w1+(w0-w1)*Math.max(0,1-acc[i]/fade))*s/2;return[p[0]-y/n*w,p[1]+x/n*w]});
  return d(side(1))+d(side(-1).reverse()).replace('M','L')+'Z'}
// zaoblený konec mezi dvěma okraji
const cap = (E: XY[], F: XY[], i: number, j: number, pts: XY[]) => pts.length?d(curve([E[j],E[i],...pts,F[i],F[j]]).slice(12,12*(pts.length+2)+1)).replace('M','L'):'';
// vlákna plochého svalu: rovnoběžky pod úhlem deg uvnitř obrysu pts (přesný tvar dořízne maska)
function hatch(pts: XY[], deg: number, rnd: () => number, light: string[], dark: string[]) {
  const c=Math.cos(deg*Math.PI/180),s=Math.sin(deg*Math.PI/180),P=pts.map(([x,y]): XY=>[x*c+y*s,y*c-x*s]),V=P.map((p)=>p[1])
  const v1=Math.max(...V)
  for(let v=Math.min(...V)+3,j=0;v<v1;v+=5.5+rnd()*2,j++){const wob=(rnd()-.5)*3
    // čára jen od okraje k okraji: delší by zbytečně zvětšovala výřez kresby
    let u0=Infinity,u1=-Infinity
    P.forEach(([au,av],i)=>{const[bu,bv]=P[(i+1)%P.length];if((av<v)!==(bv<v)){const u=au+(bu-au)*(v-av)/(bv-av);u0=Math.min(u0,u);u1=Math.max(u1,u)}})
    if(u1>u0)(j%2?light:dark).push(d(Array.from({length:9},(_,i): XY=>{const u=u0+(u1-u0)*i/8,w=v+wob*Math.sin(i*.8);return[u*c-w*s,u*s+w*c]})))}
}
export function shape(m: Muscle, a: Angles, boost: number, drag?: Drag): Shape {
  if(m.model)return modelShape(m,a,boost,drag)
  const{A,B,C,to,total}=spine(m,a);
  // šlacha se nenatahuje: celá změna délky připadá na bříško
  const ratio=1+(total-m.L0)/m.belly0,k0=boost?1+.45*boost:Math.min(1.7,Math.max(.8,Math.pow(Math.max(.5,ratio),-1.8))),k=1+(k0-1)*(m.bk??1);
  const swell=(E: XY[])=>E.map((p,i)=>mix(C[i],p,1+(k-1)*Math.sin(Math.PI*i/(N-1))));
  const X=swell(A),Y=swell(B),h=N>>1,w=Math.hypot(X[h][0]-Y[h][0],X[h][1]-Y[h][1]);
  const outline=d(X)+cap(X,Y,N-1,N-5,posed(m.ic,a))+d(Y.slice().reverse()).replace('M','L')+cap(Y,X,0,4,posed(m.oc,a))+'Z';
  // svalová vlákna: pseudonáhodná, ale pořád stejná pro daný sval
  let seed=[...m.id].reduce((s,c)=>s*31+c.charCodeAt(0),7)%2147483646+1;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647,count=Math.max(4,Math.min(15,Math.round(w/3.6))),light: string[]=[],dark: string[]=[];
  for(let j=1;j<=count;j++){const v=(j+(rnd()-.5)*.7)/(count+1),i0=Math.floor(rnd()*N*.22),i1=N-Math.floor(rnd()*N*.22);
    (j%2?light:dark).push(d(X.slice(i0,i1).map((p,i)=>mix(p,Y[i0+i],v+.012*Math.sin((i0+i)*.22+j*2.1)))))}
  if(m.hatch!==undefined){light.length=dark.length=0;hatch([...X,...Y.slice().reverse()],m.hatch,rnd,light,dark)}
  const T=m.ten.map(t=>posed(t,a)),w0=m.w0??9,w1=m.w1??2.8;
  const wide=(i: number)=>Math.hypot(X[i][0]-Y[i][0],X[i][1]-Y[i][1]);
  // plochá šlacha (tf) začíná už pod koncem bříška, ať na ni plynule navazuje
  const cords=T.map((t,i)=>i?cord(t,w1,w1):cord([...(m.tf?[C[N-7]]:[]),C[N-1],...t],Math.max(w1,Math.min(w0,wide(N-(m.tf?7:2))+2)),w1,m.tf));
  if(to.length)cords.push(cord([C[0],...to.slice().reverse()],5,3));
  return{warp:null,c:C[h],ratio,outline,pts:[...X,...Y],line:d(C),light:light.join(''),dark:dark.join(''),cords,
    // sp: jak daleko a jak široce vybíhá šlacha do bříška (1 = třetina)
    spear:m.sp?cord([1,6*m.sp+1,12*m.sp+1].map((i)=>C[N-Math.min(N,Math.round(i))]),Math.min(w0*.5*m.sp,wide(N-6)*.6),0,m.sp>1?200:30):'',
    apo:m.apo.length?d(curve(posed(m.apo,a).concat([tr(m.apo[0],a)])))+'Z':'',
    sep:m.sep.length?d(curve(posed(m.sep,a))):'',
    pale:m.pale.map(t=>d(curve(posed(t,a).concat([tr(t[0],a)])))+'Z').join(''),
    af:m.af.map(t=>d(curve(posed(t,a)))).join('')}}

/** obrys míst začátku a úponu při daných úhlech: drží se svých kostí */
export function spotPath(s: Spot, a: Angles) {
  const pts = s.pts.map((p) => tr(p, a))
  if (pts.length === 1) return d(pts) + 'l.01 0'
  return s.area ? d(curve(pts.concat([pts[0]]))) + 'Z' : d(curve(pts))
}
