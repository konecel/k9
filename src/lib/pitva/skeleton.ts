// Kostra a obrys psa jako SVG, po vrstvách: svaly se kreslí mezi ně.
import { DEWCLAW, FORE_RAYS, HEAD as SKULL, HIND_RAYS, JAW_OPEN, LIMB, fit, matrix, type Ray } from './pose'
import { bump, dip, ell, facet, groove, pit, relief, ridge, type Look } from './relief'
import { J, L, P, REST, backShare, curve, d, neckShare, tr, type Angles, type Seg, type XY, hipShift } from './rig'

export interface Layer {
  key: string
  /** pořadí mezi svaly: vyšší číslo je blíž k divákovi */
  z: number
  html: string
  /** patří do výřezu, i když se pohne ven */
  fit?: boolean
}
export type View = 'all' | 'hl' | 'tr' | 'hk' | 'pk'

const EDGE = '#7b7466'
/** o kolik stupňů je natočená právě kreslená skupina; o tolik se zpět otočí světlo */
let turnNow = 0
/** ztmavení právě kreslených kostí (odvrácené končetiny) */
let toneNow = 1
const turned = (deg: number, draw: () => string) => {
  const before = turnNow
  turnNow = deg
  const out = draw()
  turnNow = before
  return out
}
/** natočení, které do kreslení vnáší matice */
const rot = ([a, b]: number[]) => (Math.atan2(b, a) * 180) / Math.PI
/** kost nebo chrupavka: plastický obrázek a přes něj tenká ostrá hrana, která zároveň chytá ťuknutí */
function B(shape: string | string[], look: Look = {}, edge = typeof shape === 'string' && !look.w ? shape : '') {
  const art = relief(shape, { turn: turnNow, ...look, tone: (look.tone ?? 1) * toneNow, res: toneNow < 1 ? .65 : 1 })
  if (art) return art + (edge ? `<path d="${edge}" fill="transparent" stroke="#453822" stroke-width=".7" stroke-opacity=".34"/>` : '')
  // bez plátna (mimo prohlížeč) aspoň ploché tvary
  return [shape].flat().map((p) => `<path d="${p}" fill="${look.w ? 'none' : 'url(#pitva-bone)'}" stroke="${EDGE}" stroke-width="${look.w ?? 1.2}" stroke-linejoin="round"/>`).join('')
}
const line = (path: string, col = '#948b77', w = 1.1, op = .85, dx = 0, dy = 0) => `<path d="${path}"${dx || dy ? ` transform="translate(${dx} ${dy})"` : ''} fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`
/** oblá tyčka, která se smí ohýbat (žebro, vaz): stín, tmavý okraj a světlejší proužky posunuté ke světlu */
const rod = (path: string, w: number, [edge, mid, light, shine]: string[]) =>
  line(path, '#1e1813', w, .26, 1.6, 2.6) + line(path, edge, w, 1) + line(path, mid, w * .74, 1, -.35, -.45)
  + line(path, light, w * .44, 1, -.75, -.9) + line(path, shine, w * .14, .9, -1.05, -1.25)
const BONE_ROD = ['#7f7157', '#afa185', '#d3c9b0', '#eee7d6']
const CART_ROD = ['#8e8684', '#c3bcba', '#e5e0dd', '#fdfbfa']
const LIG_ROD = ['#7d8c93', '#b3c0c4', '#dbe3e3', '#f9fbfa']
const cart = (path: string, w = 3.6) => B(path, { mat: 'cart', w })
const ball = (x: number, y: number, r: number, tone = 1) => B(ell(x, y, r, r), { tone, max: r })
const g = (t: string, x: string) => `<g transform="${t}">${x}</g>`
const turn = (deg: number, [x, y]: XY) => `rotate(${deg} ${x} ${y})`
/** cestu zapsanou v původní kresbě (jen absolutní M, L, C, Q, Z) převede do postoje podle předlohy */
const bend = (path: string, seg: Seg) => path.replace(/(-?\d*\.?\d+)[ ,]*(-?\d*\.?\d+)/g, (_, x, y) => fit(seg, +x, +y).map((v) => v.toFixed(1)).join(' '))
/** kam a o kolik stupňů se při převodu dostane drobný tvar nakreslený kolem bodu (x, y) */
function place(seg: Seg, x: number, y: number): [number, number, number] {
  const [ax, ay] = fit(seg, x - 8, y), [bx, by] = fit(seg, x + 8, y)
  const [cx, cy] = fit(seg, x, y)
  return [+cx.toFixed(1), +cy.toFixed(1), +((Math.atan2(by - ay, bx - ax) * 180) / Math.PI).toFixed(1)]
}
// dlouhá kůstka s rozšířenými konci
function long(x1: number, y1: number, x2: number, y2: number, a: number, s: number, b: number) {const dx=x2-x1,dy=y2-y1,T=Math.hypot(dx,dy),ux=dx/T,uy=dy/T;
  const q=(t: number, w: number)=>(x1+ux*t*T-uy*w).toFixed(1)+' '+(y1+uy*t*T+ux*w).toFixed(1);a/=2;s/=2;b/=2;
  return`M${q(0,a)}C${q(.2,a)} ${q(.22,s)} ${q(.5,s)}C${q(.78,s)} ${q(.8,b)} ${q(1,b)}C${q(1.09,b/2)} ${q(1.09,-b/2)} ${q(1,-b)}C${q(.8,-b)} ${q(.78,-s)} ${q(.5,-s)}C${q(.22,-s)} ${q(.2,-a)} ${q(0,-a)}C${q(-.09,-a/2)} ${q(-.09,a/2)} ${q(0,a)}Z`}

// ---------- prsty stojící tlapy (klouby jsou v pose.ts, šlachy v muscles.ts a hk.ts míří na tytéž) ----------
/** vzadu ležící paprsky jsou tmavší */
const TONE = [.72, .86, 1, 1]

/** kůstka od kloubu ke kloubu s mezerou pro kloubní štěrbinu; a, s, b = šířka na začátku, uprostřed a na konci */
function phalanx([px, py]: XY, [qx, qy]: XY, a: number, s: number, b: number, tone: number) {
  const T = Math.hypot(qx - px, qy - py), ux = (qx - px) / T, uy = (qy - py) / T
  return B(long(px + ux * 1.2, py + uy * 1.2, qx - ux * 2.4, qy - uy * 2.4, a, s, b), { tone })
}
/** poslední článek s drápem: od kloubu ke špičce, hřbet drápu klenutý nahoru */
function ungual([px, py]: XY, [qx, qy]: XY, tone: number) {
  const T = Math.hypot(qx - px, qy - py), ux = (qx - px) / T, uy = (qy - py) / T
  // t = podél prstu, h = od osy ke hřbetu
  const at = (t: number, h: number) => `${(px + ux * T * t - uy * h).toFixed(1)} ${(py + uy * T * t + ux * h).toFixed(1)}`
  return B(`M${at(.34, 3.6)}C${at(.62, 6.4)} ${at(.94, 3.6)} ${at(1, -1.8)}C${at(.86, .4)} ${at(.66, -1)} ${at(.4, -2.8)}Z`, { mat: 'claw', tone, max: 3 })
    + B(`M${at(.02, 3.4)}C${at(.1, 5.4)} ${at(.26, 5.8)} ${at(.4, 3.6)}L${at(.5, .6)}L${at(.38, -2.8)}C${at(.26, -3.8)} ${at(.12, -4)} ${at(.02, -3.4)}C${at(-.07, -1.4)} ${at(-.07, 1.4)} ${at(.02, 3.4)}Z`, { tone, max: 4 })
}
/** záprstní kost, sezamská kůstka za kloubem a tři články */
const ray = ([base, mcp, pip, last, tip]: Ray, tone: number) =>
  phalanx(base, mcp, 9.5, 6, 9, tone) + ball(mcp[0] + 6, mcp[1] + 4, 3.2, tone)
  + phalanx(mcp, pip, 9, 5.6, 7.6, tone) + phalanx(pip, last, 7.6, 5, 7, tone) + ungual(last, tip, tone)
function digits(rays: Ray[], medial: boolean, dewclaw?: [XY, XY, XY, XY]) {
  const thumb = dewclaw
    ? phalanx(dewclaw[0], dewclaw[1], 8, 5, 7, TONE[1]) + phalanx(dewclaw[1], dewclaw[2], 6.5, 4.5, 6, TONE[1]) + ungual(dewclaw[2], dewclaw[3], TONE[1])
    : ''
  // zvenku je nejblíž 5. prst a palec je úplně vzadu, zevnitř je to naopak
  return medial ? [...rays].reverse().map((r, i) => ray(r, TONE[i])).join('') + thumb : thumb + rays.map((r, i) => ray(r, TONE[i])).join('')
}

