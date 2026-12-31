// Ovládání kresby: vykreslení do <svg>, popisek, ťuknutí a tažení prstem, animace stahu.
import { faintIds, moveIds } from './moves'
import { stamp, surface, type Tip } from './relief'
import { MUSCLES, pullOf, shape, spotPath, type Muscle } from './drawing'
import type { Sprite } from './miObrazky'
import { L, REST, curve, d, mix, tr, type Angles, type Joint, type XY } from './rig'
import { acromion, jawBone, skeleton, type Layer } from './skeleton'
import { depth, inView, shown, type Selection, type View } from './state'

interface Callbacks {
  onSelect: (id: string | null) => void
  onAngles: (text: string) => void
  onZoom: (zoom: number) => void
}

export const MAX_ZOOM = 6
interface Box { x: number; y: number; w: number; h: number }
/** výřez každé oblasti v klidu; při přiblížení se měří od něj */
const BOXES: Record<View, Box> = {
  all: { x: -690, y: -138, w: 1396, h: 1012 },
  hl: { x: -684, y: -138, w: 560, h: 420 },
  tr: { x: -300, y: 10, w: 880, h: 380 },
  hk: { x: -424, y: 20, w: 500, h: 852 },
  pk: { x: 280, y: 28, w: 420, h: 844 },
}
/** pohled zevnitř ukazuje jen samotnou končetinu */
const INSIDE: Partial<Record<View, Box>> = { hk: { x: -308, y: 28, w: 250, h: 844 }, pk: BOXES.pk }

/** poutko (retinaculum) na zápěstí: bílý pruh, pod kterým probíhají šlachy; drží se vřetenní kosti */
const BAND = L('!r-201,705 !r-181,702 !r-158,703 !r-156,710 !r-179,712 !r-200,712')
/** vlákna poutka běží napříč šlachami */
const BAND_FIBRES = ['!r-199,707 !r-180,705 !r-158,706', '!r-198,710 !r-179,709 !r-158,708'].map((s) => L(s))
const BAND_OVER = ['edc', 'edlh', 'ecr', 'ecu', 'ed12', 'adl', 'fcr', 'fds', 'fdp']

/** co dělá kladný a záporný úhel v každém kloubu */
const WORDS: [Joint, string, string, string][] = [
  ['hip', 'Kyčel', 'ohnutí', 'natažení'], ['stifle', 'Koleno', 'natažení', 'ohnutí'], ['hock', 'Hlezno', 'ohnutí', 'natažení'],
  ['scap', 'Končetina', 'dopředu', 'dozadu'], ['sho', 'Rameno', 'natažení', 'ohnutí'], ['elb', 'Loket', 'ohnutí', 'natažení'], ['carp', 'Zápěstí', 'natažení', 'ohnutí'],
  ['neck', 'Krk', 'natažení', 'ohnutí'], ['poll', 'Hlava', 'natažení', 'ohnutí'], ['jaw', 'Čelist', 'zavírá se', 'otevírá se'],
  ['back', 'Hřbet', 'ohnutí', 'natažení'], ['tail', 'Ocas', 'dolů', 'nahoru'], ['air', 'Hrudník', 'nádech', 'výdech'],
]

