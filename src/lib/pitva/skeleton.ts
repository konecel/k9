// Kostra a obrys psa jako SVG, po vrstvách: svaly se kreslí mezi ně.
import { HEAD as SKULL, JAW_OPEN, LIMB, fit, matrix } from './pose'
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
const B = (path: string, fill = 'url(#pitva-bone)') => `<path d="${path}" fill="${fill}" stroke="${EDGE}" stroke-width="1.2" stroke-linejoin="round"/>`
const line = (path: string, col = '#948b77', w = 1.1, op = .85) => `<path d="${path}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`
const cart = (path: string) => line(path, '#a9cfe4', 3, .95)
const oval = (x: number, y: number, rx: number, ry: number, fill = '#69655c', op = .8, r = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})" fill="${fill}" opacity="${op}"/>`
const ball = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#pitva-bone)" stroke="${EDGE}" stroke-width="1.2"/>`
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
const SHADE = ['#bcb5a5', '#d3ccbb', 'url(#pitva-bone)', 'url(#pitva-bone)']

/** kůstka od kloubu ke kloubu s mezerou pro kloubní štěrbinu; a, s, b = šířka na začátku, uprostřed a na konci */
function phalanx([px, py]: XY, [qx, qy]: XY, a: number, s: number, b: number, fill: string) {
  const T = Math.hypot(qx - px, qy - py), ux = (qx - px) / T, uy = (qy - py) / T
  return B(long(px + ux * 1.2, py + uy * 1.2, qx - ux * 2.4, qy - uy * 2.4, a, s, b), fill)
}
/** poslední článek s drápem: od kloubu ke špičce, hřbet drápu klenutý nahoru */
function ungual([px, py]: XY, [qx, qy]: XY, fill: string) {
  const T = Math.hypot(qx - px, qy - py), ux = (qx - px) / T, uy = (qy - py) / T
  // t = podél prstu, h = od osy ke hřbetu
  const at = (t: number, h: number) => `${(px + ux * T * t - uy * h).toFixed(1)} ${(py + uy * T * t + ux * h).toFixed(1)}`
  return `<path d="M${at(.34, 3.6)}C${at(.62, 6.4)} ${at(.94, 3.6)} ${at(1, -1.8)}C${at(.86, .4)} ${at(.66, -1)} ${at(.4, -2.8)}Z" fill="#a99c82" stroke="${EDGE}" stroke-width=".9" stroke-linejoin="round"/>`
    + B(`M${at(.02, 3.4)}C${at(.1, 5.4)} ${at(.26, 5.8)} ${at(.4, 3.6)}L${at(.5, .6)}L${at(.38, -2.8)}C${at(.26, -3.8)} ${at(.12, -4)} ${at(.02, -3.4)}C${at(-.07, -1.4)} ${at(-.07, 1.4)} ${at(.02, 3.4)}Z`, fill)
}
/** záprstní kost, sezamská kůstka za kloubem a tři články */
const ray = ([base, mcp, pip, dip, tip]: Ray, fill: string) =>
  phalanx(base, mcp, 9.5, 6, 9, fill) + ball(mcp[0] + 6, mcp[1] + 4, 3.2)
  + phalanx(mcp, pip, 9, 5.6, 7.6, fill) + phalanx(pip, dip, 7.6, 5, 7, fill) + ungual(dip, tip, fill)