// ---------- páteř a hrudní koš ----------
/** hrudní obratle: střed, sklon trnu a výška jeho vrcholu */
const THORACIC: [number, number, number, number][] = [[-344,160,16,70],[-326,147,19,59],[-306,136,20,54],[-285,127,22,53],[-262,120,22,55],[-238,115,22,60],[-213,112,20,67],[-187,110,18,74],[-160,110,15,80],[-133,111,9,85],[-105,112,1,86],[-77,113,-4,87],[-49,113,-6,88]]
/** konec kostěného žebra a konec jeho chrupavky (poslední žebro je volné) */
const RIB_END: [number, number, number, number][] = [[-330,262,-322,284],[-306,292,-306,310],[-280,316,-285,336],[-253,336,-262,358],[-226,354,-240,374],[-198,366,-215,389],[-168,372,-195,397],[-136,372,-170,402],[-104,366,-150,405],[-76,352,-96,378],[-50,330,-68,357],[-28,304,-40,327],[-12,270,-20,290]]
/** průběh kostěné části i-tého žebra (od 0) */
export const RIBS: XY[][] = RIB_END.map(([ex, ey], i) => {
  const hx = THORACIC[i][0], hy = THORACIC[i][1] + 10, bulge = 34 * Math.min(1, (i + 1) / 5)
  return [[hx, hy], [hx + (ex - hx) * .2 + bulge, hy + (ey - hy) * .3], [hx + (ex - hx) * .6 + bulge * 1.2, hy + (ey - hy) * .68], [ex, ey]]
})
const STERNUM: XY[] = [[-336,270],[-322,284],[-306,310],[-285,336],[-262,358],[-240,374],[-215,389],[-195,397],[-170,402],[-150,405],[-122,409],[-94,411]]

/** žeberní oblouk od hrudní kosti nahoru k 12. žebru */
const ARCH: XY[] = [[-150,405],[-122,396],[-96,378],[-68,357],[-40,327]]

/** proloží zprohýbanou čárou jednu kubickou křivku (konce zůstávají), aby žebra po deformaci zůstala hladká */
function fair(p: XY[]): XY[] {
  const n = p.length - 1, len = [0]
  for (let i = 1; i <= n; i++) len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
  const t = len.map((l) => l / len[n]), ends = (k: 0 | 1, v: number) => (1 - v) ** 3 * p[0][k] + v ** 3 * p[n][k]
  const w1 = t.map((v) => 3 * v * (1 - v) ** 2), w2 = t.map((v) => 3 * v * v * (1 - v))
  const sum = (u: number[], v: number[]) => u.reduce((o, x, i) => o + x * v[i], 0)
  const s11 = sum(w1, w1), s12 = sum(w1, w2), s22 = sum(w2, w2), det = s11 * s22 - s12 * s12
  // dva řídicí body nejmenšími čtverci, zvlášť pro x a pro y
  const [x, y] = ([0, 1] as const).map((k) => {
    const rest = p.map((q, i) => q[k] - ends(k, t[i])), r1 = sum(w1, rest), r2 = sum(w2, rest)
    const c1 = (s22 * r1 - s12 * r2) / det, c2 = (s11 * r2 - s12 * r1) / det
    return t.map((v, i) => ends(k, v) + w1[i] * c1 + w2[i] * c2)
  })
  return x.map((v, i) => [v, y[i]])
}

const rest = (pts: XY[]) => fair(curve(pts).map(([x, y]) => fit('x', x, y)))
/** vyhlazená žebra v dnešní poloze; drží se jich i mezižeberní svaly a značky úponů */
export const RIB_CURVES: XY[][] = RIBS.map(rest)

function ribcage(a: Angles) {
  const pose = (pts: XY[]) => d(pts.map(([x, y]) => tr({ b: 'x', x, y, w: null }, a)))
  const at = (pts: XY[]) => pose(rest(pts))
  const arch = rest(ARCH)
  // chrupavky 9.–12. žebra dosedají na žeberní oblouk, proto se jejich konec přitáhne k vyhlazené křivce
  const onto = (pts: XY[]): XY[] => {
    const [ex, ey] = pts[pts.length - 1]
    const [nx, ny] = arch.reduce((best, q) => (Math.hypot(q[0] - ex, q[1] - ey) < Math.hypot(best[0] - ex, best[1] - ey) ? q : best))
    return pts.map(([x, y], k) => [x + ((nx - ex) * k) / (pts.length - 1), y + ((ny - ey) * k) / (pts.length - 1)])
  }
  // protější žebra jsou vzadu ve stínu
  let h = `<g opacity=".55" transform="translate(13 -4)">${RIB_CURVES.map(pose).map((r) => line(r, '#6d6a62', 5.4, 1) + line(r, '#bdb8aa', 2.4, 1, -.6, -.8)).join('')}</g>`
  h += rod(pose(arch), 7.2, CART_ROD)
  RIB_END.forEach(([jx, jy, cx, cy], i) => {
    const cartilage = rest([[jx, jy], [(jx + cx) / 2 - 3, (jy + cy) / 2 + 3], [cx, cy]])
    h += rod(pose(i >= 8 && i < 12 ? onto(cartilage) : cartilage), 6.8, CART_ROD)
    h += rod(pose(RIB_CURVES[i]), 7.6, BONE_ROD)
  })
  for (let i = 1; i < STERNUM.length; i++) {
    const [p, q] = [STERNUM[i - 1], STERNUM[i]]
    h += rod(at([p, q]), 8, CART_ROD) + rod(at([[p[0] + (q[0] - p[0]) * .07, p[1] + (q[1] - p[1]) * .07], [p[0] + (q[0] - p[0]) * .93, p[1] + (q[1] - p[1]) * .93]]), 9.6, BONE_ROD)
  }
  // mečovitá chrupavka
  h += rod(at([STERNUM.at(-1)!, [-80, 413]]), 8, CART_ROD)
  return h
}

/** hrudní obratel jedním obrysem: trn, kloubní výběžky a tělo s jamkou pro žebro */
const thoracic = ([x, y, inc, tip]: (typeof THORACIC)[number]) => {
  const [ox, oy] = fit('x', x + 2, y + 2)
  const tx = x - 4 + inc, base = y - 14, H = base - tip
  // bod na přímce od paty trnu (u) k jeho vrcholu (v), t = 0 až 1
  const along = (u: number, v: number, t: number) => `${(u + (v - u) * t).toFixed(1)} ${(base - H * t).toFixed(1)}`
  return B(bend(`M${x - 13} ${y - 9}C${x - 12} ${y - 13} ${x - 10} ${y - 14} ${x - 8} ${base}C${along(x - 8, tx - 1, .35)} ${along(x - 8, tx - 1, .65)} ${tx - 1} ${tip + 1}`
    + `C${tx} ${tip - 6} ${tx + 12} ${tip - 6} ${tx + 13} ${tip + 2}C${along(x + 9, tx + 13, .65)} ${along(x + 9, tx + 13, .35)} ${x + 9} ${base}C${x + 11} ${y - 14} ${x + 14} ${y - 13} ${x + 15} ${y - 10}`
    + `C${x + 14} ${y - 7} ${x + 12} ${y - 6} ${x + 11} ${y - 5}C${x + 15} ${y} ${x + 15} ${y + 6} ${x + 12} ${y + 11}C${x + 5} ${y + 7} ${x - 5} ${y + 7} ${x - 12} ${y + 11}`
    + `C${x - 15} ${y + 6} ${x - 15} ${y} ${x - 12} ${y - 5}C${x - 14} ${y - 6} ${x - 14} ${y - 8} ${x - 13} ${y - 9}Z`, 'x'), {
    max: 8,
    marks: [
      // hrana dlouhého trnu, šev oblouku s tělem, okraje těla a jamka pro žeberní hrbolek
      ...(H > 26 ? [ridge(bend(`M${tx + 5} ${tip + 4}L${x + 1} ${base - 3}`, 'x'), 4, 1.6)] : []),
      groove(bend(`M${x - 10} ${y - 4}C${x - 3} ${y - 2} ${x + 4} ${y - 2} ${x + 10} ${y - 4}`, 'x')),
      ridge(bend(`M${x - 12} ${y - 3}C${x - 14} ${y} ${x - 14} ${y + 5} ${x - 11} ${y + 10}`, 'x'), 3.6, 2),
      ridge(bend(`M${x + 11} ${y - 3}C${x + 14} ${y} ${x + 14} ${y + 5} ${x + 11} ${y + 10}`, 'x'), 3.6, 2),
      facet(+ox.toFixed(1), +oy.toFixed(1), 3.4, 2.6),
    ],
  })
}