/** pořadí mezi vrstvami kostry (viz Layer.z) */
const zone = (m: Muscle, medial: boolean) => {
  if (m.ghost) return 30
  // namalovaný sval má pořadí u obrázku
  if (!medial && m.model?.z !== undefined) return m.model.z
  // sval z modelu je z boku vždy nad kostmi: kde kost vystupuje pod kůži, je v něm mezera
  if (medial || m.model) return 20
  if (m.reg[0] === 'hk' || m.reg[0] === 'pk') return m.under ? 9 : 20
  return m.under ? -5 : 5
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** jeden prst: ťuknutí a tažení svalu, na volném místě posun; dva prsty: přiblížení a posun */
type Gesture =
  | { kind: 'muscle'; x: number; y: number; was: boolean; before: string | null; moved: boolean }
  | { kind: 'pan'; x: number; y: number; from: XY; moved: boolean }
  | { kind: 'pinch'; d: number; z: number; p: XY }

/** barva začátku a úponu */
export const SPOT = { o: '#e03131', i: '#5f3dc4' }

/** barva svalu podle vrstvy, vybraného a protahovaného; objem a vlákna na ni kreslí povrch z relief.ts */
const PAL = { 1: '#a32410', 2: '#90200f', 3: '#7d1c0e', sel: '#f29a1f', str: '#4f7ecb' }

/** matice, která klidové body obrysu přenese co nejblíž na současné (povrch se tak natáhne se svalem) */
function stretch(from: XY[], to: XY[]) {
  const n = from.length
  let px = 0, py = 0, qx = 0, qy = 0
  for (let i = 0; i < n; i++) {
    px += from[i][0]
    py += from[i][1]
    qx += to[i][0]
    qy += to[i][1]
  }
  px /= n
  py /= n
  qx /= n
  qy /= n
  let xx = 0, xy = 0, yy = 0, ux = 0, uy = 0, vx = 0, vy = 0
  for (let i = 0; i < n; i++) {
    const x = from[i][0] - px, y = from[i][1] - py, u = to[i][0] - qx, v = to[i][1] - qy
    xx += x * x
    xy += x * y
    yy += y * y
    ux += u * x
    uy += u * y
    vx += v * x
    vy += v * y
  }
  const det = xx * yy - xy * xy
  const [a, c, b, d] = det > 1e-6 ? [(ux * yy - uy * xy) / det, (uy * xx - ux * xy) / det, (vx * yy - vy * xy) / det, (vy * xx - vx * xy) / det] : [1, 0, 0, 1]
  const tx = qx - a * px - c * py, ty = qy - b * px - d * py
  // Kde se sval vyklene víc, než umí matice, roztáhne se povrch ještě napříč, ať tmavý okraj oblého
  // tvaru neskončí uvnitř. Body jsou dvě řady po stranách svalu od začátku k úponu.
  const half = n / 2, skip = Math.round(half / 6)
  const ax = to[half - 1][0] + to[n - 1][0] - to[0][0] - to[half][0], ay = to[half - 1][1] + to[n - 1][1] - to[0][1] - to[half][1]
  const len = Math.hypot(ax, ay) || 1, nx = -ay / len, ny = ax / len
  const span: number[][] = []
  let wider = 1
  for (let i = skip; i < half - skip; i++) {
    const [now0, now1] = [to[i], to[half + i]].map(([x, y]) => nx * x + ny * y).sort((l, r) => l - r)
    const [old0, old1] = [from[i], from[half + i]].map(([x, y]) => nx * (a * x + c * y + tx) + ny * (b * x + d * y + ty)).sort((l, r) => l - r)
    wider = Math.max(wider, (now1 - now0 + 1) / (old1 - old0 + 1))
    span.push([old0, old1, now0, now1])
  }
  wider = Math.min(wider, 1.3)
  const shift = span.length ? (Math.max(...span.map(([, o1, , n1]) => n1 - wider * o1)) + Math.min(...span.map(([o0, , n0]) => n0 - wider * o0))) / 2 : 0
  const k = wider - 1, xx1 = 1 + k * nx * nx, xy1 = k * nx * ny, yy1 = 1 + k * ny * ny
  const num = (v: number, places: number) => +v.toFixed(places)
  return `matrix(${[xx1 * a + xy1 * b, xy1 * a + yy1 * b, xx1 * c + xy1 * d, xy1 * c + yy1 * d].map((v) => num(v, 4)).join(' ')} ${num(xx1 * tx + xy1 * ty + shift * nx, 2)} ${num(xy1 * tx + yy1 * ty + shift * ny, 2)})`
}

/** povrch každého tvaru svalu: počítá se jednou z klidové polohy */
const skins = new WeakMap<Muscle, { id: string | null; pts: XY[] }>()
function skinOf(m: Muscle) {
  let skin = skins.get(m)
  if (skin) return skin
  const q = shape(m, REST, 0), n = q.pts.length / 2
  const mid = Array.from({ length: n }, (_, i): XY => [(q.pts[i][0] + q.pts[n + i][0]) / 2, (q.pts[i][1] + q.pts[n + i][1]) / 2])
  const length = mid.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - mid[i][0], p[1] - mid[i][1]), 0)
  // do béžové přechází jen konec, na kterém má sval v podkladech šlachu
  const tip = (end: number, inner: number): Tip => {
    const [x, y] = mid[end], dx = mid[inner][0] - x, dy = mid[inner][1] - y, far = Math.hypot(dx, dy) || 1
    return { x, y, dx: dx / far, dy: dy / far, len: Math.min(46, length * .24) }
  }
  const tips = [...(m.ten.length || m.sp ? [tip(n - 1, n - 8)] : []), ...(m.to.length ? [tip(0, 7)] : [])]
  skin = { pts: q.pts, id: surface(q.outline, q.light, q.dark, tips) }
  skins.set(m, skin)
  return skin
}

/** obrázek bříška z modelu; v klidu jeden kus, při pohybu ohnutý podle warp */
function picture({ warp }: ReturnType<typeof shape>, id: string, [url, x, y, w, h]: Sprite) {
  const use = stamp(`mi-${id}`, url, x, y, w, h)
  if (!warp) return use
  if (warp.matrix) return `<g transform="${warp.matrix}">${use}</g>`
  return warp.tiles!.map((t, j) => `<clipPath id="mc-${id}-${j}"><path d="${t.clip}"/></clipPath><g transform="${t.matrix}" clip-path="url(#mc-${id}-${j})">${use}</g>`).join('')
}

/** světlost → barva vybraného svalu: svalovina oranžová, šlachy a povázkové plochy světle oranžové */
const RAMP = `<feColorMatrix type="matrix" values=".2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 0 0 0 1 0"/><feComponentTransfer result="tint"><feFuncR type="table" tableValues=".55 .93 .99 .96 .99"/><feFuncG type="table" tableValues=".35 .59 .7 .76 .87"/><feFuncB type="table" tableValues=".07 .12 .3 .5 .68"/></feComponentTransfer>`

/** přebarvení obrázku svalu: světlost zůstane, barva se změní a kolem vybraného je tmavá linka;
 *  ramp = vybraný sval: šlachy se nezbarví do žluta, ale do stejné světle oranžové jako napjatá povázka;
 *  joined = sval, který přechází v povázku: linka vede jen vně obrázku, ať neprosvítá na přechodu do ztracena */