function digits(rays: Ray[], medial: boolean, dewclaw?: [XY, XY, XY, XY]) {
  const thumb = dewclaw
    ? phalanx(dewclaw[0], dewclaw[1], 8, 5, 7, SHADE[1]) + phalanx(dewclaw[1], dewclaw[2], 6.5, 4.5, 6, SHADE[1]) + ungual(dewclaw[2], dewclaw[3], SHADE[1])
    : ''
  // zvenku je nejblíž 5. prst a palec je úplně vzadu, zevnitř je to naopak
  return medial ? [...rays].reverse().map((r, i) => ray(r, SHADE[i])).join('') + thumb : thumb + rays.map((r, i) => ray(r, SHADE[i])).join('')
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

const thick = (path: string, edge: string, fill: string, w: number) => line(path, edge, w, 1) + line(path, fill, w - 2.4, 1)

const CART_EDGE = '#6f95ae', CART = '#c9e0ef'

function ribcage(a: Angles) {
  const at = (pts: XY[]) => d(curve(pts).map(([x, y]) => {
    const [fx, fy] = fit('x', x, y)
    return tr({ b: 'x', x: fx, y: fy, w: null }, a)
  }))
  // protější žebra prosvítají za bližšími a dávají hrudníku hloubku
  let h = `<g opacity=".45" transform="translate(13 -4)">${RIBS.map((r) => line(at(r), '#dfe2df', 4.2, 1)).join('')}</g>`
  h += thick(at(ARCH), CART_EDGE, CART, 7)
  RIB_END.forEach(([jx, jy, cx, cy], i) => {
    h += thick(at([[jx, jy], [(jx + cx) / 2 - 3, (jy + cy) / 2 + 3], [cx, cy]]), CART_EDGE, CART, 6.6)
    h += thick(at(RIBS[i]), EDGE, '#ebe5d6', 7) + line(at(RIBS[i]), '#fffdf7', 1.6, .85)
  })
  for (let i = 1; i < STERNUM.length; i++) {
    const [p, q] = [STERNUM[i - 1], STERNUM[i]]
    h += thick(at([p, q]), CART_EDGE, CART, 8) + thick(at([[p[0] + (q[0] - p[0]) * .07, p[1] + (q[1] - p[1]) * .07], [p[0] + (q[0] - p[0]) * .93, p[1] + (q[1] - p[1]) * .93]]), EDGE, '#e5dfd0', 9.5)
  }
  // mečovitá chrupavka
  h += thick(at([STERNUM.at(-1)!, [-80, 413]]), CART_EDGE, CART, 8)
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
    + `C${x - 15} ${y + 6} ${x - 15} ${y} ${x - 12} ${y - 5}C${x - 14} ${y - 6} ${x - 14} ${y - 8} ${x - 13} ${y - 9}Z`, 'x'))
    // hrana dlouhého trnu, šev oblouku s tělem a jamka pro žeberní hrbolek
    + (H > 26 ? line(bend(`M${tx + 4} ${tip + 4}L${x + 1} ${base - 3}`, 'x'), undefined, 1, .45) : '')
    + line(bend(`M${x - 10} ${y - 4}C${x - 3} ${y - 2} ${x + 4} ${y - 2} ${x + 10} ${y - 4}`, 'x'), undefined, 1, .6)
    + oval(+ox.toFixed(1), +oy.toFixed(1), 4, 3, '#8f8774', .55)
}

// bederní obratel: trn skloněný dopředu, kloubní výběžky a tělo jedním obrysem, přes něj příčný výběžek
const vert = (x: number, y: number, r: number) => {
  const [cx, cy, dr] = place('x', x, y)
  return `<g transform="translate(${cx} ${cy}) rotate(${r + dr}) scale(1.08)">`
  + B('M-18-11C-19-15-15-17-11-14C-13-18-15-22-16-26C-14-31-4-31 0-27C2-21 5-17 8-13C11-14 16-14 19-10C18-9 17-8 16-8C20-3 20 4 17 11C6 6-6 6-17 11C-20 4-20-5-18-11Z')
  + line('M-13-27C-8-23-4-16-3-10', undefined, 1, .45) + line('M-15-5C-5-2 5-2 16-5', undefined, 1.1, .7) + line('M8-8L18-7', undefined, 1, .5)
  + B('M-4-2C-13 3-21 12-26 23C-22 28-15 21-8 15C-2 10 4 6 10 3C7-1 1-3-4-2Z')
  + line('M-19 20C-13 13-6 7 3 2', undefined, 1, .5) + `</g>`
}