// bederní obratel: trn skloněný dopředu, kloubní výběžky a tělo jedním obrysem, přes něj příčný výběžek
const vert = (x: number, y: number, r: number) => {
  const [cx, cy, dr] = place('x', x, y)
  return `<g transform="translate(${cx} ${cy}) rotate(${r + dr}) scale(1.08)">` + turned(r + dr, () =>
    B('M-18-11C-19-15-15-17-11-14C-13-18-15-22-16-26C-14-31-4-31 0-27C2-21 5-17 8-13C11-14 16-14 19-10C18-9 17-8 16-8C20-3 20 4 17 11C6 6-6 6-17 11C-20 4-20-5-18-11Z', {
      max: 9,
      marks: [ridge('M-13-27C-8-23-4-16-3-10', 5, 1.8), groove('M-15-5C-5-2 5-2 16-5'), ridge('M-17-9C-19-2-19 4-16 10', 4, 2.2), ridge('M16-8C19-2 19 4 16 10', 4, 2.2), groove('M8-8L18-7')],
    })
    + B('M-4-2C-13 3-21 12-26 23C-22 28-15 21-8 15C-2 10 4 6 10 3C7-1 1-3-4-2Z', { max: 5, marks: [ridge('M-20 21C-13 13-6 7 4 2', 5, 1.6)] })) + `</g>`
}

/** krční obratle od 7. k 1.: střed a natočení */
const CERVICAL: [number, number, number][] = [[-360,171,-4],[-382,163,30],[-402,147,45],[-420,125,54],[-436,101,58],[-452,73,61],[-468,45,54]]
/** tvar krčního obratle v místních souřadnicích: +x míří dozadu k hrudníku, -y ke hřbetu; i = 0 je 7. obratel, 6 nosič */
function cervicalShape(i: number) {
  if (i === 6) {
    // nosič (atlas): oblouk bez trnu a široké ploché křídlo, které míří dozadu dolů přes čepovec
    return B('M-15-7C-15-14-9-18-1-18C6-18 11-15 11-10C11-7 12-6 15-4C22 0 29 9 29 18C29 26 22 30 14 27C7 23 1 19-6 16C-10 14-12 10-11 6C-14 5-17 2-17-2C-17-4-16-6-15-7Z', {
      max: 9,
      marks: [ridge('M-7-5C2 0 13 9 22 21', 9, 2.4), groove('M-9 9C0 14 10 20 19 25'), groove('M-12-8C-4-11 4-11 10-7'), pit(-6, -11, 2.4, 2), pit(3, 9, 2, 2.4)],
    })
  }
  if (i === 5) {
    // čepovec (axis): dlouhé tělo, vysoký hřebenový trn a vzadu malý příčný výběžek, vše jedním obrysem
    return B('M-19-13C-18-22-8-26 3-26C13-26 21-23 24-17C26-13 24-8 20-7C17-6 14-7 13-9C11-7 10-4 11-2C14 1 17 5 16 10C20 12 21 17 17 19C12 20 7 16 2 14C-3 13-8 12-12 13C-17 13-20 10-20 4C-20 0-18-2-15-3C-14-6-13-8-11-9C-14-9-18-10-19-13Z', {
      max: 9,
      marks: [ridge('M-15-18C-6-23 8-23 19-18', 6, 2.6), groove('M-13-7C-4-10 5-9 12-10'), ridge('M-12 6C-2 6 8 10 17 16', 5, 2.2), pit(-3, 2, 1.6, 1.5), bump(-16, 3, 3.4, 5, 2.2)],
    })
  }
  // 3.–7. obratel: plochý trn (k hrudníku vyšší), tělo s kloubními výběžky a příčný výběžek přes ně
  const h = [22, 13, 9, 6, 3][i]
  const spine = B(`M-10-8C-9 ${-10 - h * .5}-10 ${-9 - h}-7 ${-11 - h}C-4 ${-13 - h} 2 ${-12 - h} 3 ${-9 - h * .75}C4 ${-9 - h * .35} 7-11 9-8Z`, { max: 4 })
  const body = B('M-15-12C-13-15-9-14-6-12C-3-10 3-10 7-11C10-13 15-13 15-9C15-6 13-5 11-5C10-2 11 0 13 2C15 5 14 8 11 9C4 7-4 7-10 9C-14 8-15 4-13 1C-11-1-9-3-9-5C-10-8-13-9-15-12Z', {
    max: 8,
    marks: [groove('M-10-5C-3-3 4-3 10-7'), ridge('M-13 1C-15 3-14 6-11 8', 3, 1.6), ridge('M12 3C14 5 13 7 11 8', 3, 1.6),
      ...(i === 0 ? [facet(9, 4, 2, 2.6)] : [])],
  })
  // 3.–5.: ploténka s hrotem dopředu dolů a hrbolkem dozadu; 6.: velká ploténka; 7.: jen malý výběžek
  const [wing, crest] = i === 0 ? ['M-3-3C-6 0-9 7-7 10C-4 11 0 8 2 5C4 2 3-2 0-3Z', 'M-1 0C-3 3-5 6-6 8']
    : i === 1 ? ['M-6-1C-11 3-16 11-15 19C-9 23 5 23 14 19C16 14 12 7 6 2C2-2-3-3-6-1Z', 'M-1 1C-4 7-9 13-12 18']
    : ['M-5-1C-9 3-14 10-18 18C-15 20-9 17-4 13C0 10 5 10 9 13C13 17 16 15 15 10C12 6 7 2 3-2C0-3-3-3-5-1Z', 'M-1 1C-6 6-11 11-15 17']
  return spine + body + B(wing, { max: 5, marks: [ridge(crest, 4, 1.8), ...(i > 1 ? [ridge('M2 2C6 6 10 9 13 13', 3, 1.4)] : [])] })
}
function cervical([x, y, r]: (typeof CERVICAL)[number], i: number) {
  const [cx, cy, dr] = place('n', x, y)
  // čepovec je nejdelší krční obratel
  return `<g transform="translate(${cx} ${cy}) rotate(${r + dr}) scale(${i === 5 ? 1.5 : 1.32})">${turned(r + dr, () => cervicalShape(i))}</g>`
}

// křížová kost rovnou v souřadnicích postoje: tři trnové výběžky vyčnívají nad lopatou kyčelní a za ní
const SACRUM = 'M229 129L246 112C251 106 258 107 260 113L264 112C268 105 276 101 283 101C288 101 290 104 292 106C296 102 301 100 307 101C312 102 314 106 316 108C320 107 324 108 327 110C330 113 331 116 330 119L336 123C341 128 342 135 338 140C332 146 320 147 306 147L237 147Z'
/** ocasní obratle od kořene ke špičce: začátek a konec těla */
const TAIL = [[310,138,329,140],[332,141,351,143],[354,144,372,147],[375,148,392,153],[395,154,411,160],[414,163,427,171],[430,174,440,185],[442,188,450,202],[452,206,458,221],[459,225,463,241],[464,245,467,262],[468,266,470,284],[470,288,472,306],[472,310,474,329],[474,333,476,352],[476,356,477,375],[478,379,479,398],[480,402,482,420],[483,424,486,441],[487,445,491,461],[492,465,496,480],[497,483,503,496],[505,499,514,508]]

/** bedra od 4. obratle a křížová kost: to, co drží pánevní končetinu */
function loin(a: Angles, medial = false) {
  const back = (x: number, y: number) => turn(a.back * backShare(fit('x', x, y)[0]), J.back)
  return [[96,113,5],[133,116,9],[170,122,13],[204,130,17]].map(([x, y, r]) => g(back(x, y), vert(x, y, r))).join('')
    + g(turn(a.back, J.back), B(SACRUM, {
      max: 8,
      marks: [ridge('M247 116C266 113 312 113 337 128', 5, 2.2), groove('M264 119C263 125 264 131 267 135', 1.4), groove('M288 119C287 126 288 133 291 138', 1.4), groove('M312 119C312 126 314 134 317 139', 1.4), ...(medial ? [] : [[268,128],[291,122],[303,129]]).map(([x, y]) => {
        const [fx, fy] = fit('x', x, y)
        return pit(+fx.toFixed(1), +fy.toFixed(1), 2, 2.6)
      })],
    }))
}

