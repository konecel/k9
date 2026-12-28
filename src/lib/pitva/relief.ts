// Plastické kosti. Každý tvar se jednou spočítá jako prostorový: z obrysu se „nafoukne“ vypuklost, přidají
// se hrany a prohlubně, nasvítí se zleva shora a výsledek se uloží jako obrázek. Při pohybu se obrázky jen
// otáčejí, takže se nic nepočítá znovu. Aby se stránka ukázala hned, je nejdřív vidět plochý tvar a obrázky
// se dopočítávají po kouskách na pozadí.

/** útvar na povrchu: uzavřená plocha, nebo čára široká w */
export interface Mark {
  d: string
  w?: number
  /** výška: kladná je hrana, záporná prohlubeň */
  h?: number
  /** měkkost okraje */
  s?: number
  /** ztmavení 0 až 1 */
  k?: number
  /** zprůhlednění 0 až 1 (kde kost plynule přechází v jinou) */
  o?: number
}
export type Material = 'bone' | 'tooth' | 'cart' | 'claw'
export interface Look {
  mat?: Material
  /** menší rozlišení pro to, co je v pozadí */
  res?: number
  /** obrys je čára takto široká, ne vyplněná plocha */
  w?: number
  /** nejvyšší vypuklost; ploché kosti mají málo */
  max?: number
  /** jas celého tvaru (vzadu ležící paprsky tlapy jsou tmavší) */
  tone?: number
  marks?: Mark[]
  /** otvory skrz */
  holes?: string[]
  /** o kolik stupňů se tvar při kreslení otočí, aby světlo šlo pořád zleva shora */
  turn?: number
}

/** elipsa jako cesta, pootočená o r stupňů */
export function ell(x: number, y: number, rx: number, ry: number, r = 0) {
  const c = Math.cos((r * Math.PI) / 180), s = Math.sin((r * Math.PI) / 180), k = .5523
  const at = (u: number, v: number) => `${(x + u * rx * c - v * ry * s).toFixed(1)} ${(y + u * rx * s + v * ry * c).toFixed(1)}`
  return `M${at(1, 0)}C${at(1, k)} ${at(k, 1)} ${at(0, 1)}C${at(-k, 1)} ${at(-1, k)} ${at(-1, 0)}C${at(-1, -k)} ${at(-k, -1)} ${at(0, -1)}C${at(k, -1)} ${at(1, -k)} ${at(1, 0)}Z`
}
/** šev nebo rýha */
export const groove = (d: string, w = 1.2): Mark => ({ d, w, h: -1, s: .5, k: .24 })
/** hrana nebo hřeben */
export const ridge = (d: string, w = 5, h = 2): Mark => ({ d, w, h, s: w * .3 })
/** mělká kloubní jamka (třeba pro žeberní hrbolek) */
export const facet = (x: number, y: number, rx: number, ry: number): Mark => ({ d: ell(x, y, rx, ry), h: -2, s: .9, k: .3 })
/** otvor do nitra kosti */
export const pit = (x: number, y: number, rx: number, ry: number, r = 0): Mark => ({ d: ell(x, y, rx, ry, r), h: -4, s: .7, k: .7 })
/** hrbolek nebo kloubní hlavice */
export const bump = (x: number, y: number, rx: number, ry: number, h = 3, r = 0): Mark => ({ d: ell(x, y, rx, ry, r), h, s: Math.min(rx, ry) * .5 })
/** mělká jáma */
export const dip = (d: string, h = 4, s = 6, k = 0): Mark => ({ d, h: -h, s, k })

/** barva materiálu, teplejší odstín pro skvrny a jak moc se leskne */
const MATERIAL: Record<Material, [number[], number[], number]> = {
  bone: [[224, 214, 191], [196, 178, 140], 34],
  tooth: [[249, 247, 238], [231, 217, 178], 90],
  cart: [[232, 229, 227], [211, 204, 202], 50],
  claw: [[160, 142, 114], [112, 94, 74], 70],
}
/** obrázkových bodů na jednotku kresby; drobné tvary jsou ostřejší, protože na ně se přibližuje */
const scaleFor = (area: number) => (area < 4000 ? 3.6 : 2.6)
const NS = 'http://www.w3.org/2000/svg'
const made = new Map<string, string>()
let store: Element | null = null
let pad: HTMLCanvasElement | null = null

