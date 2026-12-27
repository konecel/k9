// Převod z kresby, ve které jsou zapsané kosti, svaly a úpony, do postoje podle předlohy
// (vykročený pes z boku). Každá tuhá kost se jen otočí, posune a natáhne; hrudník, krk, pánev a ocas
// se plynule deformují podle dvojic bodů "kde to bylo → kde to má být". Protože stejný převod dostanou
// kosti i body svalů, sedí na sobě dál.

type XY = [number, number]
/** matice SVG: x' = a·x + c·y + e, y' = b·x + d·y + f */
type Matrix = [number, number, number, number, number, number]

const smooth = (v: number) => {
  const n = Math.min(1, Math.max(0, v))
  return n * n * (3 - 2 * n)
}
export const mul = ([a, b, c, d, e, f]: Matrix, [x, y]: XY): XY => [a * x + c * y + e, b * x + d * y + f]
const chain = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
]
/** otočení po směru hodin kolem bodu, se zvětšením */
function turned(deg: number, [cx, cy]: XY, k = 1): Matrix {
  const r = (deg * Math.PI) / 180, c = Math.cos(r) * k, s = Math.sin(r) * k
  return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy]
}
/** kost: osa A→B přejde na A2→B2, do šířky se škáluje k-krát */
function bone(A: XY, B: XY, A2: XY, B2: XY, k = 1): Matrix {
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uy = (B[1] - A[1]) / l
  const l2 = Math.hypot(B2[0] - A2[0], B2[1] - A2[1]), vx = (B2[0] - A2[0]) / l2, vy = (B2[1] - A2[1]) / l2
  const s = l2 / l
  // nejdřív do souřadnic podél kosti a napříč, pak zpět podél nové osy
  const a = vx * ux * s + vy * uy * k, b = vy * ux * s - vx * uy * k, c = vx * uy * s - vy * ux * k, d = vy * uy * s + vx * ux * k
  return [a, b, c, d, A2[0] - a * A[0] - c * A[1], A2[1] - b * A[0] - d * A[1]]
}

/** plynulá deformace (thin-plate spline): dvojice [starý x, y, nový x, y] sedí přesně, mezi nimi hladce */
function spline(pairs: [number, number, number, number][]) {
  const n = pairs.length, U = (r2: number) => (r2 > 1e-9 ? (r2 * Math.log(r2)) / 2 : 0)
  const A = Array.from({ length: n + 3 }, () => new Array<number>(n + 5).fill(0))
  pairs.forEach(([x, y, X, Y], i) => {
    pairs.forEach(([p, q], j) => (A[i][j] = U((x - p) ** 2 + (y - q) ** 2)))
    ;[1, x, y].forEach((v, k) => {
      A[i][n + k] = v
      A[n + k][i] = v
    })
    A[i][n + 3] = X - x
    A[i][n + 4] = Y - y
  })
  for (let c = 0; c < n + 3; c++) {
    let p = c
    for (let r = c + 1; r < n + 3; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]
    for (let r = 0; r < n + 3; r++) {
      const f = r === c ? 0 : A[r][c] / A[c][c]
      if (f) for (let k = c; k < n + 5; k++) A[r][k] -= f * A[c][k]
    }
  }
  const W = A.map((row, i) => [row[n + 3] / row[i], row[n + 4] / row[i]])
  return (x: number, y: number): XY => {
    const out: XY = [x + W[n][0] + W[n + 1][0] * x + W[n + 2][0] * y, y + W[n][1] + W[n + 1][1] * x + W[n + 2][1] * y]
    pairs.forEach(([p, q], i) => {
      const u = U((x - p) ** 2 + (y - q) ** 2)
      out[0] += W[i][0] * u
      out[1] += W[i][1] * u
    })
    return out
  }
}

// ---------- úpravy v původní kresbě ----------
/** klenutá mozkovna se zlomem nad nosem: kam se zvedne bod hlavy nad lícním obloukem */
const dome = (x: number, y: number) => y - 30 * smooth((x + 712) / 150) * Math.min(1, Math.max(0, (40 - y) / 58))