const tintFilter = (name: string, color: string, edge: number, ramp = false, joined = false) => {
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
  const matrix = rgb.map((c) => [.2126, .7152, .0722].map((l) => (c * 1.6 * l).toFixed(3)).join(' ') + ` 0 ${(c * .58).toFixed(3)}`).join(' ')
  return `<filter id="pitva-${name}" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
    ${ramp ? RAMP : `<feColorMatrix type="matrix" values="${matrix} 0 0 0 1 0" result="tint"/>`}
    ${edge ? `<feMorphology in="SourceAlpha" operator="dilate" radius="${edge}" result="grown"/><feFlood flood-color="#23201c"/><feComposite in2="grown" operator="in" result="line"/>${joined ? `<feComponentTransfer in="SourceAlpha" result="body"><feFuncA type="linear" slope="6"/></feComponentTransfer><feComposite in="line" in2="body" operator="out" result="line"/>` : ''}<feMerge><feMergeNode in="line"/><feMergeNode in="tint"/></feMerge>` : ''}
  </filter>`
}

/** povázka napjatá vybraným svalem: zůstane průsvitná i s vlákny, jen se zbarví do světle oranžova */
const TENSE = `<filter id="pitva-ten" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".074 .25 .025 0 .66 .16 .536 .054 0 .12 .16 .536 .054 0 -.12 0 0 0 1 0"/></filter>`

const FIBRES = [[1.5, .9, .6, .34, 0], [3.8, .6, .4, .16, 1], [6.4, 1.2, .35, .2, 0], [9.6, .7, .8, .24, 0], [12.9, 1.1, .4, .13, 1], [14.8, .5, .45, .21, 0], [18.1, 1.3, .3, .16, 0], [20.6, .8, .65, .29, 0]]
const grains = new WeakMap<Muscle, number>()
/** směr svalu v klidu od začátku k úponu ve stupních */
function grain(m: Muscle) {
  let deg = m.model ? 0 : grains.get(m)
  if (deg === undefined) {
    const { pts } = shape(m, REST, 0), n = pts.length / 2
    const [ax, ay] = mix(pts[0], pts[n], .5), [bx, by] = mix(pts[n - 1], pts[2 * n - 1], .5)
    grains.set(m, deg = Math.round(Math.atan2(by - ay, bx - ax) * 180 / Math.PI))
  }
  return deg
}