/** kam se ukládají hotové obrázky: skrytý <svg> na konci stránky */
function shelf() {
  if (!store?.isConnected) {
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('width', '0')
    svg.setAttribute('height', '0')
    svg.setAttribute('aria-hidden', 'true')
    svg.style.position = 'absolute'
    store = svg.appendChild(document.createElementNS(NS, 'defs'))
    document.body.appendChild(svg)
    made.clear()
  }
  return store
}

function bounds(paths: string[], grow: number) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const d of paths) {
    const n = d.match(/-?\d*\.?\d+/g)!.map(Number)
    for (let i = 0; i + 1 < n.length; i += 2) {
      x0 = Math.min(x0, n[i])
      x1 = Math.max(x1, n[i])
      y0 = Math.min(y0, n[i + 1])
      y1 = Math.max(y1, n[i + 1])
    }
  }
  return [x0 - grow, y0 - grow, x1 + grow, y1 + grow]
}

/** vykreslí tvary na pomocné plátno a vrátí jejich krytí */
function cover(W: number, H: number, x: number, y: number, S: number, paths: string[], w?: number, holes: string[] = []) {
  pad ??= document.createElement('canvas')
  pad.width = W
  pad.height = H
  const c = pad.getContext('2d', { willReadFrequently: true })!
  c.setTransform(S, 0, 0, S, -x * S, -y * S)
  c.lineCap = c.lineJoin = 'round'
  if (w) c.lineWidth = w
  for (const d of paths) if (w) c.stroke(new Path2D(d))
  else c.fill(new Path2D(d))
  c.globalCompositeOperation = 'destination-out'
  for (const d of holes) c.fill(new Path2D(d))
  const data = c.getImageData(0, 0, W, H).data
  const out = new Float32Array(W * H)
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3] / 255
  return out
}

/** vlákna svalu jako jedno pole se znaménkem: světlá kladná, tmavá záporná */
function strands(W: number, H: number, x: number, y: number, S: number, light: string, dark: string) {
  pad ??= document.createElement('canvas')
  pad.width = W
  pad.height = H
  const c = pad.getContext('2d', { willReadFrequently: true })!
  c.setTransform(S, 0, 0, S, -x * S, -y * S)
  c.lineCap = c.lineJoin = 'round'
  c.globalCompositeOperation = 'lighter'
  for (const [d, color, w] of [[light, '#f00', 1.1], [dark, '#0f0', 1.5]] as const) {
    if (!d) continue
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke(new Path2D(d))
  }
  const data = c.getImageData(0, 0, W, H).data
  const out = new Float32Array(W * H)
  for (let i = 0; i < out.length; i++) out[i] = ((data[i * 4] - data[i * 4 + 1]) * data[i * 4 + 3]) / 65025
  return out
}

/** rozostření (opakovaný průměr ve dvou směrech) */
function blur(a: Float32Array, W: number, H: number, radius: number, times = 3) {
  const r = Math.round(radius)
  if (r < 1) return a
  const t = new Float32Array(a.length)
  const pass = (src: Float32Array, dst: Float32Array, len: number, lines: number, step: number, stride: number) => {
    for (let j = 0; j < lines; j++) {
      const o = j * stride
      let sum = 0
      for (let k = -r; k <= r; k++) sum += src[o + Math.min(len - 1, Math.max(0, k)) * step]
      for (let i = 0; i < len; i++) {
        dst[o + i * step] = sum / (2 * r + 1)
        sum += src[o + Math.min(len - 1, i + r + 1) * step] - src[o + Math.max(0, i - r) * step]
      }
    }
  }
  for (let n = 0; n < times; n++) {
    pass(a, t, W, H, 1, W)
    pass(t, a, H, W, W, 1)
  }
  return a
}