/** srovnaný krk: obratle a svaly pod nimi uprostřed posunuté ke hřbetu, hřbetní obrys zůstává */
function lift(x: number, y: number): XY {
  const ax = -128, ay = -132, L = Math.hypot(ax, ay), dx = x + 350, dy = y - 168
  const u = (dx * ax + dy * ay) / (L * L), above = (dy * ax - dx * ay) / L
  const s = u > 0 && u < 1 ? (26 * Math.sin(Math.PI * u) * (1 - smooth(above / 50))) / L : 0
  return [x - s * ay, y + s * ax]
}

// ---------- kam co patří ----------
/** hlava: zdvižená v krku a sklopená v týle, o něco vyšší (hlubší čenich, klenba) a posunutá */
export const HEAD: Matrix = chain([0.975, 0, 0, 1.055, -432 * 0.025 + 5, 80 * 0.055 - 1], chain(turned(12, [-350, 168]), turned(-14, [-478, 36])))
/** dolní čelist je nakreslená o 7° pootevřená; v klidu má zůstat jen lehce otevřená */
export const JAW_OPEN = -2
const JAW: Matrix = chain(HEAD, turned(7 + JAW_OPEN, [-505, 50]))

/** tuhé kosti končetin */
export const LIMB = {
  s: bone([-193, 100], [-262, 252], [-189, 96], [-269, 233], 0.76),
  h: bone([-270, 255], [-150, 398], [-274, 247], [-216, 398], 0.92),
  r: bone([-150, 398], [-160, 595], [-216, 398], [-262, 613], 0.95),
  c: bone([-160, 595], [-212, 700], [-262, 613], [-340, 728]),
  f: bone([298, 178], [248, 362], [343, 207], [333, 398], 0.95),
  t: bone([248, 362], [366, 522], [333, 398], [458, 586], 0.95),
  m: bone([366, 522], [353, 660], [458, 586], [466, 708]),
}

/** pánev: lopata kyčelní je strmější a kratší, sedací kost míří skoro vodorovně */
const ILIUM = bone([191, 110], [298, 178], [274, 110], [343, 207], 1.05)
const ISCHIUM = bone([298, 178], [411, 207], [343, 207], [411, 215], 0.85)
/** pánevní kost má širokou zaoblenou lopatu, užší tělo a delší sedací kost s hrbolem; body svalů a úponů
 *  na ní zapsané se posunou s ní (řádky [x, y v původní kresbě, nový x, y v postoji]); kloubní jamka se nehýbe */
const HIP_SHAPE = spline([
  // lopata kyčelní kosti: hrbol křížový, hřeben a hrbol kyčelní
  [214, 88, 276, 93], [188, 104, 247, 101], [188, 118, 235, 118], [202, 141, 243, 144], [240, 100, 310, 111], [219, 120, 283, 119],
  // tělo kyčelní kosti a velký sedací zářez
  [238, 156, 281, 167], [266, 130, 320, 141], [275, 204, 315, 217],
  // kloubní jamka
  [298, 178, 343, 207],
  // sedací trn, malý zářez a sedací hrbol
  [297, 146, 340, 165], [321, 150, 356, 176], [356, 176, 386, 190], [395, 190, 412, 190], [411, 207, 423, 206], [390, 221, 396, 224],
  // stydká kost, spona a ucpaný otvor
  [303, 230, 333, 242], [340, 235, 366, 245], [315, 203, 358, 224], [346, 189, 374, 217], [365, 217, 386, 228], [334, 230, 368, 235],
])
/** obrys původní pánevní kosti, zjednodušený na mnohoúhelník */
const OLD_HIP = [[214, 88], [188, 104], [188, 118], [202, 141], [238, 156], [262, 176], [275, 204], [290, 228], [303, 230], [340, 235], [390, 221], [411, 207], [395, 190], [370, 185], [342, 166], [321, 150], [297, 146], [266, 130], [240, 100]]
/** pánev bez nového tvaru kosti */
function pelvisBase(x: number, y: number): XY {
  const w = smooth((x - 268) / 60), [a, b] = [mul(ILIUM, [x, y]), mul(ISCHIUM, [x, y])]
  // měkké body třísla (břišní svaly pod a před kyčelní kostí) se posunou k přesunuté stydké kosti
  const belly = smooth((y - 188) / 30) * smooth((262 - x) / 50)
  return [a[0] + w * (b[0] - a[0]) + 34 * belly, a[1] + w * (b[1] - a[1]) + 6 * belly]
}
function pelvis(x: number, y: number): XY {
  const [X, Y] = pelvisBase(x, y)
  // hřeben lopaty se posouvá nejvíc, svaly před ním proto doznívají na delší vzdálenosti, ať se nezlomí;
  // bod mimo kost se posune jako nejbližší bod kosti, jen slaběji
  const [k, qx, qy] = onBone(OLD_HIP, x, y, 24 + Math.min(16, Math.max(0, 232 - x)))
  if (!k) return [X, Y]
  const [nx, ny] = HIP_SHAPE(qx, qy), [ox, oy] = pelvisBase(qx, qy)
  return [X + (nx - ox) * k, Y + (ny - oy) * k]
}

