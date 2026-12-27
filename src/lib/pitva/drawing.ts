// Kresba pitvy: poloha bodů podle úhlů v kloubech, tvary svalů a kostra jako SVG.
import { SOURCE, type Joint, type MuscleSource } from './muscles'

export type XY = [number, number]
export type Angles = Record<Joint, number>
/** p pánev, f stehno, k čéška, t bérec, m hlezno a tlapa */
type Seg = 'p' | 'f' | 'k' | 't' | 'm'
export interface Pt { b: Seg; x: number; y: number; w: number | null; t?: number; I?: Pt; lin?: number }

// klouby v klidu; kladný úhel = po směru hodin
const J: Record<Joint, XY> = { hip: [298, 178], stifle: [248, 362], hock: [366, 522] }
// kosti: p pánev, f stehno, k čéška (jde s polovinou pohybu kolene), t bérec, m hlezno a tlapa
const UP: Record<Exclude<Seg, 'p'>, Seg> = { f: 'p', k: 'f', t: 'f', m: 't' }
// pomocné souřadnice podél kostí: F stehno, T bérec, M nárt; u = 0..1 od horního kloubu, h = posun dozadu
const FR: Record<string, [Seg, number, number, number, number, number, number]> = {F:['f',298,178,-50,184,.965,.262],T:['t',248,362,118,160,.805,-.594],M:['m',366,522,-13,134,.995,.097]};
// "t340,374~.4" sleduje bérec jen ze 40 %, zbytek drží se stehnem (měkké tkáně za kloubem)
function P(s: string): Pt {const[xy,w]=s.slice(1).split('~'),[x,y]=xy.split(',').map(Number),r=FR[s[0]],o=w===undefined?null:+w;
  if(r){const[b,x0,y0,dx,dy,nx,ny]=r;return{b,x:x0+dx*x+nx*y,y:y0+dy*x+ny*y,w:o}}
  return{b:s[0] as Seg,x,y,w:o}}
const L = (s?: string): Pt[] => (s ? s.split(' ').map(P) : [])
function rot([x,y]: XY, [cx,cy]: XY, d: number): XY {const r=d*Math.PI/180,c=Math.cos(r),s=Math.sin(r);return[cx+(x-cx)*c-(y-cy)*s,cy+(x-cx)*s+(y-cy)*c]}
function tr1(b: Seg, x: number, y: number, a: Angles): XY {let q: XY = [x,y];
  if(b==='m')q=rot(q,J.hock,a.hock);
  if(b==='m'||b==='t')q=rot(q,J.stifle,a.stifle);
  if(b==='k')q=rot(q,J.stifle,a.stifle*.7);
  if(b!=='p')q=rot(q,J.hip,a.hip);
  return q}
function own(p: Pt, a: Angles): XY {const q=tr1(p.b,p.x,p.y,a);if(p.w===null)return q;
  const r=tr1(UP[p.b as Exclude<Seg, 'p'>],p.x,p.y,a);return[r[0]+(q[0]-r[0])*p.w,r[1]+(q[1]-r[1])*p.w]}
// svaly od pánve: začátek drží, konec jde s kostí a tvar mezi nimi se plynule natáhne
export function tr(p: Pt, a: Angles): XY {const q=own(p,a);if(p.t===undefined)return q;
  const i=own(p.I!,a),t=p.t,dx=i[0]-p.I!.x,dy=i[1]-p.I!.y;
  if(p.b==='p')return[p.x+dx*t,p.y+dy*t];
  const n=Math.min(1,Math.max(0,(t-.6)/.4)),m=p.lin?0:n*n*(3-2*n);
  return[p.x+t*((1-m)*dx+m*(q[0]-p.x)),p.y+t*((1-m)*dy+m*(q[1]-p.y))]}


export interface Muscle extends Omit<MuscleSource, 'a' | 'b' | 'oc' | 'ic' | 'to' | 'ten' | 'apo' | 'af' | 'ax' | 'sep' | 'inner' | 'also'> {
  a: Pt[]
  b: Pt[]
  oc: Pt[]
  ic: Pt[]
  to: Pt[]
  ten: Pt[][]
  apo: Pt[]
  af: Pt[][]
  ax: Pt[]
  sep: Pt[]
  /** délka a délka bříška v klidu */
  L0: number
  belly0: number
  /** tvar pro pohled zevnitř, pokud se liší */
  inner?: Muscle
  /** druhé bříško */
  also?: Muscle
}

