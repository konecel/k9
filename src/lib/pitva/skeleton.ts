// Kostra pejska (obrázky kostí vykreslené z jeho prostorového modelu) a obrys psa jako SVG, po vrstvách:
// svaly se kreslí mezi ně. Obrázky jsou v pesObrazky.ts, orientační body v pes.ts.
import * as pes from './pes'
import { ART } from './pesObrazky'
import { groove, relief, stamp, type Look } from './relief'
import { CHEST, J, L, P, backShare, chestShare, curve, d, neckShare, tr, type Angles, type XY, hipShift } from './rig'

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
/** drobnosti, které model nemá (hrtan): plastický obrázek a přes něj tenká hrana, která zároveň chytá ťuknutí */
function B(shape: string, look: Look = {}) {
  const art = relief(shape, look)
  if (art) return art + `<path d="${shape}" fill="transparent" stroke="#453822" stroke-width=".7" stroke-opacity=".34"/>`
  // bez plátna (mimo prohlížeč) aspoň ploché tvary
  return `<path d="${shape}" fill="url(#pitva-bone)" stroke="${EDGE}" stroke-width="1.2" stroke-linejoin="round"/>`
}
const line = (path: string, col = '#948b77', w = 1.1, op = .85, dx = 0, dy = 0) => `<path d="${path}"${dx || dy ? ` transform="translate(${dx} ${dy})"` : ''} fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`
/** oblá tyčka, která se smí ohýbat (vaz, jazylka): stín, tmavý okraj a světlejší proužky posunuté ke světlu */
const rod = (path: string, w: number, [edge, mid, light, shine]: string[]) =>
  line(path, '#1e1813', w, .26, 1.6, 2.6) + line(path, edge, w, 1) + line(path, mid, w * .74, 1, -.35, -.45)
  + line(path, light, w * .44, 1, -.75, -.9) + line(path, shine, w * .14, .9, -1.05, -1.25)
const BONE_ROD = ['#7f7157', '#afa185', '#d3c9b0', '#eee7d6']
const CART_ROD = ['#8e8684', '#c3bcba', '#e5e0dd', '#fdfbfa']
const LIG_ROD = ['#7d8c93', '#b3c0c4', '#dbe3e3', '#f9fbfa']
const g = (t: string, x: string) => `<g transform="${t}">${x}</g>`
const turn = (deg: number, [x, y]: XY) => `rotate(${deg} ${x} ${y})`

/** kost z modelu: obrázek a pod prstem její obrys, ať ťuknutí na kost nevybere sval, který leží pod ní */
function bone(key: string) {
  const [url, x, y, w, h, hit] = ART[key]
  return stamp(`pes-${key}`, url, x, y, w, h) + (hit ? `<path d="${hit}" fill="transparent"/>` : '')
}
const bones = (keys: string[]) => keys.map(bone).join('')
/** vodorovný střed kosti: podle něj se určí, nakolik se účastní ohybu beder */
const middle = (key: string) => ART[key][1] + ART[key][3] / 2
const bent = (a: Angles, x: number) => turn(a.back * backShare(x), J.back)

// ---------- páteř a hrudní koš ----------
/** osy žeber od hlavičky po chrupavku; drží se jich i mezižeberní svaly a značky úponů */
export const RIB_CURVES: XY[][] = pes.ribs.map((r) => curve(r))

/** žebro se při nádechu překlopí kolem hlavičky dopředu, stejně jako rig.ts posouvá body svalů */
function ribTurn(a: Angles, i: number) {
  const rib = pes.ribs[i], x = rib[rib.length >> 1][0]
  return bent(a, x) + (a.air ? ` ${turn((a.air * CHEST.k * chestShare(x) * 180) / Math.PI, [rib[0][0], CHEST.y])}` : '')
}

/** obratle, hrudní kost a žebra; protější žebra prosvítají vzadu */
function trunk(a: Angles) {
  const ribs = (side: string) => pes.ribs.map((_, i) => g(ribTurn(a, i), bone(`${side}${i + 1}`))).join('')
  const vertebrae = (kind: string, n: number) => Array.from({ length: n }, (_, i) => g(bent(a, middle(`${kind}${i + 1}`)), bone(`${kind}${i + 1}`))).join('')
  return ribs('dz') + vertebrae('t', 13) + vertebrae('l', 7)
    + g(`translate(${-a.air * CHEST.k * 200} 0)`, bone('hrudnikost'))
    // žebra až přes obratle a hrudní kost
    + ribs('z') + g(turn(a.back, J.back), bone('krizova'))
}

/** bederní obratle v pohledu zevnitř; 6. a 7. leží blíž k divákovi než lopata kyčelní kosti */
const loin = (a: Angles, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `m_l${from + i}`).map((k) => g(bent(a, middle(k)), bone(k))).join('')

