// Ovládání kresby: vykreslení do <svg>, popisek, ťuknutí a tažení prstem, animace stahu.
import { MUSCLES, bones, shape, type Angles, type Muscle, type XY } from './drawing'
import type { Joint } from './muscles'
import { depth, shown, type Selection } from './state'

interface Callbacks {
  onSelect: (id: string | null) => void
  onAngles: (text: string) => void
  onZoom: (zoom: number) => void
}

export const MAX_ZOOM = 6
/** výřez celé nohy v klidu; při přiblížení se měří od něj */
const BASE = { x: 62, y: 46, w: 434, h: 674 }
type Box = typeof BASE
/** pohled zevnitř je zrcadlový: x' = MIRROR - x */
const MIRROR = BASE.x * 2 + BASE.w
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** jeden prst: ťuknutí a tažení svalu, na volném místě posun; dva prsty: přiblížení a posun */
type Gesture =
  | { kind: 'muscle'; x: number; y: number; was: boolean; before: string | null; moved: boolean }
  | { kind: 'pan'; x: number; y: number; from: XY; moved: boolean }
  | { kind: 'pinch'; d: number; z: number; p: XY }

/** barvy: [okraj, světlý pruh, střed, stín] */
const PAL = {
  1: ['#8d2a22', '#cd6254', '#ad443a', '#75201b'],
  2: ['#82261f', '#bd584d', '#9f3d35', '#6b1d19'],
  3: ['#77231f', '#ac4f48', '#903633', '#621a18'],
  sel: ['#c6530f', '#ffab5c', '#f57b20', '#a94206'],
  str: ['#2b579f', '#8ab2f0', '#4b80d7', '#284f8f'],
}