/** poloviční obrázek (průměr čtveřic); na hladké věci stačí a počítá se čtyřikrát rychleji */
function half(a: Float32Array, W: number, H: number) {
  const w = (W + 1) >> 1, h = (H + 1) >> 1, out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const top = 2 * y * W, low = Math.min(H - 1, 2 * y + 1) * W
    for (let x = 0; x < w; x++) {
      const l = 2 * x, r = Math.min(W - 1, 2 * x + 1)
      out[y * w + x] = (a[top + l] + a[top + r] + a[low + l] + a[low + r]) / 4
    }
  }
  return out
}
/** zpět na plnou velikost s plynulým prokládáním */
function double(a: Float32Array, W: number, H: number) {
  const w = (W + 1) >> 1, h = (H + 1) >> 1, out = new Float32Array(W * H)
  for (let y = 0; y < H; y++) {
    const fy = Math.max(0, (y - .5) / 2), y0 = Math.floor(fy), v = fy - y0
    const top = y0 * w, low = Math.min(h - 1, y0 + 1) * w
    for (let x = 0; x < W; x++) {
      const fx = Math.max(0, (x - .5) / 2), x0 = Math.floor(fx), u = fx - x0, x1 = Math.min(w - 1, x0 + 1)
      const p = a[top + x0] + (a[top + x1] - a[top + x0]) * u, q = a[low + x0] + (a[low + x1] - a[low + x0]) * u
      out[y * W + x] = p + (q - p) * v
    }
  }
  return out
}

/** vypuklost: řešení ∇²u = −1 uvnitř obrysu (na okraji nula); √(2u) pak dává kulatý průřez */
function inflate(mask: Float32Array, W: number, H: number) {
  const levels = [{ W, H, inside: Uint8Array.from(mask, (v) => (v > .5 ? 1 : 0)) }]
  while (levels.length < 6) {
    const p = levels[levels.length - 1], w = (p.W + 1) >> 1, h = (p.H + 1) >> 1
    if (w < 10 || h < 10) break
    const inside = new Uint8Array(w * h)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = 2 * y * p.W, b = Math.min(p.H - 1, 2 * y + 1) * p.W, c = 2 * x, d = Math.min(p.W - 1, 2 * x + 1)
        inside[y * w + x] = p.inside[a + c] + p.inside[a + d] + p.inside[b + c] + p.inside[b + d] > 1 ? 1 : 0
      }
    }
    levels.push({ W: w, H: h, inside })
  }
  // od nejhrubší sítě k nejjemnější; každá začíná z výsledku té předchozí
  let u = new Float32Array(0), coarse = 0
  for (let l = levels.length - 1; l >= 0; l--) {
    const { W: w, H: h, inside } = levels[l], next = new Float32Array(w * h), list: number[] = []
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x
        if (!inside[i]) continue
        list.push(i)
        if (coarse) next[i] = u[(y >> 1) * coarse + (x >> 1)]
      }
    }
    const step2 = 4 ** l
    for (let n = coarse ? 16 : 60; n > 0; n--) {
      for (const i of list) next[i] += 1.75 * ((next[i - 1] + next[i + 1] + next[i - w] + next[i + w] + step2) / 4 - next[i])
    }
    u = next
    coarse = w
  }
  return u
}

/** jemná nepravidelnost povrchu: plynule proložená tabulka náhodných čísel 256 × 256 */
let grain: Float32Array | null = null
function noise(x: number, y: number) {
  if (!grain) {
    let seed = 7
    grain = Float32Array.from({ length: 65536 }, () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  }
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v)
  const l = xi & 255, r = (xi + 1) & 255, t = (yi & 255) << 8, b = ((yi + 1) & 255) << 8
  const top = grain[t + l] + (grain[t + r] - grain[t + l]) * su, low = grain[b + l] + (grain[b + r] - grain[b + l]) * su
  return top + (low - top) * sv
}

/** plátno jako PNG; hned potom se uvolní (Safari má na plátna strop paměti) */
function encode(canvas: HTMLCanvasElement) {
  const url = canvas.toDataURL('image/png')
  canvas.width = canvas.height = 0
  return url
}