/** ocas je zvlášť: když se hýbe, má zůstat ve výřezu */
const tail = (a: Angles, medial: boolean): Layer => ({
  key: 'tail',
  z: 0,
  fit: Math.abs(a.tail) > 1,
  html: g(`${turn(a.back, J.back)} ${turn(a.tail, J.tail)}`, bone(medial ? 'm_ocas' : 'ocas')),
})

// ---------- krk a hlava ----------
/** šíjový vaz od trnu čepovce k prvnímu hrudnímu trnu */
const NUCHAL = L('#n-308,6 #n-286,32 #n-262,54 #n-232,64 #x-196,62')

function neckBones(a: Angles, bare: boolean) {
  const lig = bare ? '' : rod(d(curve(NUCHAL.map((p) => tr(p, a)))), 5.2, LIG_ROD)
  // od 7. k 1.: přední obratel leží kloubními výběžky (a nosič křídlem) přes zadní
  return lig + [7, 6, 5, 4, 3, 2, 1].map((i) => g(turn(a.neck * neckShare(...pes.cervC[i - 1]), J.neck), bone(`c${i}`))).join('')
    + (bare ? '' : larynx(a))
}

/** hrtan s hrtanovou příklopkou a začátkem průdušnice; drží se krku jako svaly, které se na něj upínají */
const larynx = (a: Angles) => {
  const [x, y] = pes.marks.larynx
  return g(`${turn(a.neck * neckShare(x, y), J.neck)} translate(${x} ${y}) rotate(48) scale(1.2)`,
    [27, 34, 41].map((k) => rod(`M${k}-7C${k + 3}-3 ${k + 3} 3 ${k} 8`, 6, CART_ROD)).join('')
    + B('M-13-7C-19-11-24-17-23-21C-17-20-11-14-8-10Z', { mat: 'cart' })
    + B('M-13-9C-6-13 6-12 12-9C15-3 14 5 10 10C4 13-3 8-8 11C-14 8-16-3-13-9Z', { mat: 'cart', marks: [groove('M-7-6C-3 0 3 2 9 1')] })
    + B('M14-9C19-11 23-8 23-1C23 6 20 10 15 10C13 4 12-3 14-9Z', { mat: 'cart' }))
}

const skullTurn = (a: Angles) => turn(a.neck, J.neck) + ' ' + turn(a.poll, J.poll)
function head(a: Angles, bare: boolean) {
  // jazylka a očnicový vaz v modelu nejsou, doplňují se jen ke svalům
  const chain = bare ? '' : pes.hyoid.map((p) => rod(p, 4.4, BONE_ROD)).join('')
  const hyoid = chain && `<g opacity=".65" transform="translate(13 -5)">${chain}</g>` + chain
  return g(skullTurn(a), hyoid + g(turn(a.jaw, J.jaw), bone('celist')) + bone('kran') + (bare ? '' : line(pes.orbLig, '#dce8ef', 2, .9)))
}
/** dolní čelist samotná: kreslí se průsvitně přes svaly, které leží uvnitř od ní */
/** nadpažek (akromion): šlacha m. infraspinatus vede pod ním, proto se kreslí ještě jednou přes ni */
const ACROMION = 'M-243 220-240 217-234 212-227 202-218 189-210 172-211 186-215 201-217 218-219 228-224 232-230 232-236 228-242 224Z'
export const acromion = (a: Angles) => {
  const [url, x, y, w, h] = ART.lopatka
  return g(turn(a.scap, J.scap), `<clipPath id="pes-acr"><path d="${ACROMION}"/></clipPath><g clip-path="url(#pes-acr)">${stamp('pes-lopatka', url, x, y, w, h)}</g>`)
}
export const jawBone = (a: Angles) => g(skullTurn(a), g(turn(a.jaw, J.jaw), bone('celist')))
/** jařmový oblouk: kreslí se přes svaly, pod ním prochází spánkový sval ke korunovému výběžku */
const zygoma = (a: Angles) => g(skullTurn(a), bone('jarmo'))

// ---------- končetiny ----------
/** side: '' bližší, 'm_' pohled zevnitř, 'd_' vzdálenější */
function foreLimb(a: Angles, side: string) {
  const S = turn(a.scap, J.scap), H = `${S} ${turn(a.sho, J.sho)}`, R = `${H} ${turn(a.elb, J.elb)}`, C = `${R} ${turn(a.carp, J.carp)}`
  return g(S, bone(`${side}lopatka`)) + g(R, bone(`${side}predlokti`)) + g(H, bone(`${side}pazni`)) + g(C, bone(`${side}pazourek`))
}

/** vaz daný body; písmena říkají, se kterým úsekem těla se který bod hýbe */
const lig = (a: Angles, pts: XY[], segs: string, w: number) => rod(d(pts.map(([x, y], i) => tr(P(`#${segs[i]}${x},${y}`), a))), w, LIG_ROD)