/** ocas je zvlášť: když se hýbe, má zůstat ve výřezu */
const tail = (a: Angles): Layer => ({
  key: 'tail',
  z: 0,
  fit: Math.abs(a.tail) > 1,
  html: g(`${turn(a.back, J.back)} ${turn(a.tail, J.tail)}`, TAIL.map(([x, y, c, e], i) => B(bend(long(x, y, c, e, Math.max(4, 13 - i * .7), Math.max(2.2, 8 - i * .45), Math.max(3.5, 12 - i * .65)), 'q'), { max: 6 })).join('')),
})

function trunkSpine(a: Angles) {
  const back = (x: number, y: number) => turn(a.back * backShare(fit('x', x, y)[0]), J.back)
  return ribcage(a)
    + THORACIC.map((t) => g(back(t[0], t[1]), thoracic(t))).join('')
    + [[-15,112,-1],[22,111,0],[59,111,2]].map(([x, y, r]) => g(back(x, y), vert(x, y, r))).join('')
}

// ---------- krk a hlava ----------
function neckBones(a: Angles) {
  const lig = d(curve(L('n-442,52 n-424,72 n-400,96 x-346,66 x-328,67').map((p) => tr(p, a))))
  return rod(lig, 5.2, LIG_ROD)
    // od 7. k 1.: přední obratel leží kloubními výběžky (a nosič křídlem) přes zadní
    + CERVICAL.map((_, i) => i).map((i) => g(turn(a.neck * neckShare(...fit('n', CERVICAL[i][0], CERVICAL[i][1])), J.neck), cervical(CERVICAL[i], i))).join('')
    + larynx(a)
}

const LARYNX = place('n', -486, 128)
/** hrtan s hrtanovou příklopkou a začátkem průdušnice; drží se krku jako svaly, které se na něj upínají */
const larynx = (a: Angles) => g(turn(a.neck * neckShare(LARYNX[0], LARYNX[1]), J.neck) + ` translate(${LARYNX[0]} ${LARYNX[1]}) rotate(${45 + LARYNX[2]}) scale(1.4)`,
  [27, 34, 41].map((x) => rod(`M${x}-7C${x + 3}-3 ${x + 3} 3 ${x} 8`, 6, CART_ROD)).join('')
  + turned(45 + LARYNX[2], () => B('M-13-7C-19-11-24-17-23-21C-17-20-11-14-8-10Z', { mat: 'cart' })
    + B('M-13-9C-6-13 6-12 12-9C15-3 14 5 10 10C4 13-3 8-8 11C-14 8-16-3-13-9Z', { mat: 'cart', marks: [groove('M-7-6C-3 0 3 2 9 1')] })
    + B('M14-9C19-11 23-8 23-1C23 6 20 10 15 10C13 4 12-3 14-9Z', { mat: 'cart' })))

// lebka je nakreslená se zavřenou čelistí; body svalů na čelisti (j) jsou o 7° pootevřené, viz pose.ts
const tooth = (path: string) => B(path, { mat: 'tooth', max: 4 })
/** stín prohlubně nebo dutiny */
const hollow = (path: string, fill: string, op: number) => `<path d="${path}" fill="${fill}" opacity="${op}"/>`
/** mozkovna, obličej a týl (bez zubů) */
const CRANIUM = 'M-706 35C-699 24-684 18-668 15C-650 11-634 4-624-6C-613-26-601-46-582-56C-563-65-538-68-516-65C-496-62-479-50-470-36C-461-31-462-19-468-17C-472-6-469 6-474 17C-478 25-470 28-465 34C-461 42-468 49-477 46C-476 55-478 63-484 68C-487 62-489 58-492 56C-496 66-510 67-515 57C-527 55-540 58-550 62C-566 66-590 68-612 68C-640 69-664 68-684 68C-696 70-708 70-712 64C-714 56-711 49-705 47C-699 45-695 43-693 40C-696 39-700 38-706 37Z'
/** přední a horní okraj větve čelisti, která leží přes lebku */
const RAMUS_EDGE = 'M-552 68C-546 52-544 36-541 24C-538 10-534 1-524 0C-514-1-509 8-510 18C-509 30-506 41-499 45C-491 46-489 56-497 60C-508 63-512 72-506 80C-500 86-490 85-488 92C-486 99-497 101-506 99C-516 104-526 107-538 108'
const ORBIT = 'M-596 4C-597-10-586-19-573-19C-564-19-558-16-554-9C-556 3-557 13-561 22C-567 27-577 28-586 24C-593 19-595 12-596 4Z'
const MANDIBLE = 'M-700 86C-704 80-700 76-692 76C-670 78-640 80-610 80C-590 80-572 79-558 76C-550 64-546 44-541 24C-538 10-534 1-524 0C-514-1-509 8-510 18C-509 30-506 41-499 45C-491 46-489 56-497 60C-508 63-512 72-506 80C-500 86-490 85-488 92C-486 99-497 101-506 100C-520 110-540 113-562 111C-592 108-632 106-662 102C-682 100-697 96-700 86Z'
/** horní zuby: tři řezáky, špičák, čtyři třenové (čtvrtý je trhák) a dvě stoličky */
const UPPER_TEETH = [
  'M-712 66C-713 70-712 73-710 75C-708 72-707 69-707 66Z', 'M-705 67C-706 71-705 74-703 76C-701 73-700 70-700 67Z', 'M-698 68C-699 73-697 77-695 79C-693 75-692 71-693 68Z',
  'M-689 67C-693 76-692 86-686 95C-683 87-681 76-678 67Z',
  'M-672 68L-669 73L-665 68Z', 'M-661 68C-658 71-656 76-655 77C-653 74-650 72-648 68Z', 'M-643 68C-640 72-637 77-636 78C-634 74-631 72-629 68Z',
  'M-626 68C-622 72-618 77-614 81C-612 77-610 74-607 73L-603 78C-601 74-599 71-596 68Z', 'M-595 68L-592 74L-589 71L-586 74L-583 68Z', 'M-581 68L-578 72L-575 68Z',
]
/** dolní zuby: řezáky, třenové, stoličky (první je trhák); špičák se kreslí zvlášť, až přes horní */
const LOWER_TEETH = [
  'M-701 77L-699 71L-697 77Z', 'M-697 78L-695 72L-692 78Z',
  'M-678 79L-675 74L-672 79Z', 'M-667 79C-665 75-662 71-661 70C-659 73-657 76-655 79Z', 'M-651 80C-649 75-646 70-645 69C-643 73-641 76-639 80Z', 'M-634 80C-632 75-629 69-627 68C-626 73-623 76-621 80Z',
  'M-613 80L-608 70L-604 66L-600 74L-597 72L-594 68L-589 80Z', 'M-586 80L-583 73L-580 76L-578 72L-575 80Z', 'M-572 79L-569 75L-566 79Z',
]
const LOWER_CANINE = 'M-697 79C-700 74-698 69-693 65C-691 70-689 74-686 79Z'
const skullTurn = (a: Angles) => turn(a.neck, J.neck) + ' ' + turn(a.poll, J.poll)
function head(a: Angles) {
  // čelist je v klidu lehce pootevřená, aby bylo co zavírat
  const jaw = `${turn(a.jaw, J.jaw)} ${matrix(SKULL)} ${turn(JAW_OPEN, [-505, 50])}`
  // stín v tlamě; při otevírání mizí, jinak by se vznášel nad dolními zuby
  const mouth = hollow('M-698 68C-660 65-600 63-556 60L-552 80C-600 84-660 84-698 80Z', '#2b3348', +(.85 * Math.min(1, Math.max(0, 1 + a.jaw / 8))).toFixed(2))
  // jazylka: řetízek drobných kůstek pod spodinou lebeční
  const chain = [[-502,62,-509,89],[-509,91,-519,112],[-519,114,-522,126],[-520,127,-507,127],[-506,127,-490,133]].map(([x, y, c, e]) => B(long(x, y, c, e, 7, 3.8, 7), {})).join('')
  // druhá strana prosvítá kousek za tou bližší
  const hyoid = `<g opacity=".65" transform="translate(13 -4)">${chain}</g>` + chain
  const cranium = B(CRANIUM, {
    max: 15,
    marks: [
      // nosní otvor
      { d: 'M-705 38C-700 39-696 39-694 40C-697 43-700 45-704 46C-707 44-708 41-705 38Z', h: -7, s: .8, k: .8 },
      // očnice s vyvýšeným okrajem; dozadu ji uzavírá jen vaz
      ridge(ORBIT, 5.5, 3.2), { d: ORBIT, h: -13, s: 2.6, k: .6 }, dip('M-592 4C-592-8-583-15-572-15C-580-9-584 2-581 18C-587 16-591 11-592 4Z', 5, 4, .5),
      // spánková jáma, spánková čára, týlní hřebeny
      dip('M-558-16C-550-42-523-55-498-52C-477-46-473-20-480 4C-484 20-492 30-500 36C-520 32-545 28-560 24C-556 12-555-2-558-16Z', 5, 8, .08),
      ridge('M-560-18C-551-45-523-59-492-58', 4.5, 2.6), ridge('M-488-52C-474-39-471-19-480 2', 5.5, 3.2), ridge('M-470-30C-476-18-478-2-480 12C-484 24-488 36-480 46', 4, 2.2),
      // švy čenichu a čela
      groove('M-699 38C-676 28-652 22-622 0', 1), groove('M-690 43C-682 52-678 60-678 67', 1), groove('M-600-30C-590-24-578-24-566-28', .9), groove('M-546-63C-540-52-542-42-549-35', .8), groove('M-514 57C-508 50-497 50-492 56', 1),
      // kořen špičáku, lůžka zubů, otvor pod očnicí, zvukovod a kloubní hrbol pro nosič
      ridge('M-687 63C-684 50-674 42-662 41', 8, 2.6), ridge('M-704 65C-670 66-620 65-566 63', 5, 1.4), pit(-628, 42, 3.4, 4.6),
      { d: ell(-492, 31, 4.6, 4), h: -7, s: .9, k: .82 }, bump(-472, 39, 6.5, 8, 4, -20), groove('M-478 33C-470 30-465 37-467 44'),
    ],
  }) + line('M-554-9C-557 4-558 13-561 22', LIG, 2, .9)
  const jawBone: Look = {
    max: 9,
    marks: [
      // žvýkací jáma, hrany, bradové otvory, lůžka zubů a kloubní výběžek
      dip('M-548 58C-544 42-530 36-518 42C-508 52-509 70-516 84C-528 94-546 92-554 84C-558 76-554 66-548 58Z', 4.6, 5, .07),
      ridge('M-558 76C-548 92-528 98-506 91', 4.5, 2.2), ridge('M-534 6C-532 22-534 40-546 58', 4.5, 2.4), ridge('M-694 80C-660 82-610 83-560 79', 4.5, 1.3),
      pit(-681, 89, 3.2, 2.4), pit(-662, 91, 2.2, 1.8),
      bump(-495, 52, 5.5, 7.5, 4, -25), groove('M-499 45C-491 46-489 56-497 60'),
    ],
  }
  const mandible = B(MANDIBLE, jawBone)
  // tělo čelisti se při sevření zasune za horní čelist; její větev leží před lebkou, tak se kreslí ještě jednou
  const ramus = B(MANDIBLE, { ...jawBone, marks: [...jawBone.marks!, { d: 'M-730-40L-556-40L-556 130L-730 130Z', s: 9, o: 1 }] }, RAMUS_EDGE)
  return g(skullTurn(a), g(jaw, mouth) + g(matrix(SKULL), hyoid) + g(jaw, mandible + LOWER_TEETH.map(tooth).join(''))
    + g(matrix(SKULL), cranium) + g(jaw, ramus) + g(matrix(SKULL), UPPER_TEETH.map(tooth).join('')) + g(jaw, tooth(LOWER_CANINE)))
}
/** jařmový oblouk: kreslí se přes svaly, pod ním prochází spánkový sval ke korunovému výběžku */
const zygoma = (a: Angles) => {
  // horní a dolní hrana zvlášť: vpředu kost splývá s horní čelistí, tak tam obrys není
  const top = 'M-606 36C-598 29-588 30-577 30C-568 29-563 25-559 19C-555 27-548 28-540 29C-524 31-508 37-496 43'
  const low = 'C-490 46-489 51-495 53C-501 53-504 61-508 58C-510 52-520 50-530 50C-548 50-566 52-582 52C-596 52-606 49-612 45'
  return g(`${skullTurn(a)} ${matrix(SKULL)}`, B(`${top}${low}C-612 41-610 39-606 36Z`, {
    max: 8,
    marks: [
      ridge('M-600 41C-578 43-548 38-524 41C-514 43-506 45-498 48', 7, 2.6), groove('M-601 35C-606 40-603 43-609 46'), groove('M-530 31L-512 49'),
      // vpředu kost plynule přechází v horní čelist
      { d: 'M-622 26L-596 26L-600 60L-622 60Z', s: 6, o: 1 },
    ],
  }, top + low))
}