/** krční obratle od 7. k 1.: střed a natočení */
const CERVICAL: [number, number, number][] = [[-360,171,-4],[-382,163,30],[-402,147,45],[-420,125,54],[-436,101,58],[-452,73,61],[-468,45,54]]
/** tvar krčního obratle v místních souřadnicích: +x míří dozadu k hrudníku, -y ke hřbetu; i = 0 je 7. obratel, 6 nosič */
function cervicalShape(i: number) {
  if (i === 6) {
    // nosič (atlas): bez trnu, oblouk a široké křídlo dozadu dolů
    return B('M-14-8C-12-16 2-19 10-14C14-10 13-5 12-1C16 4 20 11 19 17C12 19 3 16-5 14C-10 12-12 7-11 4C-15 2-16-3-14-8Z')
      + line('M-9-3C0-5 9 1 15 12', undefined, 1.4, .85) + line('M-5 10C3 12 11 15 17 14', undefined, 1, .5)
      + oval(-7, -10, 2.4, 2) + oval(9, 10, 2, 2) + line('M-12-5C-15-1-14 3-11 4')
  }
  if (i === 5) {
    // čepovec (axis): jedna kost, dlouhé tělo a hřebenovitý trn, který přesahuje nad nosič; vzadu krátký příčný výběžek
    return B('M-25-13C-20-21-6-23 8-21C16-19 21-16 20-12C17-10 15-9 14-6C16 0 16 5 14 8L19 12C13 12 7 9 3 8C-4 7-10 7-15 9C-19 5-20-2-17-7C-20-9-23-10-25-13Z')
      + line('M-15-6C-6-8 5-8 13-6', undefined, 1.2, .8) + line('M-20-13C-10-18 4-18 15-16', undefined, 1.1, .65)
      + line('M-4 5C3 4 10 6 15 10', undefined, 1.2, .8) + oval(14, -12, 3.4, 2.4, '#bdb5a2', .9, 30) + oval(-14, 1, 3, 4.6, '#e9e3d3', 1)
  }
  // 3.–7. obratel: trn (dozadu vyšší) a jeden obrys s kloubními výběžky, tělem a příčným výběžkem
  const h = [24, 14, 10, 6, 3][i]
  const spine = B(`M-4-10C-5 ${-10 - h * .5}-6 ${-10 - h}-3 ${-11 - h}C0 ${-12 - h} 3 ${-10 - h} 3 ${-8 - h * .6}L5-10Z`)
  // spodní okraj: 7. má jen krátký výběžek, 6. velkou ploténku, 3.–5. ploténku se dvěma hrboly
  const low = i === 0 ? 'C9 9 6 9 3 10C2 13-1 14-3 12C-4 9-7 9-11 8'
    : i === 1 ? 'C11 11 11 15 10 17C3 19-5 19-11 17C-12 14-12 11-11 8'
    : 'C12 10 15 12 14 15C10 13 6 11 2 11C-2 11-7 11-11 14C-13 12-12 10-11 8'
  const body = B(`M-13-11C-10-15-6-14-3-11L4-11C7-14 11-15 14-12C13-9 11-8 11-7C13-1 13 5 11 8${low}C-14 4-14-2-12-5C-13-7-14-9-13-11Z`)
  const ridge = line('M-11-5C-4-4 4-4 10-6', undefined, 1, .6)
    + (i === 0 ? oval(8, 3, 2.6, 3.4, '#8f8774', .65) : line(i === 1 ? 'M-11 8C-3 5 4 6 11 9' : 'M-11 9C-4 4 4 5 12 12', undefined, 1.2, .8) + oval(-1, 1, 2.6, 1.9))
  return spine + body + ridge
}
function cervical([x, y, r]: (typeof CERVICAL)[number], i: number) {
  const [cx, cy, dr] = place('n', x, y)
  // čepovec je nejdelší krční obratel
  return `<g transform="translate(${cx} ${cy}) rotate(${r + dr}) scale(${i === 5 ? 1.5 : 1.32})">${cervicalShape(i)}</g>`
}

const SACRUM = 'M212 118L228 101C234 97 241 101 240 108C246 99 257 100 258 112C265 106 275 109 276 120C284 116 295 120 296 128L309 136C307 146 297 149 288 146L218 139Z'
/** ocasní obratle od kořene ke špičce: začátek a konec těla */
const TAIL = [[310,138,329,140],[332,141,351,143],[354,144,372,147],[375,148,392,153],[395,154,411,160],[414,163,427,171],[430,174,440,185],[442,188,450,202],[452,206,458,221],[459,225,463,241],[464,245,467,262],[468,266,470,284],[470,288,472,306],[472,310,474,329],[474,333,476,352],[476,356,477,375],[478,379,479,398],[480,402,482,420],[483,424,486,441],[487,445,491,461],[492,465,496,480],[497,483,503,496],[505,499,514,508]]

/** bedra od 4. obratle a křížová kost: to, co drží pánevní končetinu */
function loin(a: Angles) {
  const back = (x: number, y: number) => turn(a.back * backShare(fit('x', x, y)[0]), J.back)
  return [[96,113,5],[133,116,9],[170,122,13],[204,130,17]].map(([x, y, r]) => g(back(x, y), vert(x, y, r))).join('')
    + g(turn(a.back, J.back), B(bend(SACRUM, 'x')) + [[236,120],[258,127],[281,133]].map(([x, y]) => {
      const [fx, fy] = fit('x', x, y)
      return oval(+fx.toFixed(1), +fy.toFixed(1), 3.5, 5, '#8f8774', .6)
    }).join(''))
}

