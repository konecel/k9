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

const thoracicSpine = ([x, y, inc, tip]: (typeof THORACIC)[number]) =>
  B(bend(`M${x - 7} ${y - 8}L${x - 4 + inc} ${tip}C${x - 3 + inc} ${tip - 7} ${x + 7 + inc} ${tip - 6} ${x + 8 + inc} ${tip + 3}L${x + 8} ${y - 8}Z`, 'x'))
const thoracicBody = ([x, y]: (typeof THORACIC)[number]) => {
  const [ox, oy] = fit('x', x + 2, y + 2)
  return B(bend(`M${x - 12} ${y - 10}C${x - 5} ${y - 6} ${x + 5} ${y - 6} ${x + 12} ${y - 10}C${x + 15} ${y - 3} ${x + 15} ${y + 5} ${x + 12} ${y + 11}C${x + 5} ${y + 7} ${x - 5} ${y + 7} ${x - 12} ${y + 11}C${x - 15} ${y + 5} ${x - 15} ${y - 3} ${x - 12} ${y - 10}Z`, 'x')) + oval(+ox.toFixed(1), +oy.toFixed(1), 4, 3, '#8f8774', .55)
}

// bederní obratel: trn, tělo, příčný výběžek
const vert = (x: number, y: number, r: number) => {
  const [cx, cy, dr] = place('x', x, y)
  return `<g transform="translate(${cx} ${cy}) rotate(${r + dr}) scale(1.08)">`
  +B('M-11-9L-17-24C-15-30-3-31 1-26L9-9Z')
  +B('M-17-11C-6-7 6-7 17-11C20-4 20 4 17 11C6 5-6 5-17 11C-20 4-20-4-17-11Z')
  +B('M-3-1C-13 4-22 13-25 23C-19 27-8 15 9 3Z')+line('M-14-6C-4-3 6-3 14-6')+`</g>`
}

/** krční obratle od 7. k 1.: střed a natočení */
const CERVICAL: [number, number, number][] = [[-360,171,-4],[-382,163,30],[-402,147,45],[-420,125,54],[-436,101,58],[-452,73,61],[-468,45,54]]
function cervical([x, y, r]: (typeof CERVICAL)[number], i: number) {
  // kloubní výběžky nahoře, protáhlé tělo, příčný výběžek dole
  const body = B('M-12-6C-15-13-8-16-4-10L-2-4Z') + B('M3-5C5-12 12-16 15-11C16-8 14-5 10-4Z')
    + B('M-12-6C-7-3 6-4 11-8C14-3 15 2 12 7C6 4-5 4-11 8C-14 3-15-2-12-6Z')
  const wing = B('M-9 3C-12 9-8 14-2 12C4 11 9 12 14 16C14 10 11 5 7 3Z') + line('M-7 8C-1 8 5 8 10 11')
  const shape =
    i === 6 ? B('M-10-15C2-21 14-16 14-4L10 5C19 14 14 25 2 23C-10 21-17 9-14-3Z') + oval(1, 1, 4, 5) + line('M-4 12C0 17 6 18 10 15')
    : i === 5 ? B('M-21-7C-18-26 7-28 19-14L10-3C0-9-9-8-16-3Z') + body + wing
    : B('M-5-5C-6-13 2-15 5-6Z') + body + wing
  const [cx, cy, dr] = place('n', x, y)
  // čepovec je nejdelší krční obratel
  return `<g transform="translate(${cx} ${cy}) rotate(${r + dr}) scale(${i === 5 ? 1.5 : 1.32})">${shape}</g>`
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
    + THORACIC.map((t) => g(back(t[0], t[1]), thoracicSpine(t))).join('')
    + THORACIC.map((t) => g(back(t[0], t[1]), thoracicBody(t))).join('')
    + [[-15,112,-1],[22,111,0],[59,111,2]].map(([x, y, r]) => g(back(x, y), vert(x, y, r))).join('')
}