// ---------- hrudní končetina ----------
/** obrys lopatky: u krčku úzká, kraniální okraj vyklenutý, dole kloubní jamka */
const SCAPULA = 'M-272 245C-272 245 -276 239 -275 235C-274 232 -269 229 -267 225C-265 220 -265 214 -265 208C-264 201 -266 193 -265 187C-265 181 -265 176 -264 170C-262 164 -260 157 -257 151C-253 145 -250 140 -245 134C-240 128 -232 120 -227 114C-221 109 -217 103 -212 101C-207 98 -202 98 -196 98C-191 98 -184 100 -179 102C-174 104 -168 107 -164 111C-160 114 -157 119 -154 124C-151 129 -147 142 -147 142C-147 142 -151 145 -157 150C-162 154 -171 161 -179 167C-186 173 -194 179 -200 185C-207 191 -212 196 -217 202C-222 207 -225 213 -229 218C-232 223 -234 227 -235 232C-237 237 -236 244 -238 248C-239 251 -241 253 -243 253C-245 253 -247 248 -250 247C-253 246 -258 248 -262 247C-266 247 -272 245 -272 245Z'
/** lopatková chrupavka: srpek podél horního okraje, vzadu nejširší */
const SCAP_CART = 'M-214 101C-214 101 -202 94 -195 92C-188 91 -180 92 -174 93C-168 95 -163 97 -159 101C-155 104 -151 110 -148 116C-145 121 -142 128 -141 133C-140 138 -142 146 -142 146C-142 146 -146 147 -148 144C-150 141 -151 134 -154 129C-157 124 -160 118 -164 114C-169 110 -174 107 -179 104C-184 102 -189 101 -195 101C-201 100 -214 101 -214 101Z'
const HUMERUS = 'M-297 248C-300 234-286 228-274 240C-264 236-246 240-242 254C-238 266-246 274-242 284C-249 300-229 328-203 352C-184 370-162 376-148 378C-136 380-132 396-138 406C-144 418-160 420-170 412C-180 402-176 390-184 380C-220 356-254 328-275 308C-281 302-287 297-290 287C-296 277-298 262-297 248Z'
const ULNA = 'M-127 370C-111 364-100 371-102 382C-106 391-127 392-133 402C-136 414-140 424-138 440C-138 480-142 540-146 586C-146 596-156 598-158 590C-156 560-156 520-156 480C-156 450-156 430-150 420C-142 416-140 404-142 396C-144 384-138 372-130 370Z'
const RADIUS = 'M-178 400C-170 394-156 398-154 408C-154 416-160 422-160 434C-162 480-158 540-152 578C-148 590-156 598-166 598C-176 598-182 592-180 580C-176 540-180 480-180 440C-180 424-184 416-184 410C-184 404-182 402-178 400Z'