/** ocas je zvlášť: když se hýbe, má zůstat ve výřezu */
const tail = (a: Angles): Layer => ({
  key: 'tail',
  z: 0,
  fit: Math.abs(a.tail) > 1,
  html: g(`${turn(a.back, J.back)} ${turn(a.tail, J.tail)}`, TAIL.map(([x, y, c, e], i) => B(bend(long(x, y, c, e, Math.max(4, 13 - i * .7), Math.max(2.2, 8 - i * .45), Math.max(3.5, 12 - i * .65)), 'q'))).join('')),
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
  return thick(lig, LIG_EDGE, LIG, 6)
    // nosič se kreslí před čepovcem, jehož trn leží přes něj
    + [0, 1, 2, 3, 4, 6, 5].map((i) => g(turn(a.neck * neckShare(...fit('n', CERVICAL[i][0], CERVICAL[i][1])), J.neck), cervical(CERVICAL[i], i))).join('')
    + larynx(a)
}

const LARYNX = place('n', -486, 128)
/** hrtan s hrtanovou příklopkou a začátkem průdušnice; drží se krku jako svaly, které se na něj upínají */
const larynx = (a: Angles) => g(turn(a.neck * neckShare(LARYNX[0], LARYNX[1]), J.neck) + ` translate(${LARYNX[0]} ${LARYNX[1]}) rotate(${45 + LARYNX[2]}) scale(1.4)`,
  [27, 34, 41].map((x) => thick(`M${x}-7C${x + 3}-3 ${x + 3} 3 ${x} 8`, CART_EDGE, CART, 6)).join('')
  + B('M-13-7C-19-11-24-17-23-21C-17-20-11-14-8-10Z', CART)
  + B('M-13-9C-6-13 6-12 12-9C15-3 14 5 10 10C4 13-3 8-8 11C-14 8-16-3-13-9Z', CART)
  + B('M14-9C19-11 23-8 23-1C23 6 20 10 15 10C13 4 12-3 14-9Z', CART)
  + line('M-7-6C-3 0 3 2 9 1', CART_EDGE, 1.1, .8))

// lebka je nakreslená se zavřenou čelistí; body svalů na čelisti (j) jsou o 7° pootevřené, viz pose.ts
const tooth = (path: string) => `<path d="${path}" fill="#fffaf0" stroke="${EDGE}" stroke-width=".8" stroke-linejoin="round"/>`
/** stín prohlubně nebo dutiny */
const hollow = (path: string, fill: string, op: number) => `<path d="${path}" fill="${fill}" opacity="${op}"/>`
/** mozkovna, obličej a týl (bez zubů) */
const CRANIUM = 'M-706 37C-699 27-684 22-668 19C-650 15-634 6-624-6C-612-22-600-36-584-44C-566-52-540-55-518-53C-500-50-482-42-470-32C-461-28-462-19-468-17C-472-6-469 6-474 17C-478 25-470 28-465 34C-461 42-468 49-477 46C-476 55-478 63-484 68C-487 62-489 58-492 56C-496 66-510 67-515 57C-527 55-540 58-550 62C-566 66-590 68-612 68C-640 69-664 68-684 68C-696 70-708 70-712 64C-714 56-711 49-705 47C-699 45-695 43-693 40C-696 39-700 38-706 37Z'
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
  const hyoid = [[-504,61,-508,87],[-508,88,-517,108],[-517,109,-521,121],[-520,122,-507,122],[-506,122,-490,129]].map(([x, y, c, e]) => B(long(x, y, c, e, 6, 3.6, 6), CART)).join('')
  const cranium = B(CRANIUM)
    // nosní otvor, švy obličeje, kořen špičáku a otvor pod očnicí
    + hollow('M-705 38C-700 39-696 39-694 40C-697 43-700 45-704 46C-707 44-708 41-705 38Z', '#3a4256', .8)
    + line('M-699 38C-676 28-652 22-622 0', undefined, 1, .6) + line('M-690 43C-682 52-678 60-678 67', undefined, 1, .55)
    + line('M-687 63C-684 50-674 42-662 41', undefined, 1.6, .3) + oval(-628, 42, 3.4, 4.6, '#474a50', .75)
    // spánková jáma a spánková čára od očnice k hřebenu
    + hollow('M-556-12C-548-32-522-44-498-41C-478-36-474-16-480 4C-484 20-492 30-500 36C-520 32-545 28-560 24C-556 12-554 0-556-12Z', '#8b826c', .42)
    + line('M-558-14C-548-36-522-48-494-48', undefined, 1.4, .7) + line('M-489-42C-475-30-472-14-480 2', undefined, 1.3, .7)
    // týlní kost: hrbol, kloubní hrbol pro atlas, zevní zvukovod a bubínková výduť
    + line('M-470-30C-476-18-478-2-480 12C-484 24-488 36-480 46', undefined, 1.1, .65)
    + oval(-472, 39, 6.5, 8, '#e9e3d3', 1, -20) + line('M-478 33C-470 30-465 37-467 44', EDGE, 1, .8)
    + oval(-492, 31, 4.6, 4, '#3f434c', .95)
    + line('M-514 57C-508 50-497 50-492 56', undefined, 1.1, .7)
    // očnice: nahoře čelní kost s výběžkem, dole jařmová; dozadu je otevřená, uzavírá ji jen vaz
    + `<path d="M-596 4C-597-10-586-19-573-19C-564-19-558-16-554-9C-556 3-557 13-561 22C-567 27-577 28-586 24C-593 19-595 12-596 4Z" fill="#5c574b" stroke="${EDGE}" stroke-width="1.6"/>`
    + hollow('M-592 4C-592-8-583-15-572-15C-580-9-584 2-581 18C-587 16-591 11-592 4Z', '#2f3038', .75)
    + line('M-554-9C-557 4-558 13-561 22', LIG, 2, .9)
    // švy čela
    + line('M-600-30C-590-24-578-24-566-28') + line('M-546-51C-540-42-541-34-547-28', undefined, 1, .5)
  const mandible = B(MANDIBLE)
    // žvýkací jáma s hranou a bradové otvory
    + hollow('M-548 58C-544 42-530 36-518 42C-508 52-509 70-516 84C-528 94-546 92-554 84C-558 76-554 66-548 58Z', '#948a73', .34)
    + line('M-558 76C-548 92-528 98-506 91', undefined, 1.2, .7) + line('M-534 6C-532 22-534 40-546 58', undefined, 1.1, .55)
    + oval(-681, 89, 3.2, 2.4) + oval(-662, 91, 2.2, 1.8)
    // kloubní výběžek
    + oval(-495, 52, 5.5, 7.5, '#e9e3d3', 1, -25) + line('M-499 45C-491 46-489 56-497 60', EDGE, 1.2, 1)
  // tělo čelisti se při sevření zasune za horní čelist; její větev leží před lebkou, tak se kreslí ještě jednou
  const ramus = '<clipPath id="pitva-ramus"><rect x="-562" y="-20" width="110" height="140"/></clipPath><g clip-path="url(#pitva-ramus)">' + mandible + '</g>'
  return g(skullTurn(a), g(jaw, mouth) + g(matrix(SKULL), hyoid) + g(jaw, mandible + LOWER_TEETH.map(tooth).join(''))
    + g(matrix(SKULL), cranium) + g(jaw, ramus) + g(matrix(SKULL), UPPER_TEETH.map(tooth).join('')) + g(jaw, tooth(LOWER_CANINE)))
}
/** jařmový oblouk: kreslí se přes svaly, pod ním prochází spánkový sval ke korunovému výběžku */
const zygoma = (a: Angles) => {
  // horní a dolní hrana zvlášť: vpředu kost splývá s horní čelistí, tak tam obrys není
  const top = 'M-606 36C-598 29-588 30-577 30C-568 29-563 25-559 19C-555 27-548 28-540 29C-524 31-508 37-496 43'
  const low = 'C-490 46-489 51-495 53C-501 53-504 61-508 58C-510 52-520 50-530 50C-548 50-566 52-582 52C-596 52-606 49-612 45'
  return g(`${skullTurn(a)} ${matrix(SKULL)}`,
    `<path d="${top}${low}C-612 41-610 39-606 36Z" fill="url(#pitva-bone)"/>` + line(top + low, EDGE, 1.2, 1)
    + line('M-601 35C-606 40-603 43-609 46', undefined, 1, .6) + line('M-600 41C-578 43-548 38-524 41C-514 43-506 45-498 48', undefined, 1, .5)
    + line('M-530 31L-512 49', undefined, 1, .65))
}