// ---------- krk a hlava ----------
function neckBones(a: Angles) {
  const lig = d(curve(L('n-442,52 n-424,72 n-400,96 x-344,80').map((p) => tr(p, a))))
  return thick(lig, LIG_EDGE, LIG, 6)
    + CERVICAL.map((c, i) => g(turn(a.neck * neckShare(...fit('n', c[0], c[1])), J.neck), cervical(c, i))).join('')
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

const tooth = (path: string) => B(path, '#ffffff')
const skullTurn = (a: Angles) => turn(a.neck, J.neck) + ' ' + turn(a.poll, J.poll)
function head(a: Angles) {
  const skull = skullTurn(a)
  // čelist je v klidu lehce pootevřená, aby bylo co zavírat
  const jaw = `${turn(a.jaw, J.jaw)} ${matrix(SKULL)} ${turn(JAW_OPEN, [-505, 50])}`
  const lower = B('M-502 46C-506 38-508 20-516 6C-524 2-534 6-540 18C-546 32-552 50-568 68C-600 74-650 76-690 76C-702 78-708 86-700 92C-690 98-660 98-630 100C-600 102-570 104-548 104C-532 104-520 100-512 94C-500 98-490 92-492 86C-500 80-498 70-496 60C-494 52-498 46-502 46Z')
    + line('M-518 14C-528 34-534 58-532 80C-520 86-508 88-496 86') + line('M-566 70C-548 84-540 92-536 103', undefined, 1, .5) + oval(-662, 87, 3, 2.4)
    + '<path d="M-694 72C-660 76-600 74-562 62L-556 74C-594 86-660 86-692 82Z" fill="#333b50" opacity=".8"/>'
    + tooth('M-692 78C-696 70-694 62-689 58C-685 65-684 72-684 77Z') + [-678,-666,-654,-642,-630,-618,-606,-594,-582].map((x, i) => tooth(`M${x} 78l4 ${-6 - (i === 7 ? 3 : 0)}l5 ${6 + (i === 7 ? 3 : 0)}Z`)).join('')
  // čenich, zlom nad nosem, klenuté temeno a týlní hrbol
  const upper = B('M-712 48C-716 34-704 23-688 22C-670 20-652 14-634 5C-622-2-616-18-602-30C-590-42-572-50-548-51C-524-52-498-50-481-43C-468-37-459-28-466-20C-475-11-469 1-474 11C-478 19-468 31-477 41C-485 49-494 46-496 54C-500 62-516 62-522 54C-530 52-542 56-552 62C-566 70-590 70-610 70C-640 72-680 74-704 68C-712 64-716 56-712 50Z')
    // spánková jáma nad jařmovým obloukem a v ní korunový výběžek čelisti
    + '<path d="M-562-24C-546-38-512-38-493-27C-480-17-481 4-495 22C-512 14-534 10-556 20C-562 8-570-10-562-24Z" fill="#9d9582" opacity=".38"/>'
    + line('M-546 20C-542 2-530-6-519-2C-512 2-508 12-505 22', undefined, 1.3, .7)
    // švy a hřeben
    + line('M-690 40C-664 42-636 38-606 46') + line('M-676 30C-656 24-636 14-622 2', undefined, 1, .55) + line('M-600-28C-590-22-578-20-566-24')
    + line('M-546-48C-538-38-540-30-548-24', undefined, 1, .6) + line('M-489-44C-475-32-473-18-480-4', undefined, 1.3, .75)
    // očnice s okrajem
    + `<path d="M-594 6C-594-8-585-16-573-15C-563-14-558-5-559 6C-562 18-572 24-582 22C-590 19-594 14-594 6Z" fill="#b9b09b" stroke="${EDGE}" stroke-width="2"/>`
    + '<path d="M-590 5C-589-6-582-12-573-11C-581-5-583 5-580 17C-586 15-590 11-590 5Z" fill="#605d55" opacity=".8"/>'
    + oval(-618, 44, 2.6, 4) + oval(-494, 31, 4.2, 3.6, '#474a50', .95)
    + ball(-500, 56, 9) + ball(-478, 36, 7) + oval(-498, 46, 3.4, 4)
    + [-709, -704, -699].map((x) => tooth(`M${x} 66l2 8l3-7z`)).join('')
    + tooth('M-697 68C-695 78-692 85-687 89C-685 82-685 74-686 68Z') + [-681,-669,-657,-645,-633,-621,-608,-594,-582].map((x, i) => tooth(`M${x} 70l4.5 ${7 + (i === 6 ? 5 : 0)}l5 ${-7 - (i === 6 ? 5 : 0)}Z`)).join('')
    + oval(-708, 46, 4, 6, '#545b66', .9, -30)
  // jazylka: řetízek drobných kůstek pod spodinou lebeční
  const hyoid = [[-504,61,-508,87],[-508,88,-517,108],[-517,109,-521,121],[-520,122,-507,122],[-506,122,-490,129]].map(([x, y, c, e]) => B(long(x, y, c, e, 6, 3.6, 6), CART)).join('')
  return g(skull, g(jaw, lower) + g(matrix(SKULL), hyoid + upper))
}
const zygoma = (a: Angles) => g(`${skullTurn(a)} ${matrix(SKULL)}`,
  B('M-606 38C-592 28-574 21-554 20C-534 20-517 26-502 31C-497 36-500 44-509 44C-521 39-533 37-547 39C-564 43-580 52-595 51C-604 49-610 43-606 38Z') + line('M-596 42C-578 32-554 27-534 30C-524 32-515 35-507 38', undefined, 1, .65))

// ---------- hrudní končetina ----------
const SCAPULA = 'M-272 246C-282 236-280 222-284 208C-292 186-298 162-288 134C-280 112-262 96-240 94C-216 90-186 94-166 104C-150 112-132 122-130 134C-134 146-160 160-182 182C-204 202-226 224-240 240C-248 250-252 262-262 264C-272 264-276 256-272 246Z'
const HUMERUS = 'M-297 248C-300 234-286 228-274 240C-264 236-246 240-242 254C-238 266-246 274-242 284C-228 300-206 328-188 352C-174 368-160 376-148 378C-136 380-132 396-138 406C-144 418-160 420-170 412C-180 402-176 390-184 380C-204 356-232 328-256 308C-266 300-272 296-280 288C-292 276-296 262-297 248Z'
const ULNA = 'M-130 370C-118 366-112 374-116 382C-122 388-132 392-134 402C-136 414-140 424-138 440C-138 480-142 540-146 586C-146 596-156 598-158 590C-156 560-156 520-156 480C-156 450-156 430-150 420C-142 416-140 404-142 396C-144 384-138 372-130 370Z'
const RADIUS = 'M-178 400C-170 394-156 398-154 408C-154 416-160 422-160 434C-162 480-158 540-152 578C-148 590-156 598-166 598C-176 598-182 592-180 580C-176 540-180 480-180 440C-180 424-184 416-184 410C-184 404-182 402-178 400Z'

const scapula = (medial: boolean) => B(SCAPULA) + cart('M-264 99C-224 84-172 96-133 127')
  + (medial
    ? line('M-256 118C-226 130-190 128-152 118', undefined, 2, .6) + line('M-262 240C-254 200-240 160-214 126') + line('M-266 232C-272 196-270 160-252 122') + line('M-254 240C-224 204-192 176-160 146') + oval(-279, 240, 5, 7, '#958d79', .8)
    : B('M-193 96C-189 92-183 94-183 100C-201 141-233 190-252 221C-254 232-262 240-270 238C-274 232-270 226-264 222C-246 188-213 136-193 96Z', '#dbd4c4') + line('M-276 130C-268 170-266 200-270 218') + line('M-160 122C-190 160-220 200-240 224'))
const humerus = (medial: boolean) => B(HUMERUS)
  + (medial
    ? ball(-262, 256, 15) + line('M-280 240C-272 250-270 268-276 280') + oval(-146, 392, 7, 9, '#a19985', .9) + line('M-240 300C-216 322-196 348-178 366')
    : line('M-290 252C-282 262-270 266-256 262') + line('M-270 272C-258 290-244 298-230 308', undefined, 2.2, .7) + line('M-164 399a10 10 0 1 0 20 0a10 10 0 1 0-20 0', undefined, 1.1, .6) + oval(-154, 399, 3, 3, '#958d79', .7) + line('M-176 372C-166 380-162 388-164 398'))
const forearm = () => B(ULNA) + B(RADIUS) + line('M-170 420C-172 470-170 530-168 582', undefined, 1, .45) + line('M-146 424C-150 470-150 530-151 582', undefined, 1, .45)
  + cart('M-178 406C-170 400-160 402-156 408') + line('M-126 376C-130 384-138 388-138 398')
const wrist = () =>
  B('M-156 590C-148 584-134 586-132 594C-132 602-142 604-150 600C-154 598-158 596-156 590Z')
  +B('M-182 600C-180 594-166 594-162 600C-160 608-168 614-176 612C-182 610-184 606-182 600Z')
  +B('M-161 601C-155 598-148 602-150 608C-154 614-163 612-163 606Z')
  +B('M-181 614C-173 611-160 612-156 618C-158 626-172 628-180 624Z')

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
