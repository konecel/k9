// Kostra a obrys psa jako SVG, po vrstvách: svaly se kreslí mezi ně.
import { HEAD as SKULL, JAW_OPEN, LIMB, fit, matrix } from './pose'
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
const BONE_ROD = ['#948569', '#c9bda0', '#ebe4d1', '#fffdf5']
const CART_ROD = ['#5b7384', '#8fa7b6', '#bccdd6', '#ecf4f7']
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

// ---------- prsty stojící tlapy (souřadnice rovnou v postoji, nepřevádějí se) ----------
/** paprsek tlapy: začátek záprstní (nártní) kosti, záprstní kloub, dva mezičlánkové klouby a špička drápu */
type Ray = [XY, XY, XY, XY, XY]
/** 2.–5. prst, z vnější strany od nejvzdálenějšího po nejbližší; šlachy v muscles.ts a hk.ts míří na tyto klouby */
const FORE_RAYS: Ray[] = [
  [[-271, 645], [-297, 689], [-316, 699], [-327, 714], [-343, 731]],
  [[-278, 646], [-308, 691], [-332, 702], [-345, 720], [-365, 737]],
  [[-281, 648], [-304, 696], [-327, 709], [-339, 726], [-359, 742]],
  [[-271, 650], [-292, 699], [-310, 711], [-319, 727], [-336, 743]],
]
const HIND_RAYS: Ray[] = [
  [[451, 627], [449, 701], [429, 713], [418, 729], [401, 747]],
  [[455, 628], [456, 707], [432, 719], [420, 737], [401, 756]],
  [[461, 629], [464, 710], [441, 724], [429, 743], [409, 761]],
  [[468, 628], [474, 704], [456, 718], [446, 737], [429, 757]],
]
/** palec (paspárek) na vnitřní straně přední tlapy, na zem nedosáhne */
const DEWCLAW: [XY, XY, XY, XY] = [[-282, 650], [-299, 670], [-307, 680], [-318, 689]]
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
const THORACIC: [number, number, number, number][] = [[-344,160,16,80],[-326,147,19,72],[-306,136,20,68],[-285,127,22,66],[-262,120,22,67],[-238,115,22,70],[-213,112,20,74],[-187,110,18,78],[-160,110,15,82],[-133,111,9,85],[-105,112,1,86],[-77,113,-4,87],[-49,113,-6,88]]
/** konec kostěného žebra a konec jeho chrupavky (poslední žebro je volné) */
const RIB_END: [number, number, number, number][] = [[-330,262,-322,284],[-306,292,-306,310],[-280,316,-285,336],[-253,336,-262,358],[-226,354,-240,374],[-198,366,-215,389],[-168,372,-195,397],[-136,372,-170,402],[-104,366,-150,405],[-76,352,-96,378],[-50,330,-68,357],[-28,304,-40,327],[-12,270,-6,283]]
/** průběh kostěné části i-tého žebra (od 0) */
export const RIBS: XY[][] = RIB_END.map(([ex, ey], i) => {
  const hx = THORACIC[i][0], hy = THORACIC[i][1] + 10, bulge = 34 * Math.min(1, (i + 1) / 5)
  return [[hx, hy], [hx + (ex - hx) * .2 + bulge, hy + (ey - hy) * .3], [hx + (ex - hx) * .6 + bulge * 1.2, hy + (ey - hy) * .68], [ex, ey]]
})
const STERNUM: XY[] = [[-336,270],[-322,284],[-306,310],[-285,336],[-262,358],[-240,374],[-215,389],[-195,397],[-170,402],[-150,405],[-122,409],[-94,411]]

/** žeberní oblouk od hrudní kosti nahoru k 12. žebru */
const ARCH: XY[] = [[-150,405],[-122,396],[-96,378],[-68,357],[-40,327]]