// ---------- hrudní končetina ----------
const SCAPULA = 'M-272 246C-282 236-280 222-284 208C-292 186-298 162-288 134C-280 112-262 96-240 94C-216 90-186 94-166 104C-150 112-132 122-130 134C-134 146-160 160-182 182C-204 202-226 224-240 240C-248 250-252 262-262 264C-272 264-276 256-272 246Z'
const HUMERUS = 'M-297 248C-300 234-286 228-274 240C-264 236-246 240-242 254C-238 266-246 274-242 284C-228 300-206 328-188 352C-174 368-160 376-148 378C-136 380-132 396-138 406C-144 418-160 420-170 412C-180 402-176 390-184 380C-204 356-232 328-256 308C-266 300-272 296-280 288C-292 276-296 262-297 248Z'
const ULNA = 'M-130 370C-118 366-112 374-116 382C-122 388-132 392-134 402C-136 414-140 424-138 440C-138 480-142 540-146 586C-146 596-156 598-158 590C-156 560-156 520-156 480C-156 450-156 430-150 420C-142 416-140 404-142 396C-144 384-138 372-130 370Z'
const RADIUS = 'M-178 400C-170 394-156 398-154 408C-154 416-160 422-160 434C-162 480-158 540-152 578C-148 590-156 598-166 598C-176 598-182 592-180 580C-176 540-180 480-180 440C-180 424-184 416-184 410C-184 404-182 402-178 400Z'