const scapula = (medial: boolean) => B(SCAPULA, {
  max: 6,
  marks: medial
    ? [
        // drsná ploška pro pilovitý sval, podlopatková jáma a její tři svalové čáry
        dip('M-222 120C-224 117 -214 107 -208 104C-202 102 -193 103 -186 105C-180 107 -174 111 -168 117C-163 122 -156 132 -156 137C-155 142 -160 148 -165 147C-169 146 -176 135 -181 131C-187 127 -191 124 -197 122C-204 121 -220 123 -222 120Z', 1.2, 4, .08), dip('M-226 129C-218 124 -208 126 -199 129C-190 132 -175 141 -174 148C-173 154 -184 162 -191 170C-198 177 -208 185 -216 193C-223 202 -230 215 -236 219C-242 223 -248 223 -252 218C-255 213 -259 199 -258 189C-258 179 -255 167 -250 157C-244 147 -235 134 -226 129Z', 2.2, 9, .04),
        ridge('M-222 131C-225 137 -236 153 -240 166C-244 178 -246 199 -247 206', 8, .9), ridge('M-198 137C-202 143 -216 159 -223 171C-230 184 -239 205 -242 212', 8, .9), ridge('M-181 153C-185 157 -201 169 -209 178C-218 188 -228 205 -232 210', 8, .8),
        // krček, zobcovitý výběžek a okraj kloubní jamky
        ridge('M-257 217C-256 219 -253 226 -250 228C-247 231 -240 230 -238 231', 5, 1.2), bump(-266, 235, 5.5, 6, 3, -28), groove('M-240 247C-241 246 -245 241 -248 239C-252 238 -256 237 -260 237C-263 237 -268 238 -270 238', 1.8),
      ]
    : [
        // jáma nad hřebenem a o něco širší jáma pod ním
        dip('M-210 108C-205 106 -195 101 -198 109C-200 117 -216 141 -224 156C-232 171 -242 189 -247 199C-252 208 -254 214 -256 212C-258 211 -258 197 -258 189C-258 181 -258 174 -256 167C-253 159 -248 149 -243 142C-238 134 -232 127 -226 122C-221 116 -215 110 -210 108Z', 2.6, 7, .05), dip('M-186 118C-179 112 -175 121 -171 125C-167 129 -157 136 -160 142C-163 149 -179 158 -187 165C-194 172 -200 177 -207 183C-213 190 -221 198 -226 204C-231 210 -236 220 -237 219C-238 217 -237 207 -233 197C-229 187 -221 172 -213 158C-205 145 -192 123 -186 118Z', 2.6, 8, .04),
        // hřeben od horního okraje k nadpažku: čím níž, tím vyšší, a pod sebou vrhá stín
        ridge('M-186 103C-188 105 -192 110 -197 119C-203 128 -213 145 -219 157C-226 168 -232 178 -237 188C-241 197 -246 207 -249 214C-253 221 -254 226 -257 230C-260 234 -265 238 -267 240', 8, 4), ridge('M-186 103C-188 105 -192 110 -197 119C-203 128 -213 145 -219 157C-226 168 -232 178 -237 188C-241 197 -246 207 -249 214C-253 221 -254 226 -257 230C-260 234 -265 238 -267 240', 3.4, 3), groove('M-191 119C-195 125 -207 145 -214 157C-221 169 -227 180 -232 190C-237 200 -242 210 -245 216C-248 223 -250 227 -251 229', 3),
        // nadpažek, krček, kloubní jamka a hrbol pro dvojhlavý sval
        bump(-266, 237, 9, 5.5, 4, -62), groove('M-257 217C-256 219 -253 226 -250 228C-247 231 -240 230 -238 231', 1.6), groove('M-240 247C-241 246 -245 241 -248 239C-252 238 -256 237 -260 237C-263 237 -268 238 -270 238', 1.8), bump(-266, 235, 4.5, 5, 2.4),
      ],
}) + B(SCAP_CART, { mat: 'cart', max: 3 })
const humerus = (medial: boolean) => B(HUMERUS, {
  max: 13,
  marks: medial
    ? [bump(-262, 256, 15, 15, 5), groove('M-280 240C-272 250-270 268-276 280'), pit(-146, 392, 7, 9), ridge('M-240 300C-216 322-196 348-178 366', 4, 1.5)]
    : [
        // hrbolky, hrana pro svaly a kloubní kladka
        bump(-286, 243, 9, 12, 3.4, -20), groove('M-290 252C-282 262-270 266-256 262', 1.6), ridge('M-270 272C-258 290-244 298-230 308', 6, 3.2),
        groove(ell(-154, 399, 10, 10), 1.6), bump(-154, 399, 8, 8, 3), pit(-154, 399, 2.6, 2.6), ridge('M-176 372C-166 380-162 388-164 398', 4, 1.6),
      ],
})
const forearm = () => B(ULNA, { max: 8, marks: [groove('M-146 424C-150 470-150 530-151 582'), bump(-112, 376, 8, 7, 2.4), groove('M-126 376C-130 384-138 388-138 398')] })
  + B(RADIUS, { max: 11, marks: [groove('M-170 420C-172 470-170 530-168 582'), ridge('M-176 560C-170 566-162 566-154 560', 5, 1.4)] })
  + cart('M-178 406C-170 400-160 402-156 408')
/** zápěstí: horní řada (vřetenní a loketní kost), přídatná kost trčící dozadu a dolní řada; kůstky na sebe těsně doléhají */
const wrist = () => [
  // přídatná zápěstní kost, úpon ohýbače a natahovače na zápěstní straně
  'M-156 594C-150 588-140 585-135 589C-130 593-131 601-137 603C-142 604-146 601-150 604C-153 607-157 605-157 601Z',
  // horní řada: kost vřeteno-prostřední a loketní
  'M-184 601C-182 597-172 598-165 599C-163 604-163 609-167 612C-173 614-180 614-184 610C-186 607-186 604-184 601Z',
  'M-165 599C-159 597-153 598-150 601C-148 606-150 611-155 613C-160 614-165 613-167 612C-163 609-163 604-165 599Z',
  // dolní řada: II., III. a IV. zápěstní kost, na IV. se opírají vnější záprstní kosti
  'M-184 613C-180 615-176 615-172 613C-171 617-171 621-173 625C-177 627-182 626-184 622Z',
  'M-172 613C-169 614-166 613-163 613C-161 618-161 622-163 626C-167 628-170 627-173 625C-171 621-171 617-172 613Z',
  'M-163 613C-158 614-153 613-150 612C-147 617-148 623-152 627C-156 629-160 628-163 626C-161 622-161 618-163 613Z',
].map((p) => B(p, { max: 6 })).join('')

function foreLimb(a: Angles, medial: boolean, blade = true) {
  const S = turn(a.scap, J.scap), H = `${S} ${turn(a.sho, J.sho)}`, R = `${H} ${turn(a.elb, J.elb)}`, C = `${R} ${turn(a.carp, J.carp)}`
  return (blade ? g(`${S} ${matrix(LIMB.s)}`, turned(rot(LIMB.s), () => scapula(medial))) : '') + g(`${R} ${matrix(LIMB.r)}`, turned(rot(LIMB.r), forearm))
    + g(`${H} ${matrix(LIMB.h)}`, turned(rot(LIMB.h), () => humerus(medial))) + g(`${C} ${matrix(LIMB.c)}`, turned(rot(LIMB.c), wrist)) + g(C, digits(FORE_RAYS, medial, DEWCLAW))
}