export function createViewer(svg: SVGSVGElement, { onSelect, onAngles, onZoom }: Callbacks) {
  let sel: string | null = null
  let removed: string[] = []
  let medial = false
  let pose = 0
  let anim = 0
  let timer = 0
  let drag: Gesture | null = null
  const fingers = new Map<number, { x: number; y: number }>()
  let zoom = 1
  let cx = 0
  let cy = 0
  let fit: Box = BASE
  let view = { ...BASE, s: 1 }
  let tip: [Muscle, XY] | null = null
  const listeners = new AbortController()

  /** jedno bříško: povázka, šlachy, obrys a vlákna */
  function belly(q: ReturnType<typeof shape>, id: string, c: string[], on: boolean) {
    return `<linearGradient id="g-${id}" gradientUnits="userSpaceOnUse" x1="${q.g[0]}" y1="${q.g[1]}" x2="${q.g[2]}" y2="${q.g[3]}"><stop offset="0" stop-color="${c[0]}"/><stop offset=".3" stop-color="${c[1]}"/><stop offset=".62" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>
        <clipPath id="c-${id}"><path d="${q.outline}"/></clipPath>
        ${q.apo ? `<path d="${q.apo}" fill="#faf5e9" fill-opacity=".95" stroke="#c3b393" stroke-width=".9" stroke-opacity=".3" pointer-events="none"/><path d="${q.af}" fill="none" stroke="#c9b99a" stroke-opacity=".75" stroke-width=".9" stroke-linecap="round" pointer-events="none"/>` : ''}
        ${q.cords.map((t) => `<path d="${t}" fill="#e6eeeb" stroke="#8fa69f" stroke-width=".9" stroke-linejoin="round"/>`).join('')}
        <path d="${q.outline}" transform="translate(2 3)" fill="#2a1009" opacity=".15" pointer-events="none"/>
        <path class="belly" d="${q.outline}" fill="url(#g-${id})" stroke="${on ? '#23201c' : '#571813'}" stroke-width="${on ? 1.8 : 0.9}" stroke-linejoin="round"${on ? ' vector-effect="non-scaling-stroke"' : ''}/>
        <g fill="none" clip-path="url(#c-${id})" stroke-linecap="round">
          <path d="${q.outline}" stroke="#35090a" stroke-width="7" stroke-opacity=".2"/>
          <path d="${q.light}" stroke="#ffd5c6" stroke-width=".8" stroke-opacity=".36"/>
          <path d="${q.dark}" stroke="#44090a" stroke-width=".9" stroke-opacity=".36"/>
          ${q.sep ? `<path d="${q.sep}" stroke="#3d0c0c" stroke-width="1.5" stroke-opacity=".6"/>` : ''}
          ${q.spear ? `<path d="${q.spear}" fill="#eef3f1" fill-opacity=".62"/>` : ''}
        </g>
        <path d="${q.line}" fill="none" stroke="transparent" stroke-width="14"/>`
  }

  function draw() {
    const a: Angles = { hip: 0, stifle: 0, hock: 0 }
    const S = MUSCLES.find((m) => m.id === sel)
    if (S) for (const k of Object.keys(S.act) as Joint[]) a[k] = S.act[k]! * pose
    let h = '', under = '', anchor: XY | null = null
    const vis = MUSCLES.filter((m) => shown(m, medial) && !removed.includes(m.id))
      .sort((x, y) => depth(y, medial) - depth(x, medial) || Number(x.id === sel) - Number(y.id === sel))
    for (const m of vis) {
      const on = m.id === sel
      const moving = pose > 0.02
      const main = (medial && m.inner) || m
      const bellies = main.also ? [main, main.also] : [main]
      const drawn = bellies.map((g) => shape(g, a, on && (g.swell || !Object.keys(g.act).length) ? pose : 0))
      const stretched = moving && !on && drawn[0].ratio > 1.05
      const c = PAL[on ? 'sel' : stretched ? 'str' : (depth(m, medial) as 1 | 2 | 3)]
      if (on) anchor = drawn[0].c
      const g = `<g class="mus" data-id="${m.id}" opacity="${sel && moving && !on && !stretched ? 0.38 : 1}">${drawn
        .map((q, i) => belly(q, i ? `pitva-${m.id}-${i}` : `pitva-${m.id}`, c, on))
        .join('')}</g>`
      if (m.under && !on && !medial) under += g
      else h += g
    }
    const art = bones(a, under, medial) + h
    svg.innerHTML = medial ? `<g transform="matrix(-1 0 0 1 ${MIRROR} 0)">${art}</g>` : art
    // oddálí pohled, aby pohybující se noha zůstala celá vidět
    const r = svg.getBBox()
    const x0 = Math.min(BASE.x, r.x - 4), x1 = Math.max(BASE.x + BASE.w, r.x + r.width + 4)
    const y0 = Math.min(BASE.y, r.y - 4), y1 = Math.max(BASE.y + BASE.h, r.y + r.height + 4)
    fit = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
    tip = S && anchor ? [S, medial ? [MIRROR - anchor[0], anchor[1]] : anchor] : null
    frame()
    const word = (k: Joint, name: string, flex: number) => (Math.abs(a[k]) < 1 ? null : `${name}: ${a[k] * flex > 0 ? 'ohnutí' : 'natažení'}`)
    onAngles(S?.note && pose > 0.02 ? S.note : [word('hip', 'Kyčel', 1), word('stifle', 'Koleno', -1), word('hock', 'Hlezno', 1)].filter(Boolean).join(' · '))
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
      s = Math.min(W / BASE.w, H / BASE.h) * zoom
      // posunem se nedá odjet mimo kresbu
      const keep = (size: number, lo: number, len: number, c: number) => (size >= len ? lo + len / 2 : clamp(c, lo + size / 2, lo + len - size / 2))
      cx = keep(W / s, BASE.x, BASE.w, cx)
      cy = keep(H / s, BASE.y, BASE.h, cy)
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
    const s = Math.min(r.width / BASE.w, r.height / BASE.h) * zoom
    cx = px - (x - r.left - r.width / 2) / s
    cy = py - (y - r.top - r.height / 2) / s
    frame()
  }

  /** světlý latinský popisek u vybraného svalu; ťuknutím na něj zmizí */
  function label(m: Muscle, [ax, ay]: XY) {
    const { x: vx, y: vy, w: vw, h: vh } = view
    const k = 1 / view.s, fs = 14 * k
    svg.insertAdjacentHTML('beforeend', `<g class="lab"><line stroke="#8b8377" stroke-width="${k}" opacity=".6" pointer-events="none"/><circle cx="${ax}" cy="${ay}" r="${2.5 * k}" fill="#3a352f" opacity=".6" pointer-events="none"/><rect rx="${15 * k}" fill="#fff" fill-opacity=".72" stroke="#cfc6b6" stroke-width="${k}"/><text font-size="${fs}" font-style="italic" fill="#3a352f">${m.lat}</text><text font-size="${fs * 1.25}" fill="#8b8377">×</text></g>`)
    const [ln, , box, text, cross] = Array.from(svg.lastElementChild!.children) as [SVGLineElement, SVGCircleElement, SVGRectElement, SVGTextElement, SVGTextElement]
    const W = text.getComputedTextLength() + 40 * k, H = 30 * k
    // zrcadlení mění jen x, výška svalu pro umístění popisku zůstává
    const bb = svg.querySelector<SVGPathElement>(`.mus[data-id="${m.id}"] .belly`)!.getBBox()
    const up = bb.y - H - 8 * k, down = bb.y + bb.height + 8 * k
    const bx = Math.max(vx + 3 * k, Math.min(vx + vw - W - 3 * k, ax - W / 2))
    const by = up >= vy + 3 * k ? up : down + H <= vy + vh - 3 * k ? down : vy + 3 * k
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
      if (next.sel !== sel || next.medial !== medial) {
        stop()
        sel = next.sel
        pose = 0
      }
      // po otočení na druhou stranu začít zase od celé nohy
      if (next.medial !== medial) zoom = 1
      medial = next.medial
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