const scapula = (medial: boolean) => B(SCAPULA) + cart('M-264 99C-224 84-172 96-133 127')
  + (medial
    ? line('M-256 118C-226 130-190 128-152 118', undefined, 2, .6) + line('M-262 240C-254 200-240 160-214 126') + line('M-266 232C-272 196-270 160-252 122') + line('M-254 240C-224 204-192 176-160 146') + oval(-279, 240, 5, 7, '#958d79', .8)
    : hollow('M-184 101C-190 122-202 142-212 156C-214 172-228 190-240 210C-248 222-248 232-254 238C-238 228-214 196-198 170C-190 152-180 126-176 108Z', '#8b826c', .26)
      // hřeben lopatky: dole vyšší, uprostřed s hrbolem, končí nadpažkem s háčkovitým výběžkem
      + B('M-192 96C-198 116-212 146-230 176C-243 198-256 216-266 229C-271 235-274 243-270 248C-266 250-262 244-261 238C-256 236-251 230-251 224C-243 212-232 192-221 178C-211 172-207 162-209 150C-201 132-190 114-184 100C-185 95-189 94-192 96Z')
      + line('M-191 101C-199 120-213 148-230 176C-242 196-254 214-265 229', '#fffaf0', 2.4, .95)
      + line('M-187 103C-198 134-224 180-252 221', undefined, 1, .45) + line('M-261 238C-259 232-255 228-251 224', undefined, 1, .7)
      // krček lopatky, kloubní jamka a hrbol pro dvojhlavý sval
      + line('M-278 214C-282 228-280 240-274 248', undefined, 1.1, .5) + line('M-270 258C-263 264-255 262-251 255', EDGE, 1.4, .9) + oval(-274, 250, 3.6, 4.6, '#e9e3d3', 1)
      + line('M-280 140C-274 170-270 196-266 214') + line('M-156 124C-186 164-214 198-238 224'))
const humerus = (medial: boolean) => B(HUMERUS)
  + (medial
    ? ball(-262, 256, 15) + line('M-280 240C-272 250-270 268-276 280') + oval(-146, 392, 7, 9, '#a19985', .9) + line('M-240 300C-216 322-196 348-178 366')
    : line('M-290 252C-282 262-270 266-256 262') + line('M-270 272C-258 290-244 298-230 308', undefined, 2.2, .7) + line('M-164 399a10 10 0 1 0 20 0a10 10 0 1 0-20 0', undefined, 1.1, .6) + oval(-154, 399, 3, 3, '#958d79', .7) + line('M-176 372C-166 380-162 388-164 398'))
const forearm = () => B(ULNA) + B(RADIUS) + line('M-170 420C-172 470-170 530-168 582', undefined, 1, .45) + line('M-146 424C-150 470-150 530-151 582', undefined, 1, .45)
  + cart('M-178 406C-170 400-160 402-156 408') + line('M-126 376C-130 384-138 388-138 398')
/** zápěstí: horní řada (vřetenní a loketní kost), přídatná kost trčící dozadu a dolní řada; kůstky na sebe těsně doléhají */
const wrist = () =>
  // přídatná zápěstní kost, úpon ohýbače a natahovače na zápěstní straně
  B('M-156 594C-150 588-140 585-135 589C-130 593-131 601-137 603C-142 604-146 601-150 604C-153 607-157 605-157 601Z')
  // horní řada: kost vřeteno-prostřední a loketní
  + B('M-184 601C-182 597-172 598-165 599C-163 604-163 609-167 612C-173 614-180 614-184 610C-186 607-186 604-184 601Z')
  + B('M-165 599C-159 597-153 598-150 601C-148 606-150 611-155 613C-160 614-165 613-167 612C-163 609-163 604-165 599Z')
  // dolní řada: II., III. a IV. zápěstní kost, na IV. se opírají vnější záprstní kosti
  + B('M-184 613C-180 615-176 615-172 613C-171 617-171 621-173 625C-177 627-182 626-184 622Z')
  + B('M-172 613C-169 614-166 613-163 613C-161 618-161 622-163 626C-167 628-170 627-173 625C-171 621-171 617-172 613Z')
  + B('M-163 613C-158 614-153 613-150 612C-147 617-148 623-152 627C-156 629-160 628-163 626C-161 622-161 618-163 613Z')

function foreLimb(a: Angles, medial: boolean, blade = true) {
  const S = turn(a.scap, J.scap), H = `${S} ${turn(a.sho, J.sho)}`, R = `${H} ${turn(a.elb, J.elb)}`, C = `${R} ${turn(a.carp, J.carp)}`
  return (blade ? g(`${S} ${matrix(LIMB.s)}`, scapula(medial)) : '') + g(`${R} ${matrix(LIMB.r)}`, forearm()) + g(`${H} ${matrix(LIMB.h)}`, humerus(medial)) + g(`${C} ${matrix(LIMB.c)}`, wrist()) + g(C, digits(FORE_RAYS, medial, DEWCLAW))
}