// ---------- pánevní končetina ----------
// pánevní kost zevnějšku, rovnou v souřadnicích postoje (body svalů na ni převádí pose.ts)
const HIP_BONE='M268 90C273 90 279 90.3 283 92C287 93.7 289.5 96.8 292 100C294.5 103.2 295.7 106.7 298 111C300.3 115.3 302.8 120.8 306 126C309.2 131.2 313.3 137 317 142C320.7 147 324.2 151.9 328 156C331.8 160.1 335.7 163.9 340 166.5C344.3 169.1 349 170.1 354 171.5C359 172.9 365.3 173.3 370 175C374.7 176.7 378.2 179.4 382 181.5C385.8 183.6 389.5 186.9 393 187.5C396.5 188.1 399.3 185.2 403 185C406.7 184.8 411.2 184.5 415 186C418.8 187.5 424.2 190.5 426 194C427.8 197.5 427.5 203.7 426 207C424.5 210.3 420.5 212.8 417 214C413.5 215.2 409 213.2 405 214C401 214.8 397.3 216.5 393 219C388.7 221.5 384.2 226.3 379 229C373.8 231.7 368 233.9 362 235C356 236.1 348.7 236.5 343 235.5C337.3 234.5 332.2 232.2 328 229C323.8 225.8 321 220.8 318 216C315 211.2 313.3 205.3 310 200C306.7 194.7 302.5 188.8 298 184C293.5 179.2 287.7 174.5 283 171C278.3 167.5 274 164.8 270 163C266 161.2 262.8 160.7 259 160C255.2 159.3 251 160.2 247 159C243 157.8 238.3 156 235 153C231.7 150 228.7 145.5 227 141C225.3 136.5 224.7 130.8 225 126C225.3 121.2 226.7 116.3 229 112C231.3 107.7 235 103.3 239 100C243 96.7 248.2 93.7 253 92C257.8 90.3 263 90 268 90Z'
// ucpaný otvor je v pánevním dně: z boku ho není vidět, zevnitř jen jako úzkou štěrbinu
const HOLE='M352 221C353 215 361 212 369 212C378 212 384 215 383 219C382 225 373 228 364 228C357 228 352 225 352 221Z'
const hipBone=(marks: Look['marks'], holes: string[] = [])=>B(HIP_BONE, { max: 9, holes, marks }, HIP_BONE + holes.join(''))
// kloubní jamka kyčle (střed otáčení stehenní kosti)
const SOCKET = J.hip.map((v) => +v.toFixed(1)) as XY
// zevnitř: kloubní plocha pro křížovou kost, obloukovitá čára a spona pánevní; kloubní jamka je na druhé straně
const pelvisInner=()=>hipBone([
  dip(ell(276, 119, 17, 12, 40), 1.6, 3, .14), ridge('M278 94C263 93 249 98 240 108C232 118 230 132 236 146', 5, 2),
  ridge('M294 132C306 148 314 168 318 190C320 204 322 216 328 228', 5, 2), ridge('M328 231C342 237 359 236 372 231C380 228 386 223 392 219', 6, 2.4),
  ridge('M346 170C362 183 390 192 420 196'), ridge('M352 214C358 207 376 207 384 213', 4, 1.6),
], [HOLE])
const pelvis=()=>hipBone([
  // jáma pro hýžďové svaly na lopatě, zesílený hřeben s hranou pod ním a oba hrboly lopaty
  dip('M264 101C281 102 290 114 296 129C301 142 303 154 296 158C286 162 271 154 258 150C245 147 237 141 237 128C239 112 250 103 264 101Z', 3.5, 8, .05),
  ridge('M280 95C264 92 249 97 240 107C232 117 230 132 237 147', 7, 3), groove('M237 137C234 123 238 111 248 104C257 98 270 98 282 103', 1.8),
  bump(238, 148, 8, 8, 2), bump(289, 100, 6, 6, 1.8),
  // hýžďová čára na těle kyčelní kosti, hřbetní okraj, sedací trn, hrbol a stydká kost
  ridge('M255 153C276 160 295 174 307 189C313 197 316 205 318 212', 4, 1.8), ridge('M295 112C301 125 309 137 318 148', 4, 1.8),
  ridge('M340 172C354 176 374 180 391 191C400 193 409 187 420 194', 5, 2.2), bump(416, 200, 8, 8, 2.2), ridge('M404 212C413 211 420 205 422 196', 4, 1.6),
  groove('M409 194C405 199 405 205 410 209', 1.6), ridge('M321 219C330 231 345 233 359 230', 4, 1.6),
  // kloubní jamka kyčle
  ridge(ell(...SOCKET, 16, 16), 6, 3.4), { d: ell(...SOCKET, 13, 13), h: -9, s: 2.4, k: .42 },
], [HOLE])
const femur=()=>
   B('M-14-6C-16-17-3-20 4-11C6-19 12-24 18-19C25-13 22 2 18 14C16 24 19 30 14 40C9 52 9 80 8 100C7 125 7 145 12 165C16 172 25 176 26 188C27 200 15 209 2 205C-4 202-8 206-14 203C-23 198-23 184-20 170C-17 155-14 140-14 120C-14 90-12 60-12 40C-13 30-18 22-14 13C-11 8-13 3-14-6Z', {
    max: 11,
    marks: [
      // hlavice, chocholík, drsnatá čára, kladka pro čéšku a kloubní hrboly
      bump(13,-12,9,9,3.4), groove('M14-15C18-8 17 4 13 12'), groove('M-6 4C2 12 10 12 16 8', 1.6), ridge('M-11 19C-7 28-9 35-11 45', 4, 1.8),
      ridge('M3 50C1 90 1 140 4 160', 4, 1), facet(3,60,1.3,2.4), groove('M4 172C11 178 12 190 6 197', 1.6), groove('M-12 174C-6 182-5 194-11 200', 1.6),
      bump(13,190,10,12,2.6), bump(-12,188,8,11,2.6), facet(-7,191,2.6,3.6),
    ],
  })
  +cart('M-13-8C-13-17-3-18 2-12')+cart('M25 190C25 200 14 207 3 204')+cart('M-19 171C-22 184-21 196-14 201')
  +ball(23,171,6.5)
// lýtková kost leží na vnější straně, při pohledu zevnitř je schovaná za holenní
const fibula=()=>
   B('M15 30C23 27 26 38 20 46C16 60 15 90 13 120C12 150 10 175 11 190C15 198 13 211 4 210C-2 207 1 196 4 190C6 170 8 140 9 120C10 90 11 60 12 47C9 41 10 32 15 30Z', { max: 6 })
     +ball(29,17,4)
const shin=()=>
   B('M-19 14C-9 9 0 17 7 15C11 20 24 21 25 30C25 39 16 43 13 53C9 70 8 95 8 120C8 150 8 170 10 182C14 189 15 197 10 202C4 207-3 199-9 204C-15 202-13 190-10 182C-8 170-8 140-9 115C-10 90-16 71-24 54C-31 44-32 30-29 22C-27 16-23 15-19 14Z', {
    max: 12,
    marks: [ridge('M-26 26C-24 50-14 76-7 100', 8, 2.8), groove('M-28 40C-20 38-13 30-12 17', 1.4), ridge('M4 45C1 80 0 130 0 176', 4, 1), bump(-5,194,6,9,2.4)],
  })
  +cart('M-16 13C-8 11 0 18 7 16C12 20 19 22 23 26')+cart('M-9 202C-3 199 4 205 9 201')
const tibia=(medial: boolean)=>(medial?fibula()+shin():shin()+fibula())
const tarsus=()=>
   B('M-14 4C-15-7-2-9 5-3C10 2 7 12 2 16C0 23-6 27-12 25C-16 19-15 10-14 4Z', { max: 7, marks: [groove('M-9 5C-6 12-6 18-9 22')] })
  +B('M1 14C6 8 12 0 14-12C16-21 22-28 29-24C36-19 32-12 28-8C23 2 20 14 18 26C16 36 8 41 3 34C-1 28-2 20 1 14Z', { max: 8, marks: [groove('M24-22C26-17 26-13 24-9', 1.6), ridge('M22-12C16 4 13 18 9 30', 4, 1.4)] })
  +[ 'M-14 26C-8 22-1 24 1 29C1 35-4 38-10 37C-15 36-16 30-14 26Z', 'M-13 39C-9 36-3 37-2 42C-3 46-9 48-12 46Z', 'M0 36C6 33 14 36 14 42C13 49 4 50 0 47C-2 43-2 39 0 36Z' ].map((p) => B(p, { max: 6 })).join('')
  +cart('M-13 0C-11-7-2-8 3-4')

const LIG = '#dce8ef'
const lig = (a: Angles, pts: string, w: number) => rod(d(pts.split(' ').map((p) => tr(P(p), a))), w + .4, LIG_ROD)

/** noha pod pánví: stehno zvlášť (kreslí se před pánví, nebo za ní) a zbytek od kolene dolů */
function hindLeg(a: Angles, medial: boolean) {
  const [sx, sy] = hipShift(a.back), F = `translate(${sx} ${sy}) ${turn(a.hip, J.hip)}`, K = `${F} ${turn(a.stifle * .7, J.stifle)}`, T = `${F} ${turn(a.stifle, J.stifle)}`, Mt = `${T} ${turn(a.hock, J.hock)}`
  return {
    thigh: g(`${F} ${matrix(LIMB.f)} translate(298 178) rotate(15.2)`, turned(rot(LIMB.f) + 15.2, femur)),
    shank: lig(a, 'k217,361 t229,382~.9 t243,401', 7)
      + g(`${T} ${matrix(LIMB.t)} translate(248 362) rotate(-36.4)`, turned(rot(LIMB.t) - 36.4, () => tibia(medial)))
      + g(`${Mt} ${matrix(LIMB.m)}`, `<g transform="translate(366 522) rotate(6.5)">${turned(rot(LIMB.m) + 6.5, tarsus)}</g>`)
      + g(Mt, digits(HIND_RAYS, medial))
      + g(`${K} ${matrix(LIMB.f)}`, turned(rot(LIMB.f), () => B('M224 336C232 339 229 352 222 363C219 368 213 368 212 361C211 351 216 340 224 336Z', { max: 7, marks: [ridge('M222 342C217 348 216 355 217 361', 5, 1.6)] }))),
  }
}

/** zvednutý hřbetní okraj jamky, který překrývá hlavici stehenní kosti */
const SOCKET_RIM = 'M326.2 209.4C326.2 209.4 322.6 199.9 323.9 196.0C325.3 192.1 330.2 187.4 334.4 185.7C338.6 184.0 345.1 184.2 349.1 185.9C353.1 187.5 357.1 194.0 358.4 195.8C358.4 195.8 356.8 197.0 356.8 197.0C356.8 197.0 350.7 192.3 347.4 191.6C344.2 190.9 340.2 191.4 337.2 192.6C334.1 193.9 330.7 196.2 329.1 199.0C327.6 201.8 328.1 207.4 327.7 209.2C327.7 209.2 326.2 209.4 326.2 209.4Z'
function hindLimb(a: Angles, medial: boolean) {
  const B0 = turn(a.back, J.back), { thigh, shank } = hindLeg(a, medial)
  // zvenku sedí hlavice v jamce na pánvi; zevnitř je pánev před stehenní kostí
  return (medial ? thigh + g(B0, pelvisInner()) : g(B0, pelvis()) + thigh + g(B0, B(SOCKET_RIM, { max: 4 })))
    + lig(a, 'x316,134 p400,198', 3)
    + shank
}

