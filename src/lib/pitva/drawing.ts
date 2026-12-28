// Tvary svalů: z bodů v muscles.ts spočítá obrys, vlákna, šlachy a povázky při daných úhlech v kloubech.
import { L, REST, curve, d, joints, mix, tr, type Angles, type Joint, type Pt, type XY } from './rig'
import { SOURCE, type Belly, type MuscleSource, type Region } from './muscles'

export type { Angles, Pt, XY }

/** jedno místo začátku nebo úponu na kostře */
export interface Spot { pts: Pt[]; area: boolean; medial: boolean; both: boolean }
const spot = (s: string): Spot => ({ pts: L(s.replace(/^[*+]/, '').replace(/ ?Z$/, '')), area: s.endsWith('Z'), medial: s.startsWith('*'), both: s.startsWith('+') })

export interface Muscle extends Omit<MuscleSource, 'a' | 'b' | 'oc' | 'ic' | 'to' | 'ten' | 'apo' | 'af' | 'pale' | 'ax' | 'sep' | 'inner' | 'also' | 'reg' | 'att'> {
  reg: Region[]
  att?: { o: Spot[]; i: Spot[] }
  a: Pt[]
  b: Pt[]
  oc: Pt[]
  ic: Pt[]
  to: Pt[]
  ten: Pt[][]
  apo: Pt[]
  af: Pt[][]
  pale: Pt[][]
  ax: Pt[]
  sep: Pt[]
  /** délka a délka bříška v klidu */
  L0: number
  belly0: number
  /** tvar pro pohled zevnitř, pokud se liší */
  inner?: Muscle
  /** další bříška */
  also: Muscle[]
  /** klouby, které se svalem nějak hýbou */
  deps: Joint[]
}

/** Sval mezi kostmi, které se v postoji posunuly různě: konce okrajů zůstávají na svých kostech a body mezi nimi
 *  se posouvají plynule s oběma, takže se tvar z původní kresby nezkroutí. */
function flow(m: Muscle, from: number) {
  const old = (p: Pt): XY => [p.ox!, p.oy!], shift = (p: Pt): XY => [p.x - p.ox!, p.y - p.oy!]
  const [a0, b0, a1, b1] = [m.a[from], m.b[from], m.a.at(-1)!, m.b.at(-1)!]
  const O = mix(old(a0), old(b0), .5), I = mix(old(a1), old(b1), .5), ax = I[0] - O[0], ay = I[1] - O[1]
  const dO = mix(shift(a0), shift(b0), .5), dI = mix(shift(a1), shift(b1), .5)
  const place = (p: Pt, u: number, from: XY, to: XY) => {
    const [x, y] = mix(from, to, u)
    p.x = p.ox! + x
    p.y = p.oy! + y
  }
  for (const edge of [m.a.slice(from), m.b.slice(from)]) {
    const acc = len(edge.map(old)), d0 = shift(edge[0]), d1 = shift(edge.at(-1)!)
    edge.forEach((p, i) => place(p, acc[i] / (acc.at(-1)! || 1), d0, d1))
  }
  for (const p of [...m.sep, ...m.pale.flat()]) place(p, Math.min(1, Math.max(0, ((p.ox! - O[0]) * ax + (p.oy! - O[1]) * ay) / (ax * ax + ay * ay || 1))), dO, dI)
}

const build = ({ inner, also, reg, att, ...s }: MuscleSource): Muscle => {
  // další tvary téhož svalu přebírají všechno kromě geometrie
  const shared = { ...s, flow: undefined, oc: undefined, ic: undefined, to: undefined, ten: undefined, apo: undefined, af: undefined, pale: undefined, ax: undefined, sep: undefined }
  const part = (belly: Belly) => build({ ...shared, reg, ...belly })
  const muscle: Muscle = {
    ...s,
    reg: reg ?? ['pk'],
    att: att && { o: att.o.map(spot), i: att.i.map(spot) },
    a: L(s.a), b: L(s.b), oc: L(s.oc), ic: L(s.ic), to: L(s.to), apo: L(s.apo), ax: L(s.ax), sep: L(s.sep),
    ten: (s.ten ?? []).map(L), af: (s.af ?? []).map(L), pale: (s.pale ?? []).map(L),
    L0: 0, belly0: 1, deps: [],
    inner: inner && part(inner),
    also: also ? [also].flat().map(part) : [],
  }
  if (s.flow !== undefined) flow(muscle, s.flow)
  return muscle
}
export const MUSCLES: Muscle[] = SOURCE.map(build)
/** všechny tvary svalu: hlavní, pohled zevnitř a jejich další bříška */
const shapesOf = (m: Muscle) => [m, ...(m.inner ? [m.inner, ...m.inner.also] : []), ...m.also]
const SHAPES = MUSCLES.flatMap(shapesOf)
const points = (m: Muscle) => [m.a, m.b, m.oc, m.ic, m.ax, m.to, m.sep, m.apo, ...m.ten, ...m.af, ...m.pale].flat()