function render(paths: string[], look: Look) {
  const { w, marks = [], holes, mat = 'bone', tone = 1 } = look
  const [x0, y0, x1, y1] = bounds(paths, (w ?? 0) / 2 + 9)
  const S = scaleFor((x1 - x0) * (y1 - y0)) * (look.res ?? 1)
  const W = Math.ceil((x1 - x0) * S), H = Math.ceil((y1 - y0) * S), N = W * H
  const mask = cover(W, H, x0, y0, S, paths, w, holes)
  const max = (look.max ?? 10) * S
  // vypuklost se řeší v poloviční velikosti (proto 8 = 2 × čtyřnásobek plochy bodu) a pak se proloží
  const hw = (W + 1) >> 1, hh = (H + 1) >> 1
  const height = double(inflate(half(mask, W, H), hw, hh), W, H)
  for (let i = 0; i < N; i++) height[i] = mask[i] && height[i] > 0 ? max * Math.tanh(Math.sqrt(8 * height[i]) / max) : 0
  const dark = new Float32Array(N)
  for (const m of marks) {
    const soft = m.s ?? 1
    const b = bounds([m.d], (m.w ?? 0) / 2 + soft * 2.5 + 1)
    const mx = Math.max(0, Math.floor((b[0] - x0) * S)), my = Math.max(0, Math.floor((b[1] - y0) * S))
    const mw = Math.min(W, Math.ceil((b[2] - x0) * S)) - mx, mh = Math.min(H, Math.ceil((b[3] - y0) * S)) - my
    if (mw <= 0 || mh <= 0) continue
    const a = blur(cover(mw, mh, x0 + mx / S, y0 + my / S, S, [m.d], m.w), mw, mh, soft * S * .6)
    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        const i = (my + y) * W + mx + x, v = a[y * mw + x]
        if (!v) continue
        if (m.h) height[i] += m.h * S * v * mask[i]
        if (m.k) dark[i] = Math.max(dark[i], m.k * v)
        if (m.o) mask[i] *= 1 - m.o * v
      }
    }
  }
  blur(height, W, H, S * .4, 2)
  const around = blur(half(height, W, H), hw, hh, S)
  const shadow = blur(half(mask, W, H), hw, hh, S * .65)
  const sx = Math.round(S * 1.4), sy = Math.round(S * 2.2)

  // světlo zleva shora a zepředu, otočené zpět o natočení tvaru
  const turn = (-(look.turn ?? 0) * Math.PI) / 180, c = Math.cos(turn), s = Math.sin(turn)
  const lx = -.5 * c + .66 * s, ly = -.5 * s - .66 * c, lz = .56
  const hl = Math.hypot(lx, ly, lz + 1), hx = lx / hl, hy = ly / hl, hz = (lz + 1) / hl
  const [base, warm, shine] = MATERIAL[mat]

  const out = document.createElement('canvas')
  out.width = W
  out.height = H
  const ctx = out.getContext('2d')!
  const img = ctx.createImageData(W, H), px = img.data
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x, a = mask[i]
      const under = x >= sx && y >= sy ? .38 * shadow[((y - sy) >> 1) * hw + ((x - sx) >> 1)] * (1 - a) : 0
      const alpha = a * (mat === 'cart' ? .93 : 1) + under
      if (alpha < .004) continue
      let r = 30, g = 23, b = 19
      if (a > 0) {
        const ux = x0 + x / S, uy = y0 + y / S, fine = noise(ux / 1.1, uy / 1.1)
        let nx = (height[x > 0 ? i - 1 : i] - height[x < W - 1 ? i + 1 : i]) / 2 + (noise(ux / 1.6 + 31, uy / 1.6) - .5) * .18
        let ny = (height[y > 0 ? i - W : i] - height[y < H - 1 ? i + W : i]) / 2 + (noise(ux / 1.6, uy / 1.6 + 57) - .5) * .18
        const len = Math.sqrt(nx * nx + ny * ny + 1)
        nx /= len
        ny /= len
        const nz = 1 / len
        const facing = Math.max(0, (nx * lx + ny * ly + nz * lz + .35) / 1.35)
        // v záhybech je tma, v nejhlubších nejvíc
        const crease = 1 - Math.min(.34, Math.max(0, (around[(y >> 1) * hw + (x >> 1)] - height[i]) / (S * 7)))
        const light = (.42 + .74 * facing) * crease * (1 - dark[i]) * tone
        const toward = nx * hx + ny * hy + nz * hz
        const spot = toward > .75 ? Math.pow(toward, shine) * (mat === 'tooth' ? 90 : 34) * (1 - dark[i]) : 0
        // odraz od světlého pozadí na spodních okrajích
        const rim = (1 - nz) * (1 - nz) * Math.max(0, nx * .6 + ny * .8) * 92
        const patch = Math.min(1, Math.max(0, (noise(ux / 8, uy / 8) - .45) * 2)) * .4 + (fine > .8 ? .16 : 0)
        const warmth = Math.max(0, 1 - light)
        r = (base[0] + (warm[0] - base[0]) * patch) * light + spot + rim * .5
        g = (base[1] + (warm[1] - base[1]) * patch) * light * (1 - warmth * .07) + spot + rim * .55
        b = (base[2] + (warm[2] - base[2]) * patch) * light * (1 - warmth * .17) + spot * .9 + rim * .6
      }
      const own = a * (mat === 'cart' ? .93 : 1)
      const j = i * 4
      px[j] = (r * own + 30 * under) / alpha
      px[j + 1] = (g * own + 23 * under) / alpha
      px[j + 2] = (b * own + 19 * under) / alpha
      px[j + 3] = alpha * 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return { url: encode(out), x: x0, y: y0, w: W / S, h: H / S }
}