/** váha bodu na kosti (uvnitř obrysu 1, do vzdálenosti `reach` od něj plynule klesá k 0) a nejbližší bod kosti */
function onBone(outline: number[][], x: number, y: number, reach = 24): [number, number, number] {
  let inside = false, near = Infinity, qx = x, qy = y
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length]
    if (ay > y !== by > y && x < ax + (y - ay) / (by - ay) * (bx - ax)) inside = !inside
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
    const px = ax + t * (bx - ax), py = ay + t * (by - ay), dist = Math.hypot(x - px, y - py)
    if (dist < near) [near, qx, qy] = [dist, px, py]
  })
  const k = inside ? 1 : Math.max(0, 1 - near / reach)
  return [k * k * (3 - 2 * k), inside ? x : qx, inside ? y : qy]
}

/** hladká křivka daná body (monotónní kubická interpolace), za krajními body pokračuje rovně */
function smoothLine(xs: number[], ys: number[]) {
  const n = xs.length, h = xs.slice(1).map((x, i) => x - xs[i]), d = h.map((v, i) => (ys[i + 1] - ys[i]) / v)
  const m = xs.map((_, i) => {
    if (!i) return d[0]
    if (i === n - 1) return d[n - 2]
    if (d[i - 1] * d[i] <= 0) return 0
    const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]
    return (a + b) / (a / d[i - 1] + b / d[i])
  })
  return (x: number) => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0])
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1])
    let i = 0
    while (x > xs[i + 1]) i++
    const t = (x - xs[i]) / h[i], u = 1 - t
    return u * u * (1 + 2 * t) * ys[i] + t * t * (3 - 2 * t) * ys[i + 1] + h[i] * t * u * (u * m[i] - t * m[i + 1])
  }
}
/** okraj trupu: řádky [starý x, starý y, nový x, nový y] seřazené podle starého x */
function edge(rows: [number, number, number, number][]) {
  const xs = rows.map((r) => r[0]), [y, X, Y] = [1, 2, 3].map((k) => smoothLine(xs, rows.map((r) => r[k])))
  return (x: number) => ({ y: y(x), X: X(x), Y: Y(x) })
}

/** hrudník a bedra: hřbet níž, hrudník mělčí a žebra dál dozadu. Každý bod si nese,
 *  jak hluboko je mezi páteří a spodním obrysem, takže se žebra ani svaly nezvlní. */
const BACK = edge([
  [-420, 170, -326, 190], [-344, 160, -248, 182], [-306, 136, -209, 170], [-262, 120, -169, 161], [-213, 112, -129, 154], [-160, 110, -89, 149],
  [-105, 112, -49, 145], [-49, 113, -9, 141], [22, 111, 52, 139], [96, 113, 118, 137], [170, 122, 186, 137], [204, 130, 220, 139], [292, 135, 312, 133], [420, 135, 440, 133],
])
const BELLY = edge([
  [-420, 232, -336, 246], [-336, 270, -266, 282], [-306, 310, -245, 310], [-262, 358, -210, 338], [-215, 389, -170, 356], [-150, 408, -112, 362],
  [-94, 422, -66, 366], [-40, 378, 42, 346], [20, 306, 124, 276], [70, 263, 144, 250], [112, 238, 174, 232], [200, 222, 248, 222], [420, 230, 440, 230],
])
function trunk(x: number, y: number): XY {
  const top = BACK(x), low = BELLY(x), v = (y - top.y) / (low.y - top.y)
  // nad páteří (trny) a pod břichem se vzdálenost jen lehce zkrátí
  if (v <= 0) return [top.X, top.Y + (y - top.y) * 0.85]
  if (v >= 1) return [low.X, low.Y + (y - low.y) * 0.85]
  return [top.X + v * (low.X - top.X), top.Y + v * (low.Y - top.Y)]
}