function ribcage(a: Angles) {
  const at = (pts: XY[]) => d(curve(pts).map(([x, y]) => {
    const [fx, fy] = fit('x', x, y)
    return tr({ b: 'x', x: fx, y: fy, w: null }, a)
  }))
  // protější žebra jsou vzadu ve stínu
  let h = `<g opacity=".55" transform="translate(13 -4)">${RIBS.map((r) => line(at(r), '#6d6a62', 5.4, 1) + line(at(r), '#bdb8aa', 2.4, 1, -.6, -.8)).join('')}</g>`
  h += rod(at(ARCH), 7.2, CART_ROD)
  RIB_END.forEach(([jx, jy, cx, cy], i) => {
    h += rod(at([[jx, jy], [(jx + cx) / 2 - 3, (jy + cy) / 2 + 3], [cx, cy]]), 6.8, CART_ROD)
    h += rod(at(RIBS[i]), 7.6, BONE_ROD)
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
    // nosič (atlas): bez trnu, oblouk a široké křídlo dozadu dolů
    return B('M-14-8C-12-16 2-19 10-14C14-10 13-5 12-1C16 4 20 11 19 17C12 19 3 16-5 14C-10 12-12 7-11 4C-15 2-16-3-14-8Z', {
      max: 9,
      marks: [ridge('M-9-3C0-5 9 1 15 12', 6, 3), groove('M-5 10C3 12 11 15 17 14'), pit(-7, -10, 2.4, 2), pit(9, 10, 2, 2), groove('M-12-5C-15-1-14 3-11 4')],
    })
  }
  if (i === 5) {
    // čepovec (axis): jedna kost, dlouhé tělo a hřebenovitý trn, který přesahuje nad nosič; vzadu krátký příčný výběžek
    return B('M-25-13C-20-21-6-23 8-21C16-19 21-16 20-12C17-10 15-9 14-6C16 0 16 5 14 8L19 12C13 12 7 9 3 8C-4 7-10 7-15 9C-19 5-20-2-17-7C-20-9-23-10-25-13Z', {
      max: 9,
      marks: [groove('M-15-6C-6-8 5-8 13-6'), ridge('M-20-14C-10-19 4-19 16-16', 5, 2.4), ridge('M-14 5C-4 3 6 4 15 10', 4, 1.8), bump(14, -12, 3.4, 2.4, 2.4, 30), bump(-14, 1, 3, 4.6, 2.6)],
    })
  }
  // 3.–7. obratel: trn (dozadu vyšší) a jeden obrys s kloubními výběžky, tělem a příčným výběžkem
  const h = [24, 14, 10, 6, 3][i]
  const spine = B(`M-4-10C-5 ${-10 - h * .5}-6 ${-10 - h}-3 ${-11 - h}C0 ${-12 - h} 3 ${-10 - h} 3 ${-8 - h * .6}L5-10Z`, { max: 4 })
  // spodní okraj: 7. má jen krátký výběžek, 6. velkou ploténku, 3.–5. ploténku se dvěma hrboly
  const low = i === 0 ? 'C9 9 6 9 3 10C2 13-1 14-3 12C-4 9-7 9-11 8'
    : i === 1 ? 'C11 11 11 15 10 17C3 19-5 19-11 17C-12 14-12 11-11 8'
    : 'C12 10 15 12 14 15C10 13 6 11 2 11C-2 11-7 11-11 14C-13 12-12 10-11 8'
  const body = B(`M-13-11C-10-15-6-14-3-11L4-11C7-14 11-15 14-12C13-9 11-8 11-7C13-1 13 5 11 8${low}C-14 4-14-2-12-5C-13-7-14-9-13-11Z`, {
    max: 9,
    marks: [
      groove('M-11-5C-4-4 4-4 10-6'), ridge('M-12-10C-13-5-13 3-10 8', 3.6, 2), ridge('M13-11C12-4 13 3 11 8', 3.6, 2),
      ...(i === 0 ? [pit(8, 3, 2.6, 3.4)] : [ridge(i === 1 ? 'M-11 9C-3 5 4 6 11 10' : 'M-11 10C-4 4 4 5 13 13', 4, 2.2), pit(-1, 1, 2.6, 1.9)]),
    ],
  })
  return spine + body
}
function cervical([x, y, r]: (typeof CERVICAL)[number], i: number) {
  const [cx, cy, dr] = place('n', x, y)
  // čepovec je nejdelší krční obratel
  return `<g transform="translate(${cx} ${cy}) rotate(${r + dr}) scale(${i === 5 ? 1.5 : 1.32})">${turned(r + dr, () => cervicalShape(i))}</g>`
}

const SACRUM = 'M212 118L228 101C234 97 241 101 240 108C246 99 257 100 258 112C265 106 275 109 276 120C284 116 295 120 296 128L309 136C307 146 297 149 288 146L218 139Z'
/** ocasní obratle od kořene ke špičce: začátek a konec těla */
const TAIL = [[310,138,329,140],[332,141,351,143],[354,144,372,147],[375,148,392,153],[395,154,411,160],[414,163,427,171],[430,174,440,185],[442,188,450,202],[452,206,458,221],[459,225,463,241],[464,245,467,262],[468,266,470,284],[470,288,472,306],[472,310,474,329],[474,333,476,352],[476,356,477,375],[478,379,479,398],[480,402,482,420],[483,424,486,441],[487,445,491,461],[492,465,496,480],[497,483,503,496],[505,499,514,508]]

/** bedra od 4. obratle a křížová kost: to, co drží pánevní končetinu */
function loin(a: Angles) {
  const back = (x: number, y: number) => turn(a.back * backShare(fit('x', x, y)[0]), J.back)
  return [[96,113,5],[133,116,9],[170,122,13],[204,130,17]].map(([x, y, r]) => g(back(x, y), vert(x, y, r))).join('')
    + g(turn(a.back, J.back), B(bend(SACRUM, 'x'), {
      max: 8,
      marks: [ridge(bend('M224 114C245 110 272 118 300 135', 'x'), 5, 2.2), ...[[236,120],[258,127],[281,133]].map(([x, y]) => {
        const [fx, fy] = fit('x', x, y)
        return pit(+fx.toFixed(1), +fy.toFixed(1), 3.2, 4.4)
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
  const lig = d(curve(L('n-442,52 n-424,72 n-400,96 x-344,80').map((p) => tr(p, a))))
  return rod(lig, 5.2, LIG_ROD)
    // nosič se kreslí před čepovcem, jehož trn leží přes něj
    + [0, 1, 2, 3, 4, 6, 5].map((i) => g(turn(a.neck * neckShare(...fit('n', CERVICAL[i][0], CERVICAL[i][1])), J.neck), cervical(CERVICAL[i], i))).join('')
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
const CRANIUM = 'M-706 37C-699 27-684 22-668 19C-650 15-634 6-624-6C-612-22-600-36-584-44C-566-52-540-55-518-53C-500-50-482-42-470-32C-461-28-462-19-468-17C-472-6-469 6-474 17C-478 25-470 28-465 34C-461 42-468 49-477 46C-476 55-478 63-484 68C-487 62-489 58-492 56C-496 66-510 67-515 57C-527 55-540 58-550 62C-566 66-590 68-612 68C-640 69-664 68-684 68C-696 70-708 70-712 64C-714 56-711 49-705 47C-699 45-695 43-693 40C-696 39-700 38-706 37Z'
/** přední a horní okraj větve čelisti, která leží přes lebku */
const RAMUS_EDGE = 'M-552 68C-546 52-544 36-541 24C-538 10-534 1-524 0C-514-1-509 8-510 18C-509 30-506 41-499 45C-491 46-489 56-497 60C-508 63-512 72-506 80C-500 86-490 85-488 92C-486 99-497 101-506 99C-516 104-526 107-538 108'
const ORBIT = 'M-596 4C-597-10-586-19-573-19C-564-19-558-16-554-9C-556 3-557 13-561 22C-567 27-577 28-586 24C-593 19-595 12-596 4Z'
const MANDIBLE = 'M-700 86C-704 80-700 76-692 76C-670 78-640 80-610 80C-590 80-572 79-558 76C-550 64-546 44-541 24C-538 10-534 1-524 0C-514-1-509 8-510 18C-509 30-506 41-499 45C-491 46-489 56-497 60C-508 63-512 72-506 80C-500 86-490 85-488 92C-486 99-497 101-506 99C-520 106-540 108-560 106C-590 103-630 101-660 98C-680 97-696 94-700 86Z'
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
  const hyoid = [[-504,61,-508,87],[-508,88,-517,108],[-517,109,-521,121],[-520,122,-507,122],[-506,122,-490,129]].map(([x, y, c, e]) => B(long(x, y, c, e, 6, 3.6, 6), { mat: 'cart' })).join('')
  const cranium = B(CRANIUM, {
    max: 15,
    marks: [
      // nosní otvor
      { d: 'M-705 38C-700 39-696 39-694 40C-697 43-700 45-704 46C-707 44-708 41-705 38Z', h: -7, s: .8, k: .8 },
      // očnice s vyvýšeným okrajem; dozadu ji uzavírá jen vaz
      ridge(ORBIT, 5.5, 3.2), { d: ORBIT, h: -13, s: 2.6, k: .6 }, dip('M-592 4C-592-8-583-15-572-15C-580-9-584 2-581 18C-587 16-591 11-592 4Z', 5, 4, .5),
      // spánková jáma, spánková čára, týlní hřebeny
      dip('M-556-12C-548-32-522-44-498-41C-478-36-474-16-480 4C-484 20-492 30-500 36C-520 32-545 28-560 24C-556 12-554 0-556-12Z', 5, 8, .08),
      ridge('M-558-14C-548-36-522-48-494-48', 4.5, 2.6), ridge('M-489-42C-475-30-472-14-480 2', 5.5, 3.2), ridge('M-470-30C-476-18-478-2-480 12C-484 24-488 36-480 46', 4, 2.2),
      // švy čenichu a čela
      groove('M-699 38C-676 28-652 22-622 0', 1), groove('M-690 43C-682 52-678 60-678 67', 1), groove('M-600-30C-590-24-578-24-566-28', .9), groove('M-546-51C-540-42-541-34-547-28', .8), groove('M-514 57C-508 50-497 50-492 56', 1),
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
const SCAPULA = 'M-272 246C-282 236-280 222-284 208C-292 186-298 162-288 134C-280 112-262 96-240 94C-216 90-186 94-166 104C-150 112-132 122-130 134C-134 146-160 160-182 182C-204 202-226 224-240 240C-248 250-252 262-262 264C-272 264-276 256-272 246Z'
const HUMERUS = 'M-297 248C-300 234-286 228-274 240C-264 236-246 240-242 254C-238 266-246 274-242 284C-228 300-206 328-188 352C-174 368-160 376-148 378C-136 380-132 396-138 406C-144 418-160 420-170 412C-180 402-176 390-184 380C-204 356-232 328-256 308C-266 300-272 296-280 288C-292 276-296 262-297 248Z'
const ULNA = 'M-130 370C-118 366-112 374-116 382C-122 388-132 392-134 402C-136 414-140 424-138 440C-138 480-142 540-146 586C-146 596-156 598-158 590C-156 560-156 520-156 480C-156 450-156 430-150 420C-142 416-140 404-142 396C-144 384-138 372-130 370Z'
const RADIUS = 'M-178 400C-170 394-156 398-154 408C-154 416-160 422-160 434C-162 480-158 540-152 578C-148 590-156 598-166 598C-176 598-182 592-180 580C-176 540-180 480-180 440C-180 424-184 416-184 410C-184 404-182 402-178 400Z'

const scapula = (medial: boolean) => B(SCAPULA, {
  max: 6,
  marks: medial
    ? [ridge('M-256 118C-226 130-190 128-152 118', 6, 2), ridge('M-262 240C-254 200-240 160-214 126', 4, 1.4), ridge('M-266 232C-272 196-270 160-252 122', 4, 1.4), ridge('M-254 240C-224 204-192 176-160 146', 4, 1.4), pit(-279, 240, 5, 7)]
    : [
        // jámy nad a pod hřebenem
        dip('M-210 112C-240 106-268 118-278 140C-284 170-276 200-270 214C-252 192-232 156-210 112Z', 2.4, 8),
        dip('M-176 110C-156 116-142 126-142 134C-160 156-200 194-232 222C-222 196-200 156-176 110Z', 2.4, 8, .05),
        // hřeben lopatky: dole vyšší, uprostřed s hrbolem, končí nadpažkem s háčkovitým výběžkem
        { d: 'M-192 96C-198 116-212 146-230 176C-243 198-256 216-266 229C-271 235-274 243-270 248C-266 250-262 244-261 238C-256 236-251 230-251 224C-243 212-232 192-221 178C-211 172-207 162-209 150C-201 132-190 114-184 100C-185 95-189 94-192 96Z', h: 7, s: 1.6 },
        ridge('M-191 101C-199 120-213 148-230 176C-242 196-254 214-265 230', 4, 2.4), bump(-264, 238, 5, 9, 2.4, 35),
        // krček, kloubní jamka, hrbol pro dvojhlavý sval a zesílené okraje
        groove('M-270 258C-263 264-255 262-251 255', 1.8), bump(-274, 250, 4, 5, 3), groove('M-278 214C-282 228-280 240-274 248'),
        ridge('M-136 139C-152 157-176 177-196 195C-214 212-228 229-242 241', 7, 1.8), ridge('M-281 138C-276 170-272 196-268 214', 4, 1),
      ],
}) + cart('M-264 99C-224 84-172 96-133 127', 4.4)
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
const forearm = () => B(ULNA, { max: 8, marks: [groove('M-146 424C-150 470-150 530-151 582'), bump(-124, 377, 8, 7, 2.4), groove('M-126 376C-130 384-138 388-138 398')] })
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
const HIP_BONE='M214 88C198 92 188 104 188 118C188 130 192 138 202 141C220 146 238 156 250 166C262 176 270 190 275 204C280 218 290 228 303 230C320 232 340 235 356 231C370 227 382 222 390 221C398 221 408 215 411 207C414 199 406 190 395 190C383 190 370 185 356 176C342 166 334 156 321 150C312 146 304 144 297 146C286 148 274 142 266 130C260 118 252 106 240 100C232 92 223 86 214 88Z'
// pánevní kost s ucpaným otvorem, kterým je opravdu vidět skrz
const HOLE='M365 217.2C361.1 230.6 347.2 236.6 334 230.6C320.8 224.6 311.1 208.8 315 202.8C318.9 189.4 332.8 183.4 346 189.4C359.2 195.4 368.9 204.4 365 217.2Z'
const hipBone=(marks: Look['marks'])=>B(bend(HIP_BONE, 'p'), { max: 9, holes: [bend(HOLE, 'p')], marks }, bend(HIP_BONE + HOLE, 'p'))
/** hrana na pánvi zapsaná v původní kresbě */
const crest=(path: string, w=4, h=1.8)=>ridge(bend(path,'p'), w, h)
// zevnitř: kloubní plocha pro křížovou kost, obloukovitá čára a spona pánevní; kloubní jamka je na druhé straně
const pelvisInner=()=>{
  const [x,y,r]=place('p',219,120)
  return hipBone([
    dip(ell(x,y,18,11,38+r), 1.6, 3, .14), crest('M201 108C212 111 226 120 235 133'),
    crest('M234 139C252 160 266 184 278 212', 5, 2), crest('M303 225C322 229 344 231 362 227', 6, 2.4),
    crest('M321 157C338 173 368 189 404 201'), crest('M317 204C325 195 349 196 365 209C368 219 356 225 343 224', 4, 1.6),
  ])
}
const pelvis=()=>{
  const [x,y]=place('p',298,178)
  return hipBone([
    // lopata kyčelní kosti je mírně prohloubená, na okraji zesílená
    dip(bend('M206 102C226 112 250 140 262 164C242 160 218 146 202 130C195 118 197 106 206 102Z','p'), 3.5, 8, .05),
    crest('M206 95C219 102 234 118 246 137C256 153 268 163 281 169'), crest('M197 110C205 129 217 142 232 151'),
    crest('M212 91C198 97 191 108 191 123', 7, 2.8), crest('M321 157C338 173 368 189 404 201', 5, 2.2),
    crest('M317 204C325 195 349 196 365 209C368 219 356 225 343 224', 4, 1.6),
    // kloubní jamka kyčle
    ridge(ell(x,y,16,16), 6, 3.4), { d: ell(x,y,13,13), h: -9, s: 2.4, k: .42 },
  ])
}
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

function hindLimb(a: Angles, medial: boolean) {
  const B0 = turn(a.back, J.back), { thigh, shank } = hindLeg(a, medial)
  // zvenku sedí hlavice v jamce na pánvi; zevnitř je pánev před stehenní kostí
  return (medial ? thigh + g(B0, pelvisInner()) : g(B0, pelvis()) + thigh + g(B0, line(bend('M281 185C274 166 290 155 304 157C311 159 316 162 318 167', 'p'), '#5d4c31', 2.2, .5) + line(bend('M281 185C274 166 290 155 304 157C311 159 316 162 318 167', 'p'), '#fff8e6', 1.4, .75, -.6, -1.2)))
    + lig(a, 'p303,142 p355,167 p405,198', 3)
    + shank
}

/** protější končetiny: pes mírně vykročený, takže jsou za bližšími vidět */
function farLimbs(a: Angles) {
  const rest = { ...REST, back: a.back }
  const fore: Angles = { ...rest, scap: -10, elb: -16, carp: 30 }, hind: Angles = { ...rest, hip: 35, stifle: -14, hock: 6 }
  // lopatka protější nohy je schovaná za hrudníkem, kreslí se jen od ramene dolů
  toneNow = .7
  const front = foreLimb(fore, false, false), leg = hindLeg(hind, false)
  toneNow = 1
  return `<g opacity=".88">${g('translate(-3 -13)', front)}${g('translate(-8 13)', leg.thigh + leg.shank)}</g>`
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
  fore: [[-326, 745, 74, 1], [-190, 728, 64, .7]],
  hind: [[436, 762, 74, 1], [188, 737, 64, .7]],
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
const TOP = 'p72,82 p150,68 p232,83 p300,107 p352,119 q416,146~.5 q453,170 q475,214 q486,270 q490,340 q495,412 q505,462 q523,502 q522,517 q510,521 q497,507 q483,466 q471,412 q466,345 q463,276 q456,230 q448,209 p440,212'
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
    html: `<defs><linearGradient id="pitva-bone" x1="0" y1="0" x2="1" y2=".55"><stop offset="0" stop-color="#cdc5b2"/><stop offset=".3" stop-color="#fffcf4"/><stop offset=".66" stop-color="#ece6d6"/><stop offset="1" stop-color="#aba38f"/></linearGradient>`
      // perleťový lesk povázek
      + `<linearGradient id="pitva-fascia" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#d9c7a7"/><stop offset=".35" stop-color="#c2a985"/><stop offset=".6" stop-color="#d2bc99"/><stop offset="1" stop-color="#a48d6c"/></linearGradient></defs>`
      + `<path class="skin" d="${d(curve(outline.concat([outline[0]])))}Z" fill="#ffffff" fill-opacity="${medial ? .14 : 0}" stroke="#56616a" stroke-opacity="${medial ? .4 : 0}" stroke-width="1.5"/>`,
  }
  const backdrop: Layer = { key: 'bg', z: -30, html: BACKDROP + floor(view, medial) }
  if (medial) {
    if (view === 'hk') return [backdrop, skin, { key: 'fore', z: 10, html: foreLimb(a, true), fit: true }]
    return [backdrop, skin, { key: 'loin', z: 0, html: loin(a) }, tail(a), { key: 'hind', z: 10, html: hindLimb(a, true), fit: true }]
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