const build = ({ inner, also, ...s }: MuscleSource): Muscle => ({
  ...s,
  a: L(s.a), b: L(s.b), oc: L(s.oc), ic: L(s.ic), to: L(s.to), apo: L(s.apo), ax: L(s.ax), sep: L(s.sep),
  ten: (s.ten ?? []).map(L), af: (s.af ?? []).map(L),
  L0: 0, belly0: 1,
  inner: inner && build({ ...s, ...inner }),
  also: also && build({ ...s, ...also }),
})
export const MUSCLES: Muscle[] = SOURCE.map(build)
const SHAPES = MUSCLES.flatMap((m) => [m, m.inner, m.also].filter((x): x is Muscle => !!x))

// svaly od pánve: ke každému bodu, jak daleko leží na cestě od začátku k úponu
const mid = (p: Pt, q: Pt): XY => [(p.x + q.x) / 2, (p.y + q.y) / 2]
for (const m of SHAPES) {
  if (m.a[0].b !== 'p') continue
  const O = mid(m.a[0], m.b[0]), ma = m.a.at(-1)!, mb = m.b.at(-1)!,
    I: Pt = m.ax.at(-1) ?? m.ten[0]?.at(-1) ?? { b: ma.b, x: (ma.x + mb.x) / 2, y: (ma.y + mb.y) / 2, w: ma.w },
    x = I.x - O[0], y = I.y - O[1]
  // povázka (apo, af) se nenatahuje od pánve, drží se kostí pod ní, jinak se při pohybu rozjede
  for (const p of [m.a, m.b, m.oc, m.ic, m.ax, m.to, m.sep, ...m.ten].flat()) {
    p.t = Math.min(1, Math.max(0, (((p.x - O[0]) * x + (p.y - O[1]) * y) / (x * x + y * y)) * 1.1))
    p.I = I
    p.lin = m.lin
  }
}

// ---------- geometrie ----------
function curve(p: XY[]): XY[] {const o: XY[] = [];for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c;
  for(let k=0;k<12;k++){const t=k/12,t2=t*t,t3=t2*t;const at=(j: 0|1)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3);o.push([at(0),at(1)])}}
  o.push(p[p.length-1]);return o}
function len(c: XY[]): number[] {const acc=[0];for(let i=1;i<c.length;i++)acc.push(acc[i-1]+Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]));return acc}
function resample(c: XY[], n: number): XY[] {const acc=len(c),T=acc.at(-1)!,o: XY[] = [];let j=0;
  for(let i=0;i<n;i++){const s=T*i/(n-1);while(j<acc.length-2&&acc[j+1]<s)j++;const t=(s-acc[j])/(acc[j+1]-acc[j]||1);o.push(mix(c[j],c[j+1],t))}
  return o}
const d = (c: XY[]) => 'M'+c.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L');
const mix = (p: XY, q: XY, f: number): XY => [p[0]+(q[0]-p[0])*f, p[1]+(q[1]-p[1])*f]
const N=36, rest: Angles = { hip: 0, stifle: 0, hock: 0 }
const posed = (pts: Pt[], a: Angles) => pts.map((p) => tr(p, a))
const path = (pts: XY[]) => len(curve(pts)).at(-1)!
function spine(m: Muscle, a: Angles) {
  const A=resample(curve(posed(m.a,a)),N),B=resample(curve(posed(m.b,a)),N),C=A.map((p,i)=>mix(p,B[i],.5));
  const ax=posed(m.ax.length?m.ax:m.ten[0]||[],a),to=posed(m.to,a),belly=len(C).at(-1)!;
  return{A,B,C,belly,ax,to,total:belly+(ax.length?path([C[N-1],...ax]):0)+(to.length?path([...to,C[0]]):0)}}
for(const m of SHAPES){const s=spine(m,rest);m.L0=s.total;m.belly0=s.belly}
// šlacha jako pásek, který se od bříška zužuje
function cord(pts: XY[], w0: number, w1: number) {const c=curve(pts),acc=len(c),fade=Math.min(acc.at(-1)!,30)||1;
  const side=(s: number)=>c.map((p,i): XY=>{const q=c[Math.min(i+1,c.length-1)],o=c[Math.max(i-1,0)],x=q[0]-o[0],y=q[1]-o[1],n=Math.hypot(x,y)||1,w=(w1+(w0-w1)*Math.max(0,1-acc[i]/fade))*s/2;return[p[0]-y/n*w,p[1]+x/n*w]});
  return d(side(1))+d(side(-1).reverse()).replace('M','L')+'Z'}