export function createViewer(svg: SVGSVGElement, { onSelect, onAngles, onZoom }: Callbacks) {
  let sel: string | null = null
  let removed: string[] = []
  let medial = false
  let region: View = 'all'
  let att = false
  let move: string | null = null
  let pose = 0
  let anim = 0
  let timer = 0
  let drag: Gesture | null = null
  const fingers = new Map<number, { x: number; y: number }>()
  let zoom = 1
  let cx = 0
  let cy = 0
  let base: Box = BOXES.all
  let fit: Box = base
  let view = { ...base, s: 1 }
  let tip: [Muscle, XY] | null = null
  const listeners = new AbortController()

  /** jedno bříško: povázka, šlachy, barva, povrch a obrys.
   *  Hlavní šlacha se kreslí až přes své odbočky k prstům, ať u rozvětvení nejsou vidět jejich začátky. */
  function belly(q: ReturnType<typeof shape>, m: Muscle, id: string, color: string, on: boolean) {
    if (m.sheet) {
      return sheet(id, q.outline, m.fa ?? grain(m))
        + (on ? `<path d="${q.outline}" fill="${color}" fill-opacity=".5" stroke="#23201c" stroke-width="1.8" vector-effect="non-scaling-stroke" pointer-events="none"/>` : '')
        + `<path class="belly" d="${q.outline}" fill="transparent"/>`
    }
    const skin = skinOf(m)
    const shade = (dx: number, dy: number, op: number) => `<path d="${q.outline}" transform="translate(${dx} ${dy})" fill="#14060a" opacity="${op}" pointer-events="none"/>`
    return `<clipPath id="c-${id}"><path d="${q.outline}"/></clipPath>
        ${q.apo ? sheet(`${id}-a`, q.apo, m.fa ?? grain(m)) + `<clipPath id="a-${id}"><path d="${q.apo}"/></clipPath><path d="${q.af}" clip-path="url(#a-${id})" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".8" stroke-linecap="round" pointer-events="none"/>` : ''}
        ${[...q.cords].reverse().map((t) => `<path d="${t}" fill="#dcd6d1" stroke="#857b76" stroke-width=".8" stroke-linejoin="round"/><path d="${t}" transform="translate(-.5 -.7)" fill="none" stroke="#fdfbf9" stroke-width=".7" stroke-opacity=".85" pointer-events="none"/>`).join('')}
        ${shade(1.2, 1.8, .2)}${shade(3, 5, .1)}
        <path class="belly" d="${q.outline}" fill="${color}" stroke="${on ? '#23201c' : '#230806'}" stroke-width="${on ? 1.8 : 0.6}" stroke-opacity="${on ? 1 : .5}" stroke-linejoin="round"${on ? ' vector-effect="non-scaling-stroke"' : ''}/>
        <g fill="none" clip-path="url(#c-${id})" stroke-linecap="round">
          ${skin.id ? `<use href="#${skin.id}" transform="${stretch(skin.pts, q.pts)}" pointer-events="none"/>` : ''}
          <path d="${q.outline}" stroke="#1c0302" stroke-width="2.4" stroke-opacity=".2"/>
          ${q.sep ? `<path d="${q.sep}" stroke="#2c0806" stroke-width="1.5" stroke-opacity=".6"/>` : ''}
          ${q.spear ? `<path d="${q.spear}" fill="#e8e3de" fill-opacity=".6"/>` : ''}
        </g>
        <path d="${q.line}" fill="none" stroke="transparent" stroke-width="14"/>`
  }

  /** povázka jako tenká perleťová blána: prosvítá, co leží pod ní, a má jemná vlákna ve směru tahu (deg) */
  function sheet(id: string, d: string, deg: number) {
    if (!d) return ''
    // vlákna v dlaždici: [výška, zvlnění, šířka, krytí, tmavé]; nepravidelně, ať to nevypadá jako šrafování
    const fibres = FIBRES.map(([y, w, width, op, dark]) => `<path d="M0 ${y}C16 ${y - w} 32 ${y - w} 48 ${y}S80 ${y + w} 96 ${y}" fill="none" stroke="${dark ? '#7d7084' : '#fff'}" stroke-width="${width}" stroke-opacity="${op}"/>`).join('')
    return `<pattern id="v-${id}" patternUnits="userSpaceOnUse" width="96" height="23" patternTransform="rotate(${deg})">${fibres}</pattern>
      <path d="${d}" transform="translate(.6 1.1)" fill="none" stroke="#1d0a0c" stroke-width="1.8" stroke-opacity=".14" stroke-linejoin="round" pointer-events="none"/>
      <path d="${d}" fill="url(#pitva-fascia)" stroke="#f7f3f5" stroke-width="1" stroke-opacity=".62" stroke-linejoin="round" pointer-events="none"/>
      <path d="${d}" fill="url(#v-${id})" pointer-events="none"/>`
  }

  interface Item { key: string; html: string; z: number; id?: string; faded?: boolean; fit?: boolean; dim?: number; box?: XY[] }
  const art = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs')
  defs.innerHTML = tintFilter('sel', PAL.sel, 1.3, true) + tintFilter('str', PAL.str, 0) + tintFilter('joined', PAL.sel, 1.3, true, true) + TENSE
  svg.replaceChildren(defs, art)
  const nodes = new Map<string, { el: SVGGElement; html: string }>()
  const shapes = new Map<string, { key: string; q: ReturnType<typeof shape> }>()

  /** Liší-li se zápis jen hodnotami atributů (pootočená kost, nový tvar svalu), přepíšou se přímo v hotových
   *  značkách: skládat celou vrstvu znovu je při tažení zbytečně pomalé. */
  function patch(el: Element, before: string, after: string) {
    const a = before.split(/="([^"]*)"/), b = after.split(/="([^"]*)"/)
    if (a.length !== b.length || a.some((text, i) => !(i % 2) && text !== b[i])) return false
    const all = el.getElementsByTagName('*'), tags = (t: string) => t.match(/<[a-zA-Z]/g)?.length ?? 0
    if (all.length !== tags(after)) return false
    const shared = new Set<Element>()
    let n = -1
    for (let i = 1; i < a.length; i += 2) {
      n += tags(a[i - 1])
      if (a[i] === b[i]) continue
      all[n].setAttribute(a[i - 1].match(/\S+$/)![0], b[i])
      const resource = all[n].closest('clipPath, linearGradient, pattern')
      if (resource) shared.add(resource)
    }
    // Safari si ořez a přechod pamatuje; znovu vložené si je načte
    for (const x of shared) x.replaceWith(x.cloneNode(true))
    return true
  }

  /** srovná obsah <svg> se seznamem vrstev; beze změny zůstane, co se nepohnulo */
  function sync(items: Item[]) {
    let next = art.firstChild
    for (const it of items) {
      let n = nodes.get(it.key)
      if (!n) {
        n = { el: document.createElementNS('http://www.w3.org/2000/svg', 'g'), html: '' }
        if (it.id) {
          n.el.setAttribute('class', 'mus')
          n.el.dataset.id = it.id
        }
        nodes.set(it.key, n)
      }
      if (n.html !== it.html) {
        if (!n.html || !patch(n.el, n.html, it.html)) n.el.innerHTML = it.html
        n.html = it.html
      }
      if (it.id) n.el.setAttribute('opacity', it.dim ? String(it.dim) : it.faded ? '0.38' : '1')
      if (n.el === next) next = next.nextSibling
      else art.insertBefore(n.el, next)
    }
    while (next) {
      const after: ChildNode | null = next.nextSibling
      art.removeChild(next)
      next = after
    }
  }

  /** začátek a úpon na kostře; na odvrácené straně kosti čárkovaně */
  function spots(m: Muscle, a: Angles) {
    return (['o', 'i'] as const).map((end) => m.att![end].map((s) => {
      const d = spotPath(s, a), c = SPOT[end], hidden = !s.both && s.medial !== medial
      const w = s.pts.length === 1 ? 13 : s.area ? 2 : 6
      const line = (color: string, width: number, dash = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"${dash}/>`
      return (s.area ? `<path d="${d}" fill="${c}" fill-opacity="${hidden ? 0.22 : 0.5}"/>` : '')
        + line('#fff', w + 3) + line(c, w, hidden && w < 13 ? ' stroke-dasharray="5 6"' : '')
        + (hidden && w === 13 ? line('#fff', 5) : '')
    }).join('')).join('')
  }

  function draw() {
    const a: Angles = { ...REST }
    const S = MUSCLES.find((m) => m.id === sel)
    if (S) for (const k of Object.keys(S.act) as Joint[]) a[k] = S.act[k]! * pose
    let anchor: XY | null = null
    const moving = pose > 0.02 && !S?.sheet
    // v ukázce úponů zůstane jen kostra, vybraný sval prosvítá
    const marking = att && Boolean(S?.att)
    // skupina si bere i svaly, které patří do jiné oblasti (např. serratus ventralis u nádechu)
    const group = move ? moveIds(move) : [], back = move ? faintIds(move) : []
    // povázky, do kterých vybraný sval přechází: svítí s ním (i když patří do jiné oblasti) a při stahu se za ním posunou
    const tied = (!marking && S?.fascia) || []
    const tug = moving && S?.pull ? pullOf(S, a, S.pull * pose) : null
    const vis = MUSCLES.filter((m) => (marking ? m.id === sel && shown(m, medial) : (inView(m, region) || group.includes(m.id) || tied.includes(m.id)) && (m.ghost ? m.id === sel : shown(m, medial) && !removed.includes(m.id) && !(m.skin && region === 'all' && m.id !== sel))))
    const items: (Item & { l: number })[] = skeleton(a, region, medial, !vis.length && !att).map((x: Layer) => ({ ...x, l: 0 }))
    // oblasti, kde už je něco z povrchové vrstvy odebrané
    const opened = new Set(MUSCLES.filter((m) => m.l === 1 && removed.includes(m.id)).map((m) => m.reg[0]))
    for (const m of vis) {
      const on = m.id === sel
      // hlubší sval je z modelu vidět jen zčásti: vybraný nebo odkrytý se kreslí celý
      const whole = medial || (m.l > 1 && Boolean(m.model) && !m.painted && (on || opened.has(m.reg[0])))
      const main = (whole && m.inner) || m
      // pohled zevnitř má vlastní jméno, jinak by se použil už připravený obrázek zvenku
      const name = main === m.inner ? `pitva-${m.id}-in` : `pitva-${m.id}`
      const drawn = [main, ...main.also].map((g, i) => {
        const id = i ? `${name}-${i}` : name
        const boost = on && !g.sheet && (g.swell || !Object.keys(g.act).length) ? pose : 0
        // přesné hodnoty: po doběhnutí animace nesmí zůstat kresba z předposledního snímku
        const drag = tug && (on || m.id === tied[0]) ? { shift: tug, at: on ? 'end' as const : 'start' as const } : undefined
        const key = `${medial}|${whole}|${boost}|${m.deps.map((j) => a[j]).join()}|${drag ? drag.shift.join() : ''}`
        let cached = shapes.get(id)
        if (cached?.key !== key) shapes.set(id, (cached = { key, q: shape(g, a, boost, drag) }))
        return { id, q: cached.q, g }
      })
      // Protahuje se protihráč: sval, který v některém hýbaném kloubu dělá opak. Na délku obrázku se spolehnout
      // nedá (dlouhé šlachy a části mimo kloub změnu zředí), takže ta rozhoduje jen u protihráče, který v jiném
      // kloubu zároveň pomáhá, a u svalu bez protichůdné činnosti, kde se obarví až výrazné prodloužení.
      const moved = S ? (Object.keys(S.act) as Joint[]) : []
      const against = moved.some((k) => (m.act[k] ?? 0) * S!.act[k]! < 0), along = moved.some((k) => (m.act[k] ?? 0) * S!.act[k]! > 0)
      const stretched = moving && !on && !m.sheet && (against ? !along || drawn[0].q.ratio > 1.01 : drawn[0].q.ratio > 1.05)
      const lit = on && !marking
      const c = PAL[lit ? 'sel' : stretched && !marking ? 'str' : (depth(m, medial) as 1 | 2 | 3)]
      if (on) anchor = drawn[0].q.c
      const tense = tied.includes(m.id)
      const faded = !tense && (Boolean(sel && moving && !on && !stretched) || (!on && back.includes(m.id)))
      const veiled = Boolean(m.veil && sel && !on)
      // Sval z modelu: obrázky všech bříšek v jedné skupině (jedno přebarvení a jedna linka kolem celku), na nich
      // plošky na ťuknutí. Části schované pod jiným svalem leží vespod, u vybraného svalu s ním navrchu.
      const pictures = (hidden: boolean) => drawn.map(({ q, g, id }) => {
        const sprite = hidden ? g.model?.hid : g.model?.img
        return sprite ? picture(q, hidden ? `${id}-h` : id, sprite) : ''
      }).join('')
      const tint = lit ? (m.fascia ? 'joined' : 'sel') : tense ? 'ten' : stretched && !marking ? 'str' : ''
      const tinted = (body: string) => (tint && body ? `<g filter="url(#pitva-${tint})" pointer-events="none">${body}</g>` : body)
      const hits = main.model ? drawn.map(({ q }) => `<path class="belly" d="${q.outline}" fill="transparent"/><path d="${q.line}" fill="none" stroke="transparent" stroke-width="14"/>`).join('') : ''
      const under = main.model ? pictures(true) : ''
      if (under && !on) items.push({ key: `${m.id}-h`, id: m.id, z: zone(m, medial), l: depth(m, medial) + .5, faded, dim: marking ? 0.28 : 0, html: tinted(under) + hits })
      const html = main.model
        ? tinted((on ? under : '') + pictures(false)) + hits
        // světlé povázkové plochy až přes všechna bříška, ať mezi nimi nezůstane šev
        : drawn.map((x) => belly(x.q, x.g, x.id, c, lit)).join('') + sheet(`pitva-${m.id}-p`, drawn.map((x) => x.q.pale).join(''), m.fa ?? grain(m))
      items.push({
        // sval se schovanou částí leží pod tím, který ji kryje; vybraný sval z modelu je navrchu své vrstvy
        key: m.id, id: m.id, z: m.depth !== undefined && !on && !medial ? m.depth : zone(m, medial), l: depth(m, medial) + (main.model ? (on ? -.1 : under ? .25 : 0) : 0),
        // obrázek po dílech hlásí větší rozměry, než má: výřez se měří z obrysu
        box: main.model ? drawn.flatMap((x) => x.q.pts) : undefined,
        // svaly ze sousední oblasti, které do ní zasahují, výřez neroztahují
        fit: on || region === 'all' || m.reg[0] === region,
        faded,
        dim: marking ? 0.28 : veiled ? 0.25 : 0,
        html: m.ghost ? `<g opacity=".62">${html}</g>` : veiled ? `<g pointer-events="none">${html}</g>` : html,
      })
    }
    // nadpažek leží přes šlachu m. infraspinatus, ale pod povrchovými svaly
    const infr = !medial && !marking && vis.find((m) => m.id === 'infr')
    if (infr) items.push({ key: 'acr', z: zone(infr, medial), l: depth(infr, medial) - .5, html: `<g pointer-events="none">${acromion(a)}</g>` })
    // svaly uvnitř od dolní čelisti (jazyk, hltan): čelist je přes ně průsvitná
    const inside = (z?: number) => z !== undefined && z >= 17 && z < 19
    if (!medial && !marking && vis.some((m) => [m, ...m.also].some((g) => inside(g.model?.z)))) items.push({ key: 'jaw', z: 19, l: 0, html: `<g opacity=".42" pointer-events="none">${jawBone(a)}</g>` })
    // poutko jen nad vlastní a namalovanou kresbou; u obrázků z modelu jsou šlachy jejich součástí
    const banded = vis.filter((m) => BAND_OVER.includes(m.id))
    if (!marking && banded.length && (medial || !banded.some((m) => m.model && !m.painted))) {
      const q = BAND.map((p) => tr(p, a)), path = d(curve([...q, q[0]])) + 'Z'
      const fibres = BAND_FIBRES.map((f) => `<path d="${d(curve(f.map((p) => tr(p, a))))}" fill="none" stroke="#a89f95" stroke-width=".6" opacity=".7"/>`).join('')
      // uprostřed světlejší a ke krajům tmavší, ať vypadá, že zápěstí obtáčí
      const shade = `<linearGradient id="pitva-band" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#aaa198"/><stop offset=".4" stop-color="#f6f3ee"/><stop offset="1" stop-color="#c3bbb2"/></linearGradient>`
      items.push({ key: 'band', z: 25, l: 0, html: `<g pointer-events="none">${shade}<path d="${path}" fill="url(#pitva-band)" fill-opacity=".86" stroke="#7d746b" stroke-width=".5" stroke-linejoin="round"/>${fibres}</g>` })
    }
    if (marking) items.push({ key: 'spots', z: 40, l: 0, fit: true, html: `<g class="marks" pointer-events="none">${spots(S!, a)}</g>` })
    // vzadu nižší vrstva kostry a hlubší sval; vybraný sval před ostatními ve své hloubce, v přehledu pohybu
    // přede všemi, ať je vidět i ten, který leží pod ostatními
    const front = (key: string) => Number(Boolean(move) && !marking && key === sel)
    items.sort((x, y) => front(x.key) - front(y.key) || x.z - y.z || y.l - x.l || Number(x.key === sel) - Number(y.key === sel))
    const mirror = base.x * 2 + base.w
    if (medial) art.setAttribute('transform', `matrix(-1 0 0 1 ${mirror} 0)`)
    else art.removeAttribute('transform')
    svg.querySelector('.lab')?.remove()
    sync(items)
    // oddálí pohled, aby pohybující se část zůstala celá vidět
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const it of items) {
      if (!it.fit) continue
      let r: { x: number; y: number; width: number; height: number }
      if (it.box) {
        const xs = it.box.map((p) => p[0]), ys = it.box.map((p) => p[1])
        r = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }
      } else r = nodes.get(it.key)!.el.getBBox()
      if (!r.width) continue
      x0 = Math.min(x0, r.x - 4)
      y0 = Math.min(y0, r.y - 4)
      x1 = Math.max(x1, r.x + r.width + 4)
      y1 = Math.max(y1, r.y + r.height + 4)
    }
    if (medial) [x0, x1] = [mirror - x1, mirror - x0]
    x0 = Math.min(base.x, x0)
    y0 = Math.min(base.y, y0)
    x1 = Math.max(base.x + base.w, x1)
    y1 = Math.max(base.y + base.h, y1)
    fit = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
    tip = S && anchor ? [S, medial ? [mirror - anchor[0], anchor[1]] : anchor] : null
    frame()
    const words = WORDS.filter(([k]) => Math.abs(a[k]) >= 1).map(([k, name, plus, minus]) => `${name}: ${a[k] > 0 ? plus : minus}`)
    onAngles(S?.note && moving ? S.note : words.join(' · '))
  }

  /** nastaví výřez podle přiblížení a umístí do něj popisek (kresbu nepřekresluje) */
  function frame() {
    const r = svg.getBoundingClientRect(), W = r.width || fit.w, H = r.height || fit.h
    let s: number, x: number, y: number
    if (zoom === 1) {
      s = Math.min(W / fit.w, H / fit.h)
      x = fit.x + fit.w / 2 - W / s / 2
      y = fit.y + fit.h / 2 - H / s / 2
    } else {
      s = Math.min(W / base.w, H / base.h) * zoom
      // posunem se nedá odjet mimo kresbu
      const keep = (size: number, lo: number, len: number, c: number) => (size >= len ? lo + len / 2 : clamp(c, lo + size / 2, lo + len - size / 2))
      cx = keep(W / s, base.x, base.w, cx)
      cy = keep(H / s, base.y, base.h, cy)
      x = cx - W / s / 2
      y = cy - H / s / 2
    }
    view = { x, y, w: W / s, h: H / s, s }
    svg.setAttribute('viewBox', `${x} ${y} ${view.w} ${view.h}`)
    svg.querySelector('.lab')?.remove()
    if (tip) label(...tip)
    onZoom(zoom)
  }

  /** bod kresby pod místem na obrazovce */
  function pointAt(x: number, y: number): XY {
    const r = svg.getBoundingClientRect()
    return [view.x + (x - r.left) / view.s, view.y + (y - r.top) / view.s]
  }

  /** přiblíží na z tak, aby bod kresby p zůstal pod místem (x, y) */
  function zoomTo(z: number, [px, py]: XY, x: number, y: number) {
    const r = svg.getBoundingClientRect()
    zoom = z < 1.02 ? 1 : Math.min(MAX_ZOOM, z)
    const s = Math.min(r.width / base.w, r.height / base.h) * zoom
    cx = px - (x - r.left - r.width / 2) / s
    cy = py - (y - r.top - r.height / 2) / s
    frame()
  }

  /** světlý latinský popisek u vybraného svalu; ťuknutím na něj zmizí */
  function label(m: Muscle, [ax, ay]: XY) {
    const { x: vx, y: vy, w: vw, h: vh } = view
    const k = 1 / view.s, fs = 14 * k
    svg.insertAdjacentHTML('beforeend', `<g class="lab"><line stroke="#2f2b27" stroke-width="${k}" opacity=".6" pointer-events="none"/><circle cx="${ax}" cy="${ay}" r="${3 * k}" fill="#fff" stroke="#2f2b27" stroke-width="${k}" pointer-events="none"/><rect rx="${15 * k}" fill="#fff" fill-opacity=".86" stroke="#8d8578" stroke-width="${k}"/><text font-size="${fs}" font-style="italic" fill="#3a352f">${m.lat}</text><text font-size="${fs * 1.25}" fill="#8b8377">×</text></g>`)
    const [ln, , box, text, cross] = Array.from(svg.lastElementChild!.children) as [SVGLineElement, SVGCircleElement, SVGRectElement, SVGTextElement, SVGTextElement]
    const W = text.getComputedTextLength() + 40 * k, H = 30 * k
    // zrcadlení mění jen x, výška svalu pro umístění popisku zůstává
    const bb = svg.querySelector<SVGPathElement>(`.mus[data-id="${m.id}"] .belly`)!.getBBox()
    const up = bb.y - H - 8 * k, down = bb.y + bb.height + 8 * k
    const left = vx + 3 * k, right = vx + vw - W - 3 * k, top = vy + 3 * k, bottom = vy + vh - H - 3 * k
    let bx = Math.max(left, Math.min(right, ax - W / 2))
    let by = up >= top ? up : down <= bottom ? down : top
    // popisek nesmí zakrýt značky začátku a úponu; značky jsou v kresbě, na vnitřní straně zrcadlené
    const marks = Array.from(svg.querySelectorAll<SVGPathElement>('.marks path'), (p) => {
      const r = p.getBBox()
      return { x: medial ? base.x * 2 + base.w - r.x - r.width : r.x, y: r.y, w: r.width, h: r.height }
    })
    const free = (x: number, y: number) => marks.every((r) => x > r.x + r.w + 9 * k || x + W < r.x - 9 * k || y > r.y + r.h + 9 * k || y + H < r.y - 9 * k)
    // když značky stojí hned nad svalem i pod ním, popisek se posune o kus níž, než aby skočil na kraj obrázku
    const place = [by, up, down, down + H, down + 2 * H, top, bottom].flatMap((y) => [bx, left, right].map((x): XY => [x, y]))
      .find(([x, y]) => y >= top && y <= bottom && free(x, y))
    if (place) [bx, by] = place
    const set = (el: Element, o: Record<string, number>) => {
      for (const n in o) el.setAttribute(n, String(o[n]))
    }
    set(box, { x: bx, y: by, width: W, height: H })
    set(text, { x: bx + 12 * k, y: by + H / 2 + fs * 0.33 })
    set(cross, { x: bx + W - 21 * k, y: by + H / 2 + fs * 0.42 })
    set(ln, { x1: ax, y1: ay, x2: bx + W / 2, y2: by < ay ? by + H : by })
  }

  function stop() {
    cancelAnimationFrame(anim)
    clearTimeout(timer)
  }

  function animate(target: number, after?: () => void) {
    stop()
    const from = pose, t0 = performance.now()
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 450)), e = k * k * (3 - 2 * k)
      pose = from + (target - from) * e
      draw()
      if (k < 1) anim = requestAnimationFrame(step)
      else after?.()
    }
    step(t0)
  }

  function select(id: string | null) {
    stop()
    sel = id
    pose = 0
    draw()
    onSelect(id)
  }

  const on = <K extends keyof SVGSVGElementEventMap>(type: K, fn: (e: SVGSVGElementEventMap[K]) => void) =>
    svg.addEventListener(type, fn, { signal: listeners.signal })

  const spread = () => {
    const [p, q] = [...fingers.values()]
    return { d: Math.hypot(p.x - q.x, p.y - q.y) || 1, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
  }
  const grabView = (p: { x: number; y: number }, moved = false): Gesture => ({ kind: 'pan', x: p.x, y: p.y, from: [view.x + view.w / 2, view.y + view.h / 2], moved })

  on('pointerdown', (e) => {
    if (e.button > 0) return
    e.preventDefault()
    svg.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.size > 2) return
    if (fingers.size === 2) {
      // druhý prst: z ťuknutí nebo tažení svalu se stává přibližování, výběr se vrátí
      if (drag?.kind === 'muscle') {
        stop()
        pose = 0
        if (sel !== drag.before) select(drag.before)
        else draw()
      }
      const m = spread()
      drag = { kind: 'pinch', d: m.d, z: zoom, p: pointAt(m.x, m.y) }
      return
    }
    const g = (e.target as Element).closest<SVGGElement>('.mus')
    if (!g) {
      drag = grabView({ x: e.clientX, y: e.clientY })
      return
    }
    const id = g.dataset.id!
    const before = sel, was = id === sel
    if (was) stop()
    else select(id)
    drag = { kind: 'muscle', x: e.clientX, y: e.clientY, was, before, moved: false }
  })
  on('pointermove', (e) => {
    if (!drag || !fingers.has(e.pointerId)) return
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (drag.kind === 'pinch') {
      if (fingers.size > 1) {
        const m = spread()
        zoomTo((drag.z * m.d) / drag.d, drag.p, m.x, m.y)
      }
      return
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, dist = Math.hypot(dx, dy)
    if (dist > 10) drag.moved = true
    if (!drag.moved) return
    if (drag.kind === 'muscle') {
      pose = Math.min(1, dist / 110)
      draw()
    } else if (zoom > 1) {
      cx = drag.from[0] - dx / view.s
      cy = drag.from[1] - dy / view.s
      frame()
    }
  })
  const release = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId) || !drag) return
    if (drag.kind === 'pinch') {
      // zbylý prst dál posouvá
      const [p] = fingers.values()
      if (fingers.size < 2) drag = p ? grabView(p, true) : null
      return
    }
    const g = drag, tap = !g.moved && e.type === 'pointerup'
    drag = null
    if (g.kind === 'muscle') {
      if (g.was && tap) select(null)
      else if (pose) animate(0)
    } else if (tap && sel) select(null)
  }
  on('pointerup', release)
  on('pointercancel', release)
  // Ctrl + kolečko nebo gesto na touchpadu přibližuje, obyčejné kolečko dál posouvá stránku
  svg.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      zoomTo(zoom * Math.exp(-clamp(e.deltaY, -25, 25) / 100), pointAt(e.clientX, e.clientY), e.clientX, e.clientY)
    },
    { passive: false, signal: listeners.signal },
  )

  // popisek se měří v pixelech, po otočení telefonu nebo změně okna ho přepočítat
  window.addEventListener('resize', frame, { signal: listeners.signal })

  return {
    show(next: Selection) {
      const turned = next.medial !== medial || next.region !== region
      if (next.sel !== sel || turned) {
        stop()
        sel = next.sel
        pose = 0
      }
      // po otočení nebo přechodu na jinou oblast začít zase od celého výřezu
      if (turned) zoom = 1
      medial = next.medial
      region = next.region
      att = next.att
      move = next.move
      base = (medial && INSIDE[region]) || BOXES[region]
      removed = next.removed
      draw()
    },
    /** stáhne vybraný sval, chvíli podrží a povolí */
    contract() {
      animate(1, () => {
        timer = window.setTimeout(() => {
          if (drag?.kind !== 'muscle') animate(0)
        }, 900)
      })
    },
    /** tlačítka: + míří na vybraný sval, pokud je vidět; jinak a u − zůstává střed pohledu */
    zoomStep(f: number) {
      const r = svg.getBoundingClientRect(), { x, y, w, h } = view
      const seen = f > 1 && tip && tip[1][0] >= x && tip[1][0] <= x + w && tip[1][1] >= y && tip[1][1] <= y + h
      zoomTo(zoom * f, seen ? tip![1] : [x + w / 2, y + h / 2], r.left + r.width / 2, r.top + r.height / 2)
    },
    resetZoom() {
      zoom = 1
      frame()
    },
    destroy() {
      stop()
      listeners.abort()
      svg.innerHTML = ''
    },
  }
}
