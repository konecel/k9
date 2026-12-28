// Klouby a pohyb: kam se posune který bod kresby, když se ohne kloub nebo páteř.
// Pes stojí bokem, hlavou vlevo. Kladný úhel = po směru hodin.
import { J as JOINT } from './pes'
import { adjust, fit, onDog } from './pose'

export type XY = [number, number]

/** hip, stifle, hock: pánevní končetina; scap (lopatka), sho, elb, carp: hrudní končetina;
 *  neck, poll (týl), jaw: krk a hlava; back (bedra), tail: trup; air: nádech */
export type Joint = 'hip' | 'stifle' | 'hock' | 'scap' | 'sho' | 'elb' | 'carp' | 'neck' | 'poll' | 'jaw' | 'back' | 'tail' | 'air'
export type Angles = Record<Joint, number>

/** úseky těla: x hrudník a bedra, p pánev, f stehno, k čéška, t bérec, m hlezno a tlapa, q ocas,
 *  s lopatka, h paže, r předloktí, c zápěstí a tlapa, n krk, d hlava, j dolní čelist, y klenba bránice */
export type Seg = 'x' | 'p' | 'f' | 'k' | 't' | 'm' | 'q' | 's' | 'h' | 'r' | 'c' | 'n' | 'd' | 'j' | 'y'

/** bod kresby; t, I, O doplní svalům, které přemosťují měkké tkáně mezi začátkem a úponem */
export interface Pt { b: Seg; x: number; y: number; w: number | null; ox?: number; oy?: number; t?: number; I?: Pt; O?: Seg; lin?: number }

export const REST: Angles = { hip: 0, stifle: 0, hock: 0, scap: 0, sho: 0, elb: 0, carp: 0, neck: 0, poll: 0, jaw: 0, back: 0, tail: 0, air: 0 }

/** klouby v klidu (na kostře pejska) */
export const J: Record<Exclude<Joint, 'air'>, XY> = JOINT

/** s čím drží zbytek bodu, který svou kost sleduje jen zčásti ("~0.4") */
const UP: Partial<Record<Seg, Seg>> = { f: 'p', k: 'f', t: 'f', m: 't', q: 'p', s: 'x', h: 's', r: 'h', c: 'r', n: 'x', d: 'n', j: 'd', y: 'x' }

/** které klouby hýbou bodem v daném úseku */
const MOVED_BY: Record<Seg, Joint[]> = {
  x: ['back', 'air'], p: ['back'], q: ['tail', 'back'], f: ['hip', 'back'], k: ['stifle', 'hip', 'back'], t: ['stifle', 'hip', 'back'], m: ['hock', 'stifle', 'hip', 'back'],
  s: ['scap'], h: ['sho', 'scap'], r: ['elb', 'sho', 'scap'], c: ['carp', 'elb', 'sho', 'scap'],
  n: ['neck'], d: ['poll', 'neck'], j: ['jaw', 'poll', 'neck'], y: ['air', 'back'],
}
export const joints = (pts: Pt[]): Joint[] => [
  ...new Set(pts.flatMap((p) => [p.b, p.O, p.I?.b, p.w === null ? undefined : UP[p.b]]).flatMap((b) => (b ? MOVED_BY[b] : []))),
]

// pomocné souřadnice podél kostí pánevní končetiny: F stehno, T bérec, M nárt; u = 0..1 od horního kloubu, h = posun dozadu
const FR: Record<string, [Seg, number, number, number, number, number, number]> = {F:['f',298,178,-50,184,.965,.262],T:['t',248,362,118,160,.805,-.594],M:['m',366,522,-13,134,.995,.097]};
/** "h-250,300" nebo "t340,374~.4" (bod sleduje bérec jen ze 40 %, zbytek drží se stehnem);
 *  souřadnice jsou v původní kresbě, do postoje podle předlohy je převede fit().
 *  "=t400,480" je naopak bod zadaný rovnou v postoji (svaly kreslené přímo nad kostru); na dnešní proporce ho posune adjust();
 *  "!x10,200" je poloha nad dřívější kostrou, na pejska ji přenese onDog();
 *  "#x10,200" už leží na kostře pejska (spočítané z jeho žeber) a nepřevádí se */
export function P(s: string): Pt {const mark=s[0]==='='||s[0]==='!'||s[0]==='#'?s[0]:'',t=s.slice(mark.length),[xy,w]=t.slice(1).split('~'),[x,y]=xy.split(',').map(Number),r=FR[t[0]],o=w===undefined?null:+w;
  const[b,px,py]:[Seg,number,number]=r?[r[0],r[1]+r[3]*x+r[5]*y,r[2]+r[4]*x+r[6]*y]:[t[0] as Seg,x,y];const[fx,fy]=mark==='#'?[px,py]:mark==='!'?onDog(b,px,py):mark?adjust(b,px,py):fit(b,px,py);
  return{b,x:fx,y:fy,w:o,ox:px,oy:py}}
export const L = (s?: string): Pt[] => (s ? s.split(' ').map(P) : [])