function hindLimb(a: Angles, medial: boolean, bare: boolean) {
  const side = medial ? 'm_' : ''
  const [sx, sy] = hipShift(a.back), F = `translate(${sx} ${sy}) ${turn(a.hip, J.hip)}`, K = `${F} ${turn(a.stifle * .7, J.stifle)}`, T = `${F} ${turn(a.stifle, J.stifle)}`, Mt = `${T} ${turn(a.hock, J.hock)}`
  const thigh = g(F, bone(`${side}stehenni`)), hip = g(turn(a.back, J.back), bone(`${side}panev`))
  // vazy model nemá; na holé kostře se nekreslí
  const ties = bare ? '' : lig(a, pes.sacLig, 'pp', 3.4) + lig(a, pes.patLig, 'ktt', 7.4)
  // zvenku sedí hlavice v jamce na pánvi, zevnitř je pánev před stehenní kostí
  return (medial ? thigh + hip + loin(a, 6, 7) : hip + thigh) + ties + g(T, bone(`${side}holenni`)) + g(Mt, bone(`${side}zadnipaz`)) + g(K, bone(`${side}ceska`))
}

/** protější končetiny: stojí v klidu za těmi bližšími a ukážou se, když se ty pohnou */
function farLimbs(a: Angles) {
  const [sx, sy] = hipShift(a.back)
  return `<g opacity=".9">${bones(['d_lopatka', 'd_predlokti', 'd_pazni', 'd_pazourek'])}${g(`translate(${sx} ${sy})`, bones(['d_stehenni', 'd_holenni', 'd_zadnipaz', 'd_ceska']))}</g>`
}

/** jako v předloze: kosti u země zvolna mizí v pozadí */
const FOG: Layer = {
  key: 'fog',
  z: 12,
  html: `<defs><linearGradient id="pitva-fog" gradientUnits="userSpaceOnUse" x1="0" y1="450" x2="0" y2="1000"><stop offset="0" stop-color="#959da2" stop-opacity="0"/><stop offset=".55" stop-color="#959da2" stop-opacity=".26"/><stop offset="1" stop-color="#959da2" stop-opacity="0"/></linearGradient></defs>`
    + `<rect x="-5000" y="450" width="10000" height="550" fill="url(#pitva-fog)" pointer-events="none"/>`,
}

/** měkké stíny pod tlapami, ať pes stojí na zemi */
const floor = (view: View, medial: boolean) => {
  const spots = view === 'all' ? [pes.soles.fore, pes.soles.hind] : view === 'hk' ? [pes.soles.fore] : view === 'pk' ? [pes.soles.hind] : []
  return medial && view !== 'hk' && view !== 'pk' || !spots.length ? '' : '<defs><radialGradient id="pitva-floor"><stop offset="0" stop-color="#1b2023" stop-opacity=".46"/><stop offset=".55" stop-color="#1b2023" stop-opacity=".2"/><stop offset="1" stop-color="#1b2023" stop-opacity="0"/></radialGradient></defs>'
    + spots.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="72" ry="11" fill="url(#pitva-floor)" pointer-events="none"/>`).join('')
}

/** světlé šedé pozadí jako v ateliéru: nejsvětlejší za psem, ke krajům tmavne */
const BACKDROP = `<defs><radialGradient id="pitva-bg" gradientUnits="userSpaceOnUse" cx="-30" cy="330" r="860"><stop offset="0" stop-color="#c6cdd2"/><stop offset=".55" stop-color="#aab2b7"/><stop offset="1" stop-color="#7e868a"/></radialGradient></defs>`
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

/** vrstvy kostry; bare = na kresbě nejsou žádné svaly, kostra je vidět celá a čistá, jen z modelu */
export function skeleton(a: Angles, view: View, medial: boolean, bare = false): Layer[] {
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
    if (view === 'hk') return [backdrop, skin, { key: 'fore', z: 10, html: foreLimb(a, 'm_'), fit: true }]
    return [backdrop, skin, { key: 'loin', z: 0, html: loin(a, 4, 5) }, tail(a, true), { key: 'hind', z: 10, html: hindLimb(a, true, bare), fit: true }]
  }
  const layers: Layer[] = [
    backdrop,
    skin,
    { key: 'axial', z: 0, html: trunk(a) + neckBones(a, bare) + head(a, bare) },
    tail(a, false),
    { key: 'zygoma', z: 6, html: zygoma(a) },
  ]
  if (view === 'all') layers.push({ key: 'far', z: -10, html: farLimbs(a) })
  if (view === 'all' && !bare) layers.push(FOG)
  // v pohledu na trup jsou končetiny odklopené, aby bylo vidět pod ně
  if (view === 'tr') layers.push({ key: 'hind', z: 4, html: g(turn(a.back, J.back), bone('panev')) })
  else layers.push({ key: 'fore', z: 10, html: foreLimb(a, ''), fit: view === 'hk' || view === 'all' }, { key: 'hind', z: 10, html: hindLimb(a, false, bare), fit: view === 'pk' || view === 'all' })
  return layers
}