/** konec svalu, který přechází do šlachy: bod, směr do bříška a délka přechodu */
export interface Tip { x: number; y: number; dx: number; dy: number; len: number }

/** Povrch svalu jako poloprůhledná vrstva, která se položí na jeho barvu: stíny a světla oblého tvaru,
 *  vlákna po délce a béžový přechod do šlachy. Stejný obrázek tak slouží pro všechny barvy. */
function renderMuscle(outline: string, light: string, dark: string, tips: Tip[], S: number, box: number[]) {
  const [x0, y0, x1, y1] = box
  const W = Math.ceil((x1 - x0) * S), H = Math.ceil((y1 - y0) * S), N = W * H
  const mask = cover(W, H, x0, y0, S, [outline])
  const hw = (W + 1) >> 1, hh = (H + 1) >> 1
  const max = 24 * S
  // sval je hladký, takže vypuklost stačí spočítat ve čtvrtinové velikosti (proto 32) a dvakrát proložit
  const qw = (hw + 1) >> 1, qh = (hh + 1) >> 1
  const height = double(double(inflate(half(half(mask, W, H), hw, hh), qw, qh), hw, hh), W, H)
  for (let i = 0; i < N; i++) height[i] = mask[i] && height[i] > 0 ? max * Math.tanh(Math.sqrt(32 * height[i]) / max) : 0
  // světlá vlákna vystupují, tmavá jsou mezi nimi zapuštěná
  blur(height, W, H, 1, 1)
  const fibre = blur(strands(W, H, x0, y0, S, light, dark), W, H, S * .55, 2)
  for (let i = 0; i < N; i++) height[i] += fibre[i] * S * .7 * mask[i]
  const around = blur(half(height, W, H), hw, hh, S * 2, 2)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(W, H), px = img.data
  const lx = -.5, ly = -.66, lz = .56, hl = Math.hypot(lx, ly, lz + 1), hx = lx / hl, hy = ly / hl, hz = (lz + 1) / hl
  const done = new Uint8Array(N)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      if (mask[i] < .5) continue
      const ux = x0 + x / S, uy = y0 + y / S
      let nx = (height[x > 0 ? i - 1 : i] - height[x < W - 1 ? i + 1 : i]) / 2
      let ny = (height[y > 0 ? i - W : i] - height[y < H - 1 ? i + W : i]) / 2
      const len = Math.sqrt(nx * nx + ny * ny + 1)
      nx /= len
      ny /= len
      const facing = Math.max(0, (nx * lx + ny * ly + lz / len + .5) / 1.5)
      const crease = 1 - Math.min(.3, Math.max(0, (around[(y >> 1) * hw + (x >> 1)] - height[i]) / (S * 7)))
      const strand = fibre[i]
      const lit = (.34 + .9 * facing) * crease * (1 + strand * (strand > 0 ? .13 : .2)) * (.95 + noise(ux * .8, uy * .8) * .1) * (.93 + noise(ux / 11, uy / 11) * .14)
      // šlacha: podíl stříbřité bílé u konce svalu, s roztřepeným okrajem
      let tendon = 0
      for (const t of tips) {
        const u = ((ux - t.x) * t.dx + (uy - t.y) * t.dy) / t.len + (noise(ux / 8 + 9, uy / 8) - .5) * .26 + strand * .16
        const v = Math.min(1, Math.max(0, 1 - u))
        tendon = Math.max(tendon, v * v * (3 - 2 * v) * .82)
      }
      // výsledek = barva svalu × keep + add
      let keep: number, r: number, g: number, b: number
      if (lit <= 1) {
        keep = (1 - tendon) * lit
        r = 217 * tendon * lit + 24 * (1 - lit)
        g = 209 * tendon * lit + 3 * (1 - lit)
        b = 202 * tendon * lit + 2 * (1 - lit)
      } else {
        const w = (lit - 1) * .5
        keep = (1 - tendon) * (1 - w)
        r = 217 * tendon * (1 - w) + 255 * w
        g = 209 * tendon * (1 - w) + 205 * w
        b = 202 * tendon * (1 - w) + 185 * w
      }
      const toward = nx * hx + ny * hy + hz / len
      const spot = toward > .8 ? Math.pow(toward, 22) * .16 : 0
      keep *= 1 - spot
      const alpha = 1 - keep, j = i * 4
      done[i] = 1
      if (alpha < .004) continue
      // zaokrouhlené na čtyřky: oko to nepozná a obrázek se sbalí mnohem menší
      px[j] = ((r * (1 - spot) + 255 * spot) / alpha) & 252
      px[j + 1] = ((g * (1 - spot) + 235 * spot) / alpha) & 252
      px[j + 2] = ((b * (1 - spot) + 225 * spot) / alpha) & 252
      px[j + 3] = (alpha * 255 + 2) & 252
    }
  }
  // okraj se po prstencích rozšíří ven průměrem sousedů a stín v něm postupně slábne do čisté barvy,
  // aby po natažení na nový obrys nikde nic nechybělo ani nešrafovalo (přesný tvar dořízne maska)
  const beside = [-1, 1, -W, W]
  const near = (i: number, k: number) => (k === 0 ? i % W > 0 : k === 1 ? i % W < W - 1 : k === 2 ? i >= W : i < N - W)
  let ring: number[] = []
  const reach = (i: number, into: number[]) => {
    for (let k = 0; k < 4; k++) {
      const n = i + beside[k]
      if (near(i, k) && !done[n]) {
        done[n] = 2
        into.push(n)
      }
    }
  }
  for (let i = 0; i < N; i++) if (done[i] === 1) reach(i, ring)
  for (let step = 0; ring.length && step < 16; step++) {
    const next: number[] = []
    for (const i of ring) {
      let n = 0, a = 0, r = 0, g = 0, b = 0
      for (let k = 0; k < 4; k++) {
        const from = (i + beside[k]) * 4
        if (!near(i, k) || done[i + beside[k]] !== 1) continue
        const alpha = px[from + 3]
        n++
        a += alpha
        r += px[from] * alpha
        g += px[from + 1] * alpha
        b += px[from + 2] * alpha
      }
      if (a) {
        px[i * 4] = r / a
        px[i * 4 + 1] = g / a
        px[i * 4 + 2] = b / a
        px[i * 4 + 3] = (a / n) * .9
      }
    }
    for (const i of ring) done[i] = 1
    for (const i of ring) reach(i, next)
    ring = next
  }
  ctx.putImageData(img, 0, 0)
  return { url: encode(canvas), x: x0, y: y0, w: W / S, h: H / S }
}