export function rot([x,y]: XY, [cx,cy]: XY, d: number): XY {if(!d)return[x,y];const r=d*Math.PI/180,c=Math.cos(r),s=Math.sin(r);return[cx+(x-cx)*c-(y-cy)*s,cy+(x-cx)*s+(y-cy)*c]}
export const mix = (p: XY, q: XY, f: number): XY => [p[0]+(q[0]-p[0])*f, p[1]+(q[1]-p[1])*f]
const smooth = (v: number) => {const n = Math.min(1, Math.max(0, v)); return n * n * (3 - 2 * n)}

/** nakolik se místo účastní ohybu beder: hrudník vůbec, pánev celá */
export const backShare = (x: number) => smooth((x - 20) / 250)
/** nakolik se místo účastní ohybu krku: od posledního krčního obratle po týl */
export function neckShare(x: number, y: number) {
  const ax = J.poll[0] - J.neck[0], ay = J.poll[1] - J.neck[1]
  return smooth(((x - J.neck[0]) * ax + (y - J.neck[1]) * ay) / (ax * ax + ay * ay))
}
/** nádech: žebra se překlápějí kolem svých hlaviček u páteře (y), o k radiánů na stupeň nádechu */
export const CHEST = { y: 125, k: .0105 }
/** nakolik se místo účastní pohybu hrudníku: zepředu i zezadu pozvolna doznívá */
export const chestShare = (x: number) => smooth((x + 270) / 50) * smooth((110 - x) / 60)
/** posun hrudní stěny dopředu na stupeň nádechu */
const chest = (x: number, y: number) => CHEST.k * Math.max(0, y - CHEST.y) * chestShare(x)

/** při ohybu beder se noha jen posune s kyčlí, neotáčí se (pes na ní stojí) */
export function hipShift(back: number): XY {
  const [x, y] = rot(J.hip, J.back, back * backShare(J.hip[0]))
  return [x - J.hip[0], y - J.hip[1]]
}

/** kam se při daných úhlech dostane bod pevně spojený s úsekem */
export function move(b: Seg, x: number, y: number, a: Angles): XY {
  let q: XY = [x, y]
  switch (b) {
    case 'x':
      if (a.air) q = [x - a.air * chest(x, y), y]
      return rot(q, J.back, a.back * backShare(x))
    case 'p':
      return rot(q, J.back, a.back * backShare(x))
    // bránice se při nádechu oploští: klenba jde dozadu
    case 'y':
      return rot([x + a.air * 3.5, y], J.back, a.back * backShare(x))
    case 'q':
      return rot(rot(q, J.tail, a.tail), J.back, a.back)
    case 'f':
    case 'k':
    case 't':
    case 'm':
      if (b === 'm') q = rot(q, J.hock, a.hock)
      if (b === 'm' || b === 't') q = rot(q, J.stifle, a.stifle)
      if (b === 'k') q = rot(q, J.stifle, a.stifle * .7)
      q = rot(q, J.hip, a.hip)
      if (!a.back) return q
      {
        const [dx, dy] = hipShift(a.back)
        return [q[0] + dx, q[1] + dy]
      }
    case 's':
    case 'h':
    case 'r':
    case 'c':
      if (b === 'c') q = rot(q, J.carp, a.carp)
      if (b === 'c' || b === 'r') q = rot(q, J.elb, a.elb)
      if (b !== 's') q = rot(q, J.sho, a.sho)
      return rot(q, J.scap, a.scap)
    case 'n':
      return rot(q, J.neck, a.neck * neckShare(x, y))
    case 'd':
      return rot(rot(q, J.poll, a.poll), J.neck, a.neck)
    case 'j':
      return rot(rot(rot(q, J.jaw, a.jaw), J.poll, a.poll), J.neck, a.neck)
  }
}

function own(p: Pt, a: Angles): XY {const q=move(p.b,p.x,p.y,a);if(p.w===null)return q;
  return mix(move(UP[p.b]!,p.x,p.y,a),q,p.w)}

/** poloha bodu; u přemosťujících svalů začátek drží svou kost, konec jde s úponem a tvar mezi nimi se plynule natáhne */
export function tr(p: Pt, a: Angles): XY {
  const q = own(p, a)
  if (p.t === undefined) return q
  const t = p.t, i = own(p.I!, a)
  // o: kde by bod byl, kdyby celý šel s kostí, od které sval začíná; (dx, dy): o kolik se vůči ní posunul úpon
  const o = move(p.O!, p.x, p.y, a), still = move(p.O!, p.I!.x, p.I!.y, a), dx = i[0] - still[0], dy = i[1] - still[1]
  if (p.b === p.O) return [o[0] + t * dx, o[1] + t * dy]
  const n = Math.min(1, Math.max(0, (t - .6) / .4)), m = (1 - (p.lin ?? 0)) * n * n * (3 - 2 * n)
  return [o[0] + t * ((1 - m) * dx + m * (q[0] - o[0])), o[1] + t * ((1 - m) * dy + m * (q[1] - o[1]))]
}

// ---------- křivky ----------
export function curve(p: XY[]): XY[] {const o: XY[] = [];for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c;
  for(let k=0;k<12;k++){const t=k/12,t2=t*t,t3=t2*t;const at=(j: 0|1)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3);o.push([at(0),at(1)])}}
  o.push(p[p.length-1]);return o}
export const d = (c: XY[]) => 'M'+c.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L');