// ---------- pánevní končetina ----------
const HIP_BONE='M214 88C198 92 188 104 188 118C188 130 192 138 202 141C220 146 238 156 250 166C262 176 270 190 275 204C280 218 290 228 303 230C320 232 340 235 356 231C370 227 382 222 390 221C398 221 408 215 411 207C414 199 406 190 395 190C383 190 370 185 356 176C342 166 334 156 321 150C312 146 304 144 297 146C286 148 274 142 266 130C260 118 252 106 240 100C232 92 223 86 214 88Z'
// pánevní kost s ucpaným otvorem, kterým je opravdu vidět skrz
const HOLE='M365 217.2C361.1 230.6 347.2 236.6 334 230.6C320.8 224.6 311.1 208.8 315 202.8C318.9 189.4 332.8 183.4 346 189.4C359.2 195.4 368.9 204.4 365 217.2Z'
const hipBone=()=>`<path d="${bend(HIP_BONE + HOLE, 'p')}" fill="url(#pitva-bone)" fill-rule="evenodd" stroke="${EDGE}" stroke-width="1.2" stroke-linejoin="round"/>`
const hole=()=>line(bend('M317 204C325 195 349 196 365 209C368 219 356 225 343 224','p'),undefined,1.4)
// zevnitř: kloubní plocha pro křížovou kost, obloukovitá čára a spona pánevní; kloubní jamka je na druhé straně
const crest=(path: string, w?: number, op?: number)=>line(bend(path,'p'),undefined,w,op)
const pelvisInner=()=>{
  const [x,y,r]=place('p',219,120)
  return hipBone()
  +oval(x,y,18,11,'#b4ac98',.55,38+r)+crest('M201 108C212 111 226 120 235 133')
  +crest('M234 139C252 160 266 184 278 212',2,.55)+crest('M303 225C322 229 344 231 362 227',3.5,.5)
  +crest('M321 157C338 173 368 189 404 201')+hole()
}
const pelvis=()=>{
  const [x,y]=place('p',298,178)
  return hipBone()
  +crest('M206 95C219 102 234 118 246 137C256 153 268 163 281 169')+crest('M197 110C205 129 217 142 232 151')
  +crest('M212 91C198 97 191 108 191 123',3,.5)+crest('M321 157C338 173 368 189 404 201')
  +hole()
  +oval(x,y,17,17,'#a39b87',1)+oval(x,y,12.5,12.5,'#857d6b',.7)
}
const femur=()=>
   B('M-14-6C-16-17-3-20 4-11C6-19 12-24 18-19C25-13 22 2 18 14C16 24 19 30 14 40C9 52 9 80 8 100C7 125 7 145 12 165C16 172 25 176 26 188C27 200 15 209 2 205C-4 202-8 206-14 203C-23 198-23 184-20 170C-17 155-14 140-14 120C-14 90-12 60-12 40C-13 30-18 22-14 13C-11 8-13 3-14-6Z')
  +cart('M-13-8C-13-17-3-18 2-12')+cart('M25 190C25 200 14 207 3 204')+cart('M-19 171C-22 184-21 196-14 201')
  +line('M14-15C18-8 17 4 13 12')+line('M-6 4C2 12 10 12 16 8')+line('M-11 19C-7 28-9 35-11 45')
  +line('M4 172C11 178 12 190 6 197')+line('M-12 174C-6 182-5 194-11 200')+line('M3 50C1 90 1 140 4 160',undefined,1,.45)
  +oval(-7,191,2.8,4)+oval(3,60,1.4,2.6)+ball(23,171,6.5)
// lýtková kost leží na vnější straně, při pohledu zevnitř je schovaná za holenní
const fibula=()=>
   B('M15 30C23 27 26 38 20 46C16 60 15 90 13 120C12 150 10 175 11 190C15 198 13 211 4 210C-2 207 1 196 4 190C6 170 8 140 9 120C10 90 11 60 12 47C9 41 10 32 15 30Z')
     +ball(29,17,4)
const shin=()=>
   B('M-19 14C-9 9 0 17 7 15C11 20 24 21 25 30C25 39 16 43 13 53C9 70 8 95 8 120C8 150 8 170 10 182C14 189 15 197 10 202C4 207-3 199-9 204C-15 202-13 190-10 182C-8 170-8 140-9 115C-10 90-16 71-24 54C-31 44-32 30-29 22C-27 16-23 15-19 14Z')
  +cart('M-16 13C-8 11 0 18 7 16C12 20 19 22 23 26')+cart('M-9 202C-3 199 4 205 9 201')
  +line('M-27 27C-25 50-14 76-7 100')+line('M-28 40C-20 38-13 30-12 17')+line('M4 45C1 80 0 130 0 176',undefined,1,.45)
const tibia=(medial: boolean)=>(medial?fibula()+shin():shin()+fibula())
const tarsus=()=>
   B('M-14 4C-15-7-2-9 5-3C10 2 7 12 2 16C0 23-6 27-12 25C-16 19-15 10-14 4Z')
  +B('M1 14C6 8 12 0 14-12C16-21 22-28 29-24C36-19 32-12 28-8C23 2 20 14 18 26C16 36 8 41 3 34C-1 28-2 20 1 14Z')
  +B('M-14 26C-8 22-1 24 1 29C1 35-4 38-10 37C-15 36-16 30-14 26Z')
  +B('M-13 39C-9 36-3 37-2 42C-3 46-9 48-12 46Z')+B('M0 36C6 33 14 36 14 42C13 49 4 50 0 47C-2 43-2 39 0 36Z')
  +cart('M-13 0C-11-7-2-8 3-4')+line('M24-22C26-17 26-13 24-9')+line('M-9 5C-6 12-6 18-9 22')