/** krk: rovná šikmá řada obratlů od lopatky k týlu (body po srovnání krku funkcí lift) */
const neck = spline(
  ([
    // obratle od 7. k 1.
    [-360, 171, -283, 160], [-382, 163, -301, 139], [-402, 147, -321, 117], [-420, 125, -340, 93], [-436, 101, -360, 68], [-452, 73, -389, 34], [-468, 45, -421, 9],
  ] as const)
    .map(([x, y, X, Y]) => [...lift(x, y), X, Y] as [number, number, number, number])
    .concat([
      // týl, hřbetní obrys krku, hrdlo a hrtan, přechod na hrudník
      [-478, 36, -442, 16], [-446, 8, -402, -16], [-418, 38, -370, 6], [-384, 58, -336, 40], [-498, 159, -470, 122], [-449, 216, -398, 178], [-394, 268, -330, 232],
      [-350, 168, -276, 164], [-344, 80, -250, 112], [...lift(-486, 128), -446, 80],
    ]),
)

const tail = spline([[310, 138, 330, 126], [376, 148, 388, 151], [440, 185, 444, 195], [466, 262, 468, 266], [482, 420, 481, 420], [514, 508, 515, 513], [200, 138, 216, 141], [330, 260, 335, 260]])

/** lopatka má užší krček, klenutější horní okraj a rovnější přední okraj než původní kresba:
 *  body svalů a úponů zapsané na staré kosti se posunou s ní (řádky [starý x, y, nový x, y]) */
const RESHAPE = spline([
  // obvod lopatky od jamky po předním, horním a zadním okraji
  [-262, 254, -262, 253], [-280, 238, -282, 235], [-284, 210, -273, 217], [-294, 170, -270, 182], [-290, 134, -260, 140],
  [-262, 96, -236, 113], [-216, 92, -208, 104], [-168, 104, -169, 119], [-131, 134, -146, 159], [-160, 162, -171, 183],
  [-200, 200, -210, 209], [-238, 238, -238, 236],
  // hřeben, nadpažek a střed otáčení zůstávají
  [-256, 232, -259, 236], [-228, 172, -232, 182], [-190, 98, -200, 117], [-195, 135, -204, 152],
])
/** obrys původní lopatky, zjednodušený na mnohoúhelník */
const OLD_BLADE = [[-272, 246], [-284, 208], [-294, 170], [-288, 134], [-262, 96], [-215, 92], [-166, 104], [-131, 134], [-182, 182], [-240, 240], [-262, 264]]
/** posun platí na kosti a do vzdálenosti 24 od ní postupně slábne, body dál (krk, hřbet) zůstávají */
function onBlade(x: number, y: number): [number, number] {
  const [w] = onBone(OLD_BLADE, x, y)
  if (!w) return [x, y]
  const [nx, ny] = RESHAPE(x, y)
  return [x + (nx - x) * w, y + (ny - y) * w]
}

const byMatrix = (m: Matrix) => (x: number, y: number) => mul(m, [x, y])
const FIT = {
  x: trunk, y: trunk, p: pelvis, q: tail,
  n: (x: number, y: number) => neck(...lift(x, y)),
  d: (x: number, y: number) => mul(HEAD, [x, dome(x, y)]),
  j: byMatrix(JAW),
  s: (x: number, y: number) => mul(LIMB.s, onBlade(x, y)), h: byMatrix(LIMB.h), r: byMatrix(LIMB.r), c: byMatrix(LIMB.c),
  f: byMatrix(LIMB.f), k: byMatrix(LIMB.f), t: byMatrix(LIMB.t), m: byMatrix(LIMB.m),
}

/** kam patří bod původní kresby, který drží s daným úsekem těla */
export const fit = (seg: keyof typeof FIT, x: number, y: number): XY => FIT[seg](x, y)

/** matice jako atribut transform */
export const matrix = (m: Matrix) => `matrix(${m.map((v) => v.toFixed(5)).join(' ')})`