/** protější končetiny: pes mírně vykročený, takže jsou za bližšími vidět */
function farLimbs(a: Angles) {
  const rest = { ...REST, back: a.back }
  // pes stojí zpříma, protější nohy jsou skoro schované za bližšími a jen o kus výš
  const fore: Angles = { ...rest, scap: -2, carp: 6 }, hind: Angles = { ...rest, hip: 2, stifle: -1 }
  // lopatka protější nohy je schovaná za hrudníkem, kreslí se jen od ramene dolů
  toneNow = .7
  const front = foreLimb(fore, false, false), leg = hindLeg(hind, false)
  toneNow = 1
  return `<g opacity=".88">${g('translate(6 -36)', front)}${g('translate(-15 -37)', leg.thigh + leg.shank)}</g>`
}

/** jako v předloze: kosti u země zvolna mizí v pozadí */
const FOG: Layer = {
  key: 'fog',
  z: 12,
  html: `<defs><linearGradient id="pitva-fog" gradientUnits="userSpaceOnUse" x1="0" y1="450" x2="0" y2="1000"><stop offset="0" stop-color="#959da2" stop-opacity="0"/><stop offset=".55" stop-color="#959da2" stop-opacity=".26"/><stop offset="1" stop-color="#959da2" stop-opacity="0"/></linearGradient></defs>`
    + `<rect x="-5000" y="450" width="10000" height="550" fill="url(#pitva-fog)" pointer-events="none"/>`,
}

/** měkké stíny pod tlapami, ať pes stojí na zemi: střed, šířka a síla */
const SOLES = {
  fore: [[-218, 844, 66, 1], [-210, 808, 56, .7]],
  hind: [[478, 846, 66, 1], [420, 808, 56, .7]],
}
const floor = (view: View, medial: boolean) => {
  const spots = view === 'all' ? [...SOLES.fore, ...SOLES.hind] : view === 'hk' ? SOLES.fore.slice(0, 1) : view === 'pk' ? SOLES.hind.slice(0, 1) : []
  return medial && view !== 'hk' && view !== 'pk' || !spots.length ? '' : '<defs><radialGradient id="pitva-floor"><stop offset="0" stop-color="#1b2023" stop-opacity=".46"/><stop offset=".55" stop-color="#1b2023" stop-opacity=".2"/><stop offset="1" stop-color="#1b2023" stop-opacity="0"/></radialGradient></defs>'
    + spots.map(([x, y, rx, k]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * .15}" fill="url(#pitva-floor)" opacity="${k}" pointer-events="none"/>`).join('')
}

/** světlé šedé pozadí jako v ateliéru: nejsvětlejší za psem, ke krajům tmavne */
const BACKDROP = `<defs><radialGradient id="pitva-bg" gradientUnits="userSpaceOnUse" cx="-70" cy="290" r="820"><stop offset="0" stop-color="#c6cdd2"/><stop offset=".55" stop-color="#aab2b7"/><stop offset="1" stop-color="#7e868a"/></radialGradient></defs>`
  + `<rect x="-5000" y="-5000" width="10000" height="10000" fill="url(#pitva-bg)"/>`

// ---------- obrys psa ----------
const TOP = 'p72,82 p150,68 p231,77 p295,102 p352,119 q416,146~.5 q453,170 q475,214 q486,270 q490,340 q495,412 q505,462 q523,502 q522,517 q510,521 q497,507 q483,466 q471,412 q466,345 q463,276 q456,230 q448,209 p453,211'
const HIND = 'f437,262~.6 f408,330 t370,383~.35 t379,424 t387,466 m408,499 m398,524 m382,580 m373,640 m382,668 m370,698 m338,712 m300,713 m277,709 m289,692 m311,672 m331,640 m342,570 t336,524 t316,496 t270,450 t234,408 f205,376 f196,350 f180,300 f166,258~.5 f158,226~.2 p146,212'
const PAW = 'r-123,500 r-133,570 c-126,596 c-138,618 c-146,660 c-134,690 c-148,713 c-180,714 c-231,716 c-240,705 c-228,689 c-204,664 c-188,620 r-190,575 r-198,490 r-204,425'
const BELLY = 'x112,238 x70,263 x20,306 x-30,357 x-64,403 x-100,431 h-116,426~.5 r-116,450'
const FRONT = 'h-212,410 h-268,377 h-314,326 x-340,298 n-394,268 n-449,216 n-498,159'
const HEAD = 'd-524,134 j-560,136 j-630,134 j-684,128 j-702,118 j-694,104 j-650,98 d-612,86 d-660,80 d-704,72 d-722,56 d-716,38 d-692,28 d-630,8 d-598,-16 d-560,-26 d-522,-30 d-505,-38 d-478,-82 d-462,-50 d-452,-20'
const NECK = 'n-446,8 n-418,38 n-384,58 x-344,60 x-300,54 x-250,60 x-180,72 x-100,78 x-10,80'
const SKIN = {
  whole: L([TOP, HIND, BELLY, PAW, FRONT, HEAD, NECK].join(' ')),
  /** jen samotná končetina pro pohled zevnitř */
  hind: L(TOP + ' ' + HIND + ' p112,198 p74,207 p68,150'),
  fore: L('s-292,108 s-240,80 s-180,80 s-122,108 s-108,170 h-102,280 h-90,372 r-111,440 ' + PAW + ' h-214,396 h-262,352 h-318,296 h-326,250 s-318,190'),
}

export function skeleton(a: Angles, view: View, medial: boolean): Layer[] {
  const outline = (medial ? (view === 'hk' ? SKIN.fore : SKIN.hind) : SKIN.whole).map((p) => tr(p, a))
  const skin: Layer = {
    key: 'skin',
    z: -20,
    html: `<defs><linearGradient id="pitva-bone" x1="0" y1="0" x2="1" y2=".55"><stop offset="0" stop-color="#b6aa8d"/><stop offset=".3" stop-color="#e9e1cc"/><stop offset=".66" stop-color="#d3c9b1"/><stop offset="1" stop-color="#948a70"/></linearGradient>`
      // perleťový lesk povázek
      + `<linearGradient id="pitva-fascia" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#f4eef0" stop-opacity=".8"/><stop offset=".3" stop-color="#d9cfd8" stop-opacity=".5"/><stop offset=".5" stop-color="#fbf7f5" stop-opacity=".72"/><stop offset=".74" stop-color="#d3c8d2" stop-opacity=".42"/><stop offset="1" stop-color="#ece3e4" stop-opacity=".64"/></linearGradient></defs>`
      + `<path class="skin" d="${d(curve(outline.concat([outline[0]])))}Z" fill="#ffffff" fill-opacity="${medial ? .14 : 0}" stroke="#56616a" stroke-opacity="${medial ? .4 : 0}" stroke-width="1.5"/>`,
  }
  const backdrop: Layer = { key: 'bg', z: -30, html: BACKDROP + floor(view, medial) }
  if (medial) {
    if (view === 'hk') return [backdrop, skin, { key: 'fore', z: 10, html: foreLimb(a, true), fit: true }]
    return [backdrop, skin, { key: 'loin', z: 0, html: loin(a, true) }, tail(a), { key: 'hind', z: 10, html: hindLimb(a, true), fit: true }]
  }
  const layers: Layer[] = [
    backdrop,
    skin,
    { key: 'axial', z: 0, html: trunkSpine(a) + loin(a) + neckBones(a) + head(a) },
    tail(a),
    { key: 'zygoma', z: 6, html: zygoma(a) },
  ]
  if (view === 'all') layers.push({ key: 'far', z: -10, html: farLimbs(a) }, FOG)
  // v pohledu na trup jsou končetiny odklopené, aby bylo vidět pod ně
  if (view === 'tr') layers.push({ key: 'hind', z: 4, html: g(turn(a.back, J.back), pelvis()) })
  else layers.push({ key: 'fore', z: 10, html: foreLimb(a, false), fit: view === 'hk' || view === 'all' }, { key: 'hind', z: 10, html: hindLimb(a, false), fit: view === 'pk' || view === 'all' })
  return layers
}