// svaly, které začínají na pánvi, hrudníku, lopatce, krku nebo hlavě, přemosťují měkké tkáně:
// ke každému bodu, jak daleko leží na cestě od začátku k úponu
const SOFT = new Set(['p', 'x', 's', 'n', 'd'])
const mid = (p: Pt, q: Pt): XY => [(p.x + q.x) / 2, (p.y + q.y) / 2]
for (const m of SHAPES) {
  if (m.seg || !(SOFT.has(m.a[0].b) || m.flow !== undefined)) continue
  const O = mid(m.a[0], m.b[0]), ma = m.a.at(-1)!, mb = m.b.at(-1)!,
    I: Pt = m.ax.at(-1) ?? m.ten[0]?.at(-1) ?? { b: ma.b, x: (ma.x + mb.x) / 2, y: (ma.y + mb.y) / 2, w: ma.w },
    x = I.x - O[0], y = I.y - O[1]
  // povázka (apo, af) se nenatahuje od začátku, drží se kostí pod ní, jinak se při pohybu rozjede
  for (const p of [m.a, m.b, m.oc, m.ic, m.ax, m.to, m.sep, ...m.ten, ...m.pale].flat()) {
    p.t = Math.min(1, Math.max(0, (((p.x - O[0]) * x + (p.y - O[1]) * y) / (x * x + y * y || 1)) * 1.1))
    p.I = I
    p.O = m.a[0].b
    p.lin = m.lin
  }
  // šlachy se drží svých kostí, i když se bříško natahuje rovnoměrně
  for (const p of m.ten.flat()) p.lin = undefined
}
for (const m of MUSCLES) m.deps = joints(shapesOf(m).flatMap(points))

// ---------- geometrie ----------
function len(c: XY[]): number[] {const acc=[0];for(let i=1;i<c.length;i++)acc.push(acc[i-1]+Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]));return acc}
function resample(c: XY[], n: number): XY[] {const acc=len(c),T=acc.at(-1)!,o: XY[] = [];let j=0;
  for(let i=0;i<n;i++){const s=T*i/(n-1);while(j<acc.length-2&&acc[j+1]<s)j++;const t=(s-acc[j])/(acc[j+1]-acc[j]||1);o.push(mix(c[j],c[j+1],t))}
  return o}
const N=36
const posed = (pts: Pt[], a: Angles) => pts.map((p) => tr(p, a))
const path = (pts: XY[]) => len(curve(pts)).at(-1)!
function spine(m: Muscle, a: Angles) {
  const A=resample(curve(posed(m.a,a)),N),B=resample(curve(posed(m.b,a)),N),C=A.map((p,i)=>mix(p,B[i],.5));
  const ax=posed(m.ax.length?m.ax:m.ten[0]||[],a),to=posed(m.to,a),belly=len(C).at(-1)!;
  return{A,B,C,belly,ax,to,total:belly+(ax.length?path([C[N-1],...ax]):0)+(to.length?path([...to,C[0]]):0)}}
for(const m of SHAPES){const s=spine(m,REST);m.L0=s.total;m.belly0=s.belly}
// šlacha jako pásek, který se od bříška zužuje
function cord(pts: XY[], w0: number, w1: number, max = 30) {const c=curve(pts),acc=len(c),fade=Math.min(acc.at(-1)!,max)||1;
  const side=(s: number)=>c.map((p,i): XY=>{const q=c[Math.min(i+1,c.length-1)],o=c[Math.max(i-1,0)],x=q[0]-o[0],y=q[1]-o[1],n=Math.hypot(x,y)||1,w=(w1+(w0-w1)*Math.max(0,1-acc[i]/fade))*s/2;return[p[0]-y/n*w,p[1]+x/n*w]});
  return d(side(1))+d(side(-1).reverse()).replace('M','L')+'Z'}