// zaoblený konec mezi dvěma okraji
const cap = (E: XY[], F: XY[], i: number, j: number, pts: XY[]) => pts.length?d(curve([E[j],E[i],...pts,F[i],F[j]]).slice(12,12*(pts.length+2)+1)).replace('M','L'):'';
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
  const T=m.ten.map(t=>posed(t,a)),w0=m.w0??9,w1=m.w1??2.8;
  const wide=(i: number)=>Math.hypot(X[i][0]-Y[i][0],X[i][1]-Y[i][1]);
  const cords=T.map((t,i)=>i?cord(t,w1,w1):cord([C[N-1],...t],Math.max(w1,Math.min(w0,wide(N-2)+2)),w1));
  if(to.length)cords.push(cord([C[0],...to.slice().reverse()],5,3));
  return{c:C[h],ratio,outline,line:d(C),light:light.join(''),dark:dark.join(''),cords,
    spear:m.sp?cord([C[N-1],C[N-7],C[N-13]],Math.min(w0*.5,wide(N-6)*.6),0):'',
    apo:m.apo.length?d(curve(posed(m.apo,a).concat([tr(m.apo[0],a)])))+'Z':'',
    sep:m.sep.length?d(curve(posed(m.sep,a))):'',
    af:m.af.map(t=>d(curve(posed(t,a)))).join(''),
    g:[...X[h],...Y[h]].map(v=>v.toFixed(1))}}

// ---------- kosti ----------
const B = (path: string, fill = 'url(#pitva-bone)') => `<path d="${path}" fill="${fill}" stroke="#86704d" stroke-width="1.3" stroke-linejoin="round"/>`;
const line = (path: string, col = '#a48a5e', w = 1.1, op = .85) => `<path d="${path}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
const cart = (path: string) => line(path,'#b9d3dc',3,.95);
const oval = (x: number, y: number, rx: number, ry: number, fill = '#7a6342', op = .8, r = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})" fill="${fill}" opacity="${op}"/>`;
const ball = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#pitva-bone)" stroke="#86704d" stroke-width="1.2"/>`;
// dlouhá kůstka s rozšířenými konci
function long(x1: number, y1: number, x2: number, y2: number, a: number, s: number, b: number) {const dx=x2-x1,dy=y2-y1,T=Math.hypot(dx,dy),ux=dx/T,uy=dy/T;
  const q=(t: number, w: number)=>(x1+ux*t*T-uy*w).toFixed(1)+' '+(y1+uy*t*T+ux*w).toFixed(1);a/=2;s/=2;b/=2;
  return`M${q(0,a)}C${q(.2,a)} ${q(.22,s)} ${q(.5,s)}C${q(.78,s)} ${q(.8,b)} ${q(1,b)}C${q(1.09,b/2)} ${q(1.09,-b/2)} ${q(1,-b)}C${q(.8,-b)} ${q(.78,-s)} ${q(.5,-s)}C${q(.22,-s)} ${q(.2,-a)} ${q(0,-a)}C${q(-.09,-a/2)} ${q(-.09,a/2)} ${q(0,a)}Z`}
// bederní obratel: trn, tělo, příčný výběžek
const vert = (x: number, y: number, r: number) => `<g transform="translate(${x} ${y}) rotate(${r})">`
  +B('M-11-9L-17-24C-15-30-3-31 1-26L9-9Z')
  +B('M-17-11C-6-7 6-7 17-11C20-4 20 4 17 11C6 5-6 5-17 11C-20 4-20-4-17-11Z')
  +B('M-3-1C-13 4-22 13-25 23C-19 27-8 15 9 3Z')+line('M-14-6C-4-3 6-3 14-6')+`</g>`;
function spineBones(){
  let h=vert(96,113,5)+vert(133,116,9)+vert(170,122,13)+vert(204,130,17);
  h+=B('M212 118L228 101C234 97 241 101 240 108C246 99 257 100 258 112C265 106 275 109 276 120C284 116 295 120 296 128L309 136C307 146 297 149 288 146L218 139Z');
  h+=[[310,138,329,140],[332,141,351,143],[354,144,372,147],[375,148,392,153],[395,154,411,160],[414,162,428,169],[431,171,443,179],[446,182,456,191],[459,194,466,204]]
    .map(([a,b,c,e],i)=>B(long(a,b,c,e,13-i,8-i*.6,12-i))).join('');
  return h}
