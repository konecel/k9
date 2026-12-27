// Klouby a pohyb: kam se posune který bod kresby, když se ohne kloub nebo páteř.
// Pes stojí bokem, hlavou vlevo. Kladný úhel = po směru hodin.

export type XY = [number, number]

/** hip, stifle, hock: pánevní končetina; scap (lopatka), sho, elb, carp: hrudní končetina;
 *  neck, poll (týl), jaw: krk a hlava; back (bedra), tail: trup; air: nádech */
export type Joint = 'hip' | 'stifle' | 'hock' | 'scap' | 'sho' | 'elb' | 'carp' | 'neck' | 'poll' | 'jaw' | 'back' | 'tail' | 'air'
export type Angles = Record<Joint, number>

/** úseky těla: x hrudník a bedra, p pánev, f stehno, k čéška, t bérec, m hlezno a tlapa, q ocas,
 *  s lopatka, h paže, r předloktí, c zápěstí a tlapa, n krk, d hlava, j dolní čelist, y klenba bránice */
export type Seg = 'x' | 'p' | 'f' | 'k' | 't' | 'm' | 'q' | 's' | 'h' | 'r' | 'c' | 'n' | 'd' | 'j' | 'y'

/** bod kresby; t, I, O doplní svalům, které přemosťují měkké tkáně mezi začátkem a úponem */
export interface Pt { b: Seg; x: number; y: number; w: number | null; t?: number; I?: Pt; O?: Seg; lin?: number }

export const REST: Angles = { hip: 0, stifle: 0, hock: 0, scap: 0, sho: 0, elb: 0, carp: 0, neck: 0, poll: 0, jaw: 0, back: 0, tail: 0, air: 0 }

/** klouby v klidu */
export const J = {
  hip: [298, 178], stifle: [248, 362], hock: [366, 522],
  scap: [-195, 135], sho: [-270, 255], elb: [-150, 398], carp: [-160, 595],
  neck: [-350, 168], poll: [-478, 36], jaw: [-505, 50],
  back: [-40, 128], tail: [310, 138],
} satisfies Record<string, XY>

/** klidové držení: hlava nesená výš (krk zdvižený) a o to sklopená, ať zůstane skoro rovně */
export const STANCE = { neck: 12, poll: -14 }

/** klenutá mozkovna se zlomem nad nosem: kam se zvedne bod hlavy nad lícním obloukem.
 *  Platí pro kost, svaly i obrys, aby na sebe seděly. */
const dome = (x: number, y: number) => y - 30 * smooth((x + 712) / 150) * Math.min(1, Math.max(0, (40 - y) / 58))

/** srovnaný krk: obratle a svaly pod nimi uprostřed posunuté ke hřbetu, hřbetní obrys zůstává */
export function lift(x: number, y: number): XY {
  const ax = J.poll[0] - J.neck[0], ay = J.poll[1] - J.neck[1], L = Math.hypot(ax, ay), dx = x - J.neck[0], dy = y - J.neck[1]
  const u = (dx * ax + dy * ay) / (L * L), above = (dy * ax - dx * ay) / L
  const s = u > 0 && u < 1 ? 26 * Math.sin(Math.PI * u) * (1 - smooth(above / 50)) / L : 0
  return [x - s * ay, y + s * ax]
}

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
/** "h-250,300" nebo "t340,374~.4" (bod sleduje bérec jen ze 40 %, zbytek drží se stehnem) */
export function P(s: string): Pt {const[xy,w]=s.slice(1).split('~'),[x,y]=xy.split(',').map(Number),r=FR[s[0]],o=w===undefined?null:+w;
  if(r){const[b,x0,y0,dx,dy,nx,ny]=r;return{b,x:x0+dx*x+nx*y,y:y0+dy*x+ny*y,w:o}}
  if(s[0]==='n'){const[nx,ny]=lift(x,y);return{b:'n',x:nx,y:ny,w:o}}
  return{b:s[0] as Seg,x,y:s[0]==='d'?dome(x,y):y,w:o}}
export const L = (s?: string): Pt[] => (s ? s.split(' ').map(P) : [])

export function rot([x,y]: XY, [cx,cy]: XY, d: number): XY {if(!d)return[x,y];const r=d*Math.PI/180,c=Math.cos(r),s=Math.sin(r);return[cx+(x-cx)*c-(y-cy)*s,cy+(x-cx)*s+(y-cy)*c]}
export const mix = (p: XY, q: XY, f: number): XY => [p[0]+(q[0]-p[0])*f, p[1]+(q[1]-p[1])*f]
const smooth = (v: number) => {const n = Math.min(1, Math.max(0, v)); return n * n * (3 - 2 * n)}

/** nakolik se místo účastní ohybu beder: hrudník vůbec, pánev celá */
export const backShare = (x: number) => smooth((x + 60) / 225)
/** nakolik se místo účastní ohybu krku: od posledního krčního obratle po týl */
export function neckShare(x: number, y: number) {
  const ax = J.poll[0] - J.neck[0], ay = J.poll[1] - J.neck[1]
  return smooth(((x - J.neck[0]) * ax + (y - J.neck[1]) * ay) / (ax * ax + ay * ay))
}
/** posun hrudní stěny dopředu na stupeň nádechu */
const chest = (x: number, y: number) => .0175 * Math.max(0, y - 130) * smooth((x + 350) / 50) * smooth((30 - x) / 60)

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
      return rot(q, J.neck, (a.neck + STANCE.neck) * neckShare(x, y))
    case 'd':
      return rot(rot(q, J.poll, a.poll + STANCE.poll), J.neck, a.neck + STANCE.neck)
    case 'j':
      return rot(rot(rot(q, J.jaw, a.jaw), J.poll, a.poll + STANCE.poll), J.neck, a.neck + STANCE.neck)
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
  const n = Math.min(1, Math.max(0, (t - .6) / .4)), m = p.lin ? 0 : n * n * (3 - 2 * n)
  return [o[0] + t * ((1 - m) * dx + m * (q[0] - o[0])), o[1] + t * ((1 - m) * dy + m * (q[1] - o[1]))]
}

// ---------- křivky ----------
export function curve(p: XY[]): XY[] {const o: XY[] = [];for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c;
  for(let k=0;k<12;k++){const t=k/12,t2=t*t,t3=t2*t;const at=(j: 0|1)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3);o.push([at(0),at(1)])}}
  o.push(p[p.length-1]);return o}
export const d = (c: XY[]) => 'M'+c.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L');
