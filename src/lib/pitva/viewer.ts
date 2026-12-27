// Ovládání kresby: vykreslení do <svg>, popisek, ťuknutí a tažení prstem, animace stahu.
import { MUSCLES, bones, shape, type Angles, type Muscle, type XY } from './drawing'
import type { Joint } from './muscles'

export interface Selection {
  /** vybraný sval */
  sel: string | null
  /** odpreparované svaly v pořadí, v jakém byly odebrané */
  removed: string[]
}

interface Callbacks {
  onSelect: (id: string | null) => void
  onAngles: (text: string) => void
}

/** barvy: [okraj, světlý pruh, střed, stín] */
const PAL = {
  1: ['#8d2a22', '#cd6254', '#ad443a', '#75201b'],
  2: ['#82261f', '#bd584d', '#9f3d35', '#6b1d19'],
  3: ['#77231f', '#ac4f48', '#903633', '#621a18'],
  sel: ['#c6530f', '#ffab5c', '#f57b20', '#a94206'],
  str: ['#2b579f', '#8ab2f0', '#4b80d7', '#284f8f'],
}

export function createViewer(svg: SVGSVGElement, { onSelect, onAngles }: Callbacks) {
  let sel: string | null = null
  let removed: string[] = []
  let pose = 0
  let anim = 0
  let timer = 0
  let drag: { x: number; y: number; was: boolean; moved: boolean } | null = null
  const listeners = new AbortController()

  function draw() {
    const a: Angles = { hip: 0, stifle: 0, hock: 0 }
    const S = MUSCLES.find((m) => m.id === sel)
    if (S) for (const k of Object.keys(S.act) as Joint[]) a[k] = S.act[k]! * pose
    let h = '', under = '', anchor: XY | null = null
    const vis = MUSCLES.filter((m) => !removed.includes(m.id)).sort((x, y) => y.l - x.l || Number(x.id === sel) - Number(y.id === sel))
    for (const m of vis) {
      const on = m.id === sel
      const q = shape(m, a, on && (m.swell || !Object.keys(m.act).length) ? pose : 0)
      const moving = pose > 0.02, stretched = moving && !on && q.ratio > 1.05
      const c = PAL[on ? 'sel' : stretched ? 'str' : m.l], id = `pitva-${m.id}`
      if (on) anchor = q.c
      const g = `<g class="mus" data-id="${m.id}" opacity="${sel && moving && !on && !stretched ? 0.38 : 1}">
        <linearGradient id="g-${id}" gradientUnits="userSpaceOnUse" x1="${q.g[0]}" y1="${q.g[1]}" x2="${q.g[2]}" y2="${q.g[3]}"><stop offset="0" stop-color="${c[0]}"/><stop offset=".3" stop-color="${c[1]}"/><stop offset=".62" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient>
        <clipPath id="c-${id}"><path d="${q.outline}"/></clipPath>
        ${q.apo ? `<path d="${q.apo}" fill="#dfe9e6" fill-opacity=".3" stroke="#9fb4ae" stroke-width=".8" stroke-opacity=".35" pointer-events="none"/><path d="${q.af}" fill="none" stroke="#f4f8f6" stroke-opacity=".5" stroke-width=".9" stroke-linecap="round" pointer-events="none"/>` : ''}
        ${q.cords.map((t) => `<path d="${t}" fill="#e6eeeb" stroke="#8fa69f" stroke-width=".9" stroke-linejoin="round"/>`).join('')}
        <path d="${q.outline}" transform="translate(2 3)" fill="#2a1009" opacity=".15" pointer-events="none"/>
        <path class="belly" d="${q.outline}" fill="url(#g-${id})" stroke="${on ? '#23201c' : '#571813'}" stroke-width="${on ? 2 : 0.9}" stroke-linejoin="round"/>
        <g fill="none" clip-path="url(#c-${id})" stroke-linecap="round">
          <path d="${q.outline}" stroke="#35090a" stroke-width="7" stroke-opacity=".2"/>
          <path d="${q.light}" stroke="#ffd5c6" stroke-width=".8" stroke-opacity=".36"/>
          <path d="${q.dark}" stroke="#44090a" stroke-width=".9" stroke-opacity=".36"/>
          ${q.sep ? `<path d="${q.sep}" stroke="#3d0c0c" stroke-width="1.5" stroke-opacity=".6"/>` : ''}
          ${q.spear ? `<path d="${q.spear}" fill="#eef3f1" fill-opacity=".62"/>` : ''}
        </g>
        <path d="${q.line}" fill="none" stroke="transparent" stroke-width="14"/>
      </g>`
      if (m.under && !on) under += g
      else h += g
    }
    svg.innerHTML = bones(a, under) + h
    // oddálí pohled, aby pohybující se noha zůstala celá vidět
    const r = svg.getBBox()
    const x0 = Math.min(62, r.x - 4), x1 = Math.max(496, r.x + r.width + 4)
    const y0 = Math.min(46, r.y - 4), y1 = Math.max(720, r.y + r.height + 4)
    svg.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`)
    if (S && anchor) label(S, anchor, x0, y0, x1 - x0, y1 - y0)
    const word = (k: Joint, name: string, flex: number) => (Math.abs(a[k]) < 1 ? null : `${name}: ${a[k] * flex > 0 ? 'ohnutí' : 'natažení'}`)
    onAngles(S?.note && pose > 0.02 ? S.note : [word('hip', 'Kyčel', 1), word('stifle', 'Koleno', -1), word('hock', 'Hlezno', 1)].filter(Boolean).join(' · '))
  }

  /** světlý latinský popisek u vybraného svalu; ťuknutím na něj zmizí */
  function label(m: Muscle, [ax, ay]: XY, vx: number, vy: number, vw: number, vh: number) {
    const r = svg.getBoundingClientRect()
    const k = Math.max(vw / (r.width || vw), vh / (r.height || vh)), fs = 14 * k
    svg.insertAdjacentHTML('beforeend', `<g class="lab"><line stroke="#8b8377" stroke-width="${k}" opacity=".6"/><circle cx="${ax}" cy="${ay}" r="${2.5 * k}" fill="#3a352f" opacity=".6"/><rect rx="${15 * k}" fill="#fff" fill-opacity=".72" stroke="#cfc6b6" stroke-width="${k}"/><text font-size="${fs}" font-style="italic" fill="#3a352f">${m.lat}</text><text font-size="${fs * 1.25}" fill="#8b8377">×</text></g>`)
    const [ln, , box, text, cross] = Array.from(svg.lastElementChild!.children) as [SVGLineElement, SVGCircleElement, SVGRectElement, SVGTextElement, SVGTextElement]
    const W = text.getComputedTextLength() + 40 * k, H = 30 * k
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

  on('pointerdown', (e) => {
    const g = (e.target as Element).closest<SVGGElement>('.mus')
    if (!g) {
      if (sel) select(null)
      return
    }
    e.preventDefault()
    const id = g.dataset.id!
    const was = id === sel
    if (was) stop()
    else select(id)
    drag = { x: e.clientX, y: e.clientY, was, moved: false }
    svg.setPointerCapture(e.pointerId)
  })
  on('pointermove', (e) => {
    if (!drag) return
    const dist = Math.hypot(e.clientX - drag.x, e.clientY - drag.y)
    if (dist > 10) drag.moved = true
    if (drag.moved) {
      pose = Math.min(1, dist / 110)
      draw()
    }
  })
  const release = (e: PointerEvent) => {
    if (!drag) return
    const { was, moved } = drag
    drag = null
    if (was && !moved && e.type === 'pointerup') select(null)
    else if (pose) animate(0)
  }
  on('pointerup', release)
  on('pointercancel', release)

  // popisek se měří v pixelech, po otočení telefonu nebo změně okna ho přepočítat
  window.addEventListener('resize', () => draw(), { signal: listeners.signal })

  return {
    show(next: Selection) {
      if (next.sel !== sel) {
        stop()
        sel = next.sel
        pose = 0
      }
      removed = next.removed
      draw()
    },
    /** stáhne vybraný sval, chvíli podrží a povolí */
    contract() {
      animate(1, () => {
        timer = window.setTimeout(() => {
          if (!drag) animate(0)
        }, 900)
      })
    },
    destroy() {
      stop()
      listeners.abort()
      svg.innerHTML = ''
    },
  }
}