const HIP_BONE='M190 86C215 83 240 97 257 112C271 125 284 143 299 148C309 151 318 145 327 148C337 152 338 160 347 167C359 177 372 184 389 186C403 187 418 191 428 203C436 214 429 226 415 225C401 224 390 232 372 237C350 245 318 248 297 241C281 235 270 222 269 208C262 195 240 172 214 156C196 144 175 141 165 126C159 108 172 89 190 86Z';
// ucpaný otvor
const hole=()=>
   oval(336,220,25,12,'#faf7f2',1,14)+line('M311 214C318 206 340 207 357 220C360 230 345 234 330 232',undefined,1.4);
// zevnitř: kloubní plocha pro křížovou kost, obloukovitá čára a spona pánevní; kloubní jamka je na druhé straně
const pelvisInner=()=>
   B(HIP_BONE)
  +oval(204,121,27,15,'#c3ab7c',.55,34)+line('M184 110C196 112 214 122 224 134')
  +line('M222 141C246 162 262 186 276 214',undefined,2,.55)+line('M300 239C326 246 358 241 386 231',undefined,3.5,.5)
  +line('M322 156C340 176 372 196 420 209')+hole();
const pelvis=()=>
   B(HIP_BONE)
  +line('M189 94C204 101 222 118 236 138C248 154 262 164 278 170')+line('M182 108C190 128 205 142 221 151')
  +line('M194 91C178 98 170 110 171 124',undefined,3,.5)+line('M322 156C340 176 372 196 420 209')
  +hole()
  +oval(298,178,20,20,'#a9925f',1)+oval(298,178,15,15,'#8c764c',.7);
const femur=()=>
   B('M-14-6C-16-17-3-20 4-11C6-19 12-24 18-19C25-13 22 2 18 14C16 24 19 30 14 40C9 52 9 80 8 100C7 125 7 145 12 165C16 172 25 176 26 188C27 200 15 209 2 205C-4 202-8 206-14 203C-23 198-23 184-20 170C-17 155-14 140-14 120C-14 90-12 60-12 40C-13 30-18 22-14 13C-11 8-13 3-14-6Z')
  +cart('M-13-8C-13-17-3-18 2-12')+cart('M25 190C25 200 14 207 3 204')+cart('M-19 171C-22 184-21 196-14 201')
  +line('M14-15C18-8 17 4 13 12')+line('M-6 4C2 12 10 12 16 8')+line('M-11 19C-7 28-9 35-11 45')
  +line('M4 172C11 178 12 190 6 197')+line('M-12 174C-6 182-5 194-11 200')+line('M3 50C1 90 1 140 4 160',undefined,1,.45)
  +oval(-7,191,2.8,4)+oval(3,60,1.4,2.6)+ball(23,171,6.5);
// lýtková kost leží na vnější straně, při pohledu zevnitř je schovaná za holenní
const fibula=()=>
   B('M15 30C23 27 26 38 20 46C16 60 15 90 13 120C12 150 10 175 11 190C15 198 13 211 4 210C-2 207 1 196 4 190C6 170 8 140 9 120C10 90 11 60 12 47C9 41 10 32 15 30Z')
     +ball(29,17,4);
const shin=()=>
   B('M-19 14C-9 9 0 17 7 15C11 20 24 21 25 30C25 39 16 43 13 53C9 70 8 95 8 120C8 150 8 170 10 182C14 189 15 197 10 202C4 207-3 199-9 204C-15 202-13 190-10 182C-8 170-8 140-9 115C-10 90-16 71-24 54C-31 44-32 30-29 22C-27 16-23 15-19 14Z')
  +cart('M-16 13C-8 11 0 18 7 16C12 20 19 22 23 26')+cart('M-9 202C-3 199 4 205 9 201')
  +line('M-27 27C-25 50-14 76-7 100')+line('M-28 40C-20 38-13 30-12 17')+line('M4 45C1 80 0 130 0 176',undefined,1,.45);