/** krátký klíč ze zadání tvaru (FNV-1a) */
function key(text: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return `pb-${(h >>> 0).toString(36)}-${text.length.toString(36)}`
}

/** plochá podoba, která je vidět, než se obrázek dopočítá */
const FLAT: Record<Material, string> = { bone: 'url(#pitva-bone)', tooth: '#fffaf0', cart: '#e8e4e2', claw: '#a99c82' }
function flat(paths: string[], { w, mat = 'bone', tone = 1 }: Look) {
  const color = tone < .8 ? '#978d75' : tone < 1 ? '#b4aa91' : FLAT[mat]
  return paths.map((d) => (w ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>` : `<path d="${d}" fill="${color}"/>`)).join('')
}

/** fronta výpočtů: po každém kousku práce se stránka nadechne, ať jde pořád ovládat */
const queue: (() => void)[] = []
/** svaly jdou přednostně: zakrývají většinu kostí */
const first: (() => void)[] = []
let working = false
function work() {
  const from = performance.now()
  while ((first.length || queue.length) && performance.now() - from < 30) (first.shift() ?? queue.shift()!)()
  // počet zbývajících se hodí testům i ladění
  const svg = store?.closest('svg')
  if (first.length || queue.length) {
    svg?.setAttribute('data-pending', String(first.length + queue.length))
    setTimeout(work, 8)
  } else {
    svg?.removeAttribute('data-pending')
    working = false
  }
}
function later(job: () => void, urgent: boolean) {
  const list = urgent ? first : queue
  list.push(job)
  shelf().closest('svg')!.setAttribute('data-pending', String(first.length + queue.length))
  if (working) return
  working = true
  // až po prvním vykreslení stránky
  requestAnimationFrame(() => setTimeout(work))
}

/** Zařadí výpočet obrázku a hned vrátí jeho id; do té doby je pod ním plochá náhrada. Stejné zadání jen jednou. */
function stored(spec: string, [x0, y0, x1, y1]: number[], stand: string, make: () => { url: string; x: number; y: number; w: number; h: number }, urgent = false) {
  shelf()
  let id = made.get(spec)
  if (id) return id
  id = key(spec)
  made.set(spec, id)
  const holder = shelf().appendChild(document.createElementNS(NS, 'g'))
  holder.id = id
  // neviditelný obdélník drží stejný rozsah jako hotový obrázek, takže se výřez po dopočítání nepohne
  holder.innerHTML = stand + `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="none"/>`
  later(() => {
    try {
      const art = make()
      holder.innerHTML = `<image href="${art.url}" x="${art.x}" y="${art.y}" width="${art.w}" height="${art.h}" preserveAspectRatio="none"/>`
    } catch {
      // bez obrázku zůstane náhrada
    }
  }, urgent)
  return id
}

const canDraw = () => typeof document !== 'undefined' && typeof Path2D !== 'undefined'

/** prostorový tvar jako značka SVG; null, když ho tu nelze spočítat (bez prohlížeče nebo plátna) */
export function relief(shape: string | string[], look: Look = {}): string | null {
  if (!canDraw()) return null
  const paths = typeof shape === 'string' ? [shape] : shape
  const rounded = { ...look, turn: Math.round((look.turn ?? 0) / 5) * 5 }
  const id = stored(JSON.stringify([paths, rounded]), bounds(paths, (look.w ?? 0) / 2 + 9), flat(paths, look), () => render(paths, rounded))
  return `<use href="#${id}" pointer-events="none"/>`
}

/** hotový obrázek (kost vykreslená z prostorového modelu) uložený do stejné skrýše; vrací značku, která ho vloží */
export function stamp(id: string, url: string, x: number, y: number, width: number, height: number) {
  if (typeof document !== 'undefined' && !shelf().querySelector(`#${id}`)) {
    const image = shelf().appendChild(document.createElementNS(NS, 'image'))
    for (const [name, value] of Object.entries({ id, href: url, x, y, width, height, preserveAspectRatio: 'none' })) image.setAttribute(name, String(value))
  }
  return `<use href="#${id}" pointer-events="none"/>`
}

/** povrch svalu s klidovým obrysem a vlákny (světlými a tmavými); vrací id obrázku */
export function surface(outline: string, light: string, dark: string, tips: Tip[]): string | null {
  if (!canDraw()) return null
  const box = bounds([outline], 8)
  const S = (box[2] - box[0]) * (box[3] - box[1]) < 2500 ? 2.6 : 1.8
  const strokes = (d: string, color: string, w: number, op: number) => (d ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-opacity="${op}" stroke-linecap="round"/>` : '')
  return stored(JSON.stringify([outline, light, dark, tips]), box, strokes(light, '#ffd5c6', .8, .3) + strokes(dark, '#3d0507', .9, .35),
    () => renderMuscle(outline, light, dark, tips, S, box), true)
}