const LIG_EDGE = '#8fa9ba', LIG = '#dce8ef'
const lig = (a: Angles, pts: string, w: number) => {
  const path = d(pts.split(' ').map((p) => tr(P(p), a)))
  return line(path, LIG_EDGE, w + 1.6, 1) + line(path, LIG, w, 1)
}

/** noha pod pánví: stehno zvlášť (kreslí se před pánví, nebo za ní) a zbytek od kolene dolů */
function hindLeg(a: Angles, medial: boolean) {
  const [sx, sy] = hipShift(a.back), F = `translate(${sx} ${sy}) ${turn(a.hip, J.hip)}`, K = `${F} ${turn(a.stifle * .7, J.stifle)}`, T = `${F} ${turn(a.stifle, J.stifle)}`, Mt = `${T} ${turn(a.hock, J.hock)}`
  return {
    thigh: g(`${F} ${matrix(LIMB.f)} translate(298 178) rotate(15.2)`, femur()),
    shank: lig(a, 'k217,361 t229,382~.9 t243,401', 7)
      + g(`${T} ${matrix(LIMB.t)} translate(248 362) rotate(-36.4)`, tibia(medial))
      + g(`${Mt} ${matrix(LIMB.m)}`, `<g transform="translate(366 522) rotate(6.5)">${tarsus()}</g>`)
      + g(Mt, digits(HIND_RAYS, medial))
      + g(`${K} ${matrix(LIMB.f)}`, B('M224 336C232 339 229 352 222 363C219 368 213 368 212 361C211 351 216 340 224 336Z') + line('M222 342C217 348 216 355 217 361')),
  }
}

function hindLimb(a: Angles, medial: boolean) {
  const B0 = turn(a.back, J.back), { thigh, shank } = hindLeg(a, medial)
  // zvenku sedí hlavice v jamce na pánvi; zevnitř je pánev před stehenní kostí
  return (medial ? thigh + g(B0, pelvisInner()) : g(B0, pelvis()) + thigh + g(B0, line(bend('M281 185C274 166 290 155 304 157C311 159 316 162 318 167', 'p'), EDGE, 3, .9)))
    + lig(a, 'p303,142 p355,167 p405,198', 3)
    + shank
}

/** protější končetiny: pes mírně vykročený, takže jsou za bližšími vidět */
function farLimbs(a: Angles) {
  const rest = { ...REST, back: a.back }
  const fore: Angles = { ...rest, scap: -10, elb: -16, carp: 30 }, hind: Angles = { ...rest, hip: 35, stifle: -14, hock: 6 }
  // lopatka protější nohy je schovaná za hrudníkem, kreslí se jen od ramene dolů
  const front = foreLimb(fore, false, false), leg = hindLeg(hind, false)
  return `<g opacity=".62">${g('translate(-3 -13)', front)}${g('translate(-8 13)', leg.thigh + leg.shank)}</g>`
}

/** jako v předloze: kosti u země zvolna mizí v pozadí */
const FOG: Layer = {
  key: 'fog',
  z: 12,
  html: `<defs><linearGradient id="pitva-fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3452" stop-opacity="0"/><stop offset="1" stop-color="#0c1c37" stop-opacity=".3"/></linearGradient></defs>`
    + `<rect x="-5000" y="450" width="10000" height="320" fill="url(#pitva-fog)" pointer-events="none"/>`,
}

/** tmavé pozadí, na kterém vyniknou světlé kosti */
const BACKDROP = `<defs><linearGradient id="pitva-bg" gradientUnits="userSpaceOnUse" x1="0" y1="-180" x2="0" y2="740"><stop offset="0" stop-color="#43607a"/><stop offset=".45" stop-color="#2b4561"/><stop offset="1" stop-color="#0e1f3b"/></linearGradient></defs>`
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
    html: `<defs><linearGradient id="pitva-bone" x1="0" y1="0" x2="1" y2=".55"><stop offset="0" stop-color="#cdc5b2"/><stop offset=".3" stop-color="#fffcf4"/><stop offset=".66" stop-color="#ece6d6"/><stop offset="1" stop-color="#aba38f"/></linearGradient></defs>`
      + `<path class="skin" d="${d(curve(outline.concat([outline[0]])))}Z" fill="#cfe0f2" fill-opacity="${medial ? .07 : 0}" stroke="#b4cbe4" stroke-opacity="${medial ? .34 : 0}" stroke-width="1.5"/>`,
  }
  const backdrop: Layer = { key: 'bg', z: -30, html: BACKDROP }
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