const tibia=(medial: boolean)=>(medial?fibula()+shin():shin()+fibula());
const tarsus=()=>
   `<g opacity=".92">${B(long(-8,44,-10,133,12,7,11),'#d5c190')}</g>`
  +B('M-14 4C-15-7-2-9 5-3C10 2 7 12 2 16C0 23-6 27-12 25C-16 19-15 10-14 4Z')
  +B('M1 14C6 8 12 0 14-12C16-21 22-28 29-24C36-19 32-12 28-8C23 2 20 14 18 26C16 36 8 41 3 34C-1 28-2 20 1 14Z')
  +B('M-14 26C-8 22-1 24 1 29C1 35-4 38-10 37C-15 36-16 30-14 26Z')
  +B('M-13 39C-9 36-3 37-2 42C-3 46-9 48-12 46Z')+B('M0 36C6 33 14 36 14 42C13 49 4 50 0 47C-2 43-2 39 0 36Z')
  +cart('M-13 0C-11-7-2-8 3-4')+line('M24-22C26-17 26-13 24-9')+line('M-9 5C-6 12-6 18-9 22')
  +B(long(1,49,2,135,13,8,12))+line('M1 56C3 80 2 110 2 128',undefined,1,.5)+ball(11,137,4.5);
const claw = (x: number, y: number) => `<path d="M${x} ${y}c-8 0-16 6-21 16c8-4 15-6 22-7z" fill="#5b4a3a"/>`;
const toes=()=>
   `<g opacity=".9" transform="translate(-9 -5)">${B(long(348,664,327,683,10,6,8),'#d5c190')}${B(long(323,686,309,694,8,5,7),'#d5c190')}${claw(307,692)}${B(long(307,694,299,699,8,6,4),'#d5c190')}</g>`
  +B(long(349,665,328,684,11,7,9))+B(long(324,687,310,695,9,6,8))+claw(308,693)+B(long(308,696,299,700,9,7,4));
const SKIN=L('p72,82 p150,68 p232,83 p300,107 p352,119 p420,150 p466,176 p485,213 p474,217 p448,190 p428,187 p442,217 f437,262~.6 f408,330 t370,383~.35 t379,424 t387,466 m408,499 m398,524 m382,580 m373,640 m382,668 m370,698 m338,712 m300,713 m277,709 m289,692 m311,672 m331,640 m342,570 t336,524 t316,496 t270,450 t234,408 f205,376 f196,350 f180,300 f166,258~.5 f158,226~.2 p146,212 p112,198 p74,207 p68,150');

export function bones(a: Angles, under: string, medial: boolean) {
  const F=`rotate(${a.hip} ${J.hip})`,K=F+` rotate(${a.stifle*.7} ${J.stifle})`,T=F+` rotate(${a.stifle} ${J.stifle})`,Mt=T+` rotate(${a.hock} ${J.hock})`;
  const g=(t: string, x: string)=>`<g transform="${t}">${x}</g>`,skin=SKIN.map(p=>tr(p,a));
  const lig=(pts: string[], w: number)=>line(d(pts.map(p=>tr(P(p),a))),'#9fb4ae',w+1.6,1)+line(d(pts.map(p=>tr(P(p),a))),'#e3ece8',w,1);
  return`<defs><linearGradient id="pitva-bone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cbb586"/><stop offset=".28" stop-color="#f8f0da"/><stop offset=".65" stop-color="#eadcb8"/><stop offset="1" stop-color="#bfa777"/></linearGradient></defs>`
   +`<path class="skin" d="${d(curve(skin.concat([skin[0]])))}Z" fill="#8a6a45" fill-opacity=".09" stroke="#8a6a45" stroke-opacity=".45" stroke-width="1.5"/>`
   +spineBones()+under
   // zvenku sedí hlavice v jamce na pánvi; zevnitř je pánev před stehenní kostí
   +(medial?g(F+' translate(298 178) rotate(15.2)',femur())+pelvisInner()
     :pelvis()+g(F+' translate(298 178) rotate(15.2)',femur())+line('M281 185C274 166 290 155 304 157C311 159 316 162 318 167','#86704d',3,.9))
   +lig(['p303,142','p364,168','p420,203'],3)
   +lig(['k217,361','t229,382~.9','t243,401'],7)
   +g(T+' translate(248 362) rotate(-36.4)',tibia(medial))
   +g(Mt,`<g transform="translate(366 522) rotate(6.5)">${tarsus()}</g>${toes()}`)
   +g(K,B('M224 336C232 339 229 352 222 363C219 368 213 368 212 361C211 351 216 340 224 336Z')+line('M222 342C217 348 216 355 217 361'))}