// zaoblený konec mezi dvěma okraji
const cap = (E: XY[], F: XY[], i: number, j: number, pts: XY[]) => pts.length?d(curve([E[j],E[i],...pts,F[i],F[j]]).slice(12,12*(pts.length+2)+1)).replace('M','L'):'';
// vlákna plochého svalu: rovnoběžky pod úhlem deg uvnitř obrysu pts (přesný tvar dořízne maska)
function hatch(pts: XY[], deg: number, rnd: () => number, light: string[], dark: string[]) {
  const c=Math.cos(deg*Math.PI/180),s=Math.sin(deg*Math.PI/180),P=pts.map(([x,y]): XY=>[x*c+y*s,y*c-x*s]),V=P.map((p)=>p[1])
  const v1=Math.max(...V)
  for(let v=Math.min(...V)+3,j=0;v<v1;v+=5.5+rnd()*2,j++){const wob=(rnd()-.5)*3
    // čára jen od okraje k okraji: delší by zbytečně zvětšovala výřez kresby
    let u0=Infinity,u1=-Infinity
    P.forEach(([au,av],i)=>{const[bu,bv]=P[(i+1)%P.length];if((av<v)!==(bv<v)){const u=au+(bu-au)*(v-av)/(bv-av);u0=Math.min(u0,u);u1=Math.max(u1,u)}})
    if(u1>u0)(j%2?light:dark).push(d(Array.from({length:9},(_,i): XY=>{const u=u0+(u1-u0)*i/8,w=v+wob*Math.sin(i*.8);return[u*c-w*s,u*s+w*c]})))}
}
export function shape(m: Muscle, a: Angles, boost: number) {
  const{A,B,C,to,total}=spine(m,a);
  // šlacha se nenatahuje: celá změna délky připadá na bříško
  const ratio=1+(total-m.L0)/m.belly0,k0=boost?1+.45*boost:Math.min(1.7,Math.max(.8,Math.pow(Math.max(.5,ratio),-1.8))),k=1+(k0-1)*(m.bk??1);
  const swell=(E: XY[])=>E.map((p,i)=>mix(C[i],p,1+(k-1)*Math.sin(Math.PI*i/(N-1))));
  const X=swell(A),Y=swell(B),h=N>>1,w=Math.hypot(X[h][0]-Y[h][0],X[h][1]-Y[h][1]);
  const outline=d(X)+cap(X,Y,N-1,N-5,posed(m.ic,a))+d(Y.slice().reverse()).replace('M','L')+cap(Y,X,0,4,posed(m.oc,a))+'Z';
  // svalová vlákna: pseudonáhodná, ale pořád stejná pro daný sval
  let seed=[...m.id].reduce((s,c)=>s*31+c.charCodeAt(0),7)%2147483646+1;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647,count=Math.max(4,Math.min(15,Math.round(w/3.6))),light: string[]=[],dark: string[]=[];
  for(let j=1;j<=count;j++){const v=(j+(rnd()-.5)*.7)/(count+1),i0=Math.floor(rnd()*N*.22),i1=N-Math.floor(rnd()*N*.22);
    (j%2?light:dark).push(d(X.slice(i0,i1).map((p,i)=>mix(p,Y[i0+i],v+.012*Math.sin((i0+i)*.22+j*2.1)))))}
  if(m.hatch!==undefined){light.length=dark.length=0;hatch([...X,...Y.slice().reverse()],m.hatch,rnd,light,dark)}
  const T=m.ten.map(t=>posed(t,a)),w0=m.w0??9,w1=m.w1??2.8;
  const wide=(i: number)=>Math.hypot(X[i][0]-Y[i][0],X[i][1]-Y[i][1]);
  // plochá šlacha (tf) začíná už pod koncem bříška, ať na ni plynule navazuje
  const cords=T.map((t,i)=>i?cord(t,w1,w1):cord([...(m.tf?[C[N-7]]:[]),C[N-1],...t],Math.max(w1,Math.min(w0,wide(N-(m.tf?7:2))+2)),w1,m.tf));
  if(to.length)cords.push(cord([C[0],...to.slice().reverse()],5,3));
  return{c:C[h],ratio,outline,pts:[...X,...Y],line:d(C),light:light.join(''),dark:dark.join(''),cords,
    // sp: jak daleko a jak široce vybíhá šlacha do bříška (1 = třetina)
    spear:m.sp?cord([1,6*m.sp+1,12*m.sp+1].map((i)=>C[N-Math.min(N,Math.round(i))]),Math.min(w0*.5*m.sp,wide(N-6)*.6),0,m.sp>1?200:30):'',
    apo:m.apo.length?d(curve(posed(m.apo,a).concat([tr(m.apo[0],a)])))+'Z':'',
    sep:m.sep.length?d(curve(posed(m.sep,a))):'',
    pale:m.pale.map(t=>d(curve(posed(t,a).concat([tr(t[0],a)])))+'Z').join(''),
    af:m.af.map(t=>d(curve(posed(t,a)))).join('')}}

/** obrys míst začátku a úponu při daných úhlech: drží se svých kostí */
export function spotPath(s: Spot, a: Angles) {
  const pts = s.pts.map((p) => tr(p, a))
  if (pts.length === 1) return d(pts) + 'l.01 0'
  return s.area ? d(curve(pts.concat([pts[0]]))) + 'Z' : d(curve(pts))
}
