// Svaly trupu a ocasu. Zápis bodů viz muscles.ts. Pořadí = pořadí kreslení uvnitř vrstvy.
import type { Belly, MuscleSource } from './muscles'
import type { XY } from './rig'
import { RIB_CURVES } from './skeleton'

/** bod v dané části délky žebra */
const along = (rib: XY[], f: number): XY => rib[Math.round(f * (rib.length - 1))]
/** mezižeberní prostory: pruh mezi sousedními žebry, o `inset` užší z každé strany */
const spaces = (inset: number, top: number, end: number): Belly[] =>
  RIB_CURVES.slice(1).map((next, i) => {
    const edge = (rib: XY[], dx: number, to = end) => [top, top + (to - top) * .33, top + (to - top) * .66, to].map((f) => along(rib, f)).map(([x, y]) => `#x${(x + dx).toFixed(0)},${y.toFixed(0)}`).join(' ')
    // poslední žebro je volné a krátké: prostor u něj končí před ohybem, jinak by se okraje překřížily
    const to = i === RIB_CURVES.length - 2 ? end - .34 : end
    return { a: edge(RIB_CURVES[i], inset, to), b: edge(next, -inset, to) }
  })
const external = spaces(4, .1, .97)
const internal = spaces(6, .22, .99)

const LIST: MuscleSource[] = [
// ---------- uvnitř (pod kostrou) ----------
{id:'dia',seg:1,lat:'diaphragma',l:3,under:true,act:{air:6},swell:1,bk:.35,hatch:12,
 a:'x-26,128 y-92,180 y-146,290 x-132,398',b:'x-6,146 y-42,222 y-70,300 x-104,406',
 z:'bederní obratle, žeberní oblouk a hrudní kost',u:'šlašitý střed bránice',f:'Hlavní vdechový sval: při stahu se klenba oploští a plíce nasají vzduch.'},
{id:'ql',lat:'m. quadratus lumborum',l:3,under:true,act:{back:3},swell:1,bk:.5,
 a:'x-100,128 x-20,132 x80,140 p190,140',b:'x-92,148 x-20,158 x80,162 p195,160',
 z:'poslední hrudní obratle a poslední žebra',u:'křídlo kosti kyčelní a křížová kost',f:'Stabilizuje bederní páteř.',note:'Hlavně stabilizuje bedra.'},
{id:'psmi',lat:'m. psoas minor',l:3,under:true,act:{back:9},swell:1,bk:.6,
 a:'x-72,126 x20,146 x100,164 p186,182',b:'x-66,142 x20,166 x100,182 p181,198',ten:['p207,192 p226,194'],w0:8,w1:3,
 z:'těla posledních hrudních a prvních bederních obratlů',u:'kost kyčelní před kloubní jamkou',f:'Ohýbá bedra a podsazuje pánev.'},
// ---------- hluboká vrstva ----------
{id:'rotat',seg:1,lat:'mm. rotatores (longi et breves)',l:3,act:{},swell:1,a:'',b:'',
 z:'příčné výběžky hrudních obratlů',u:'trny obratlů o jeden (breves) nebo dva (longi) dopředu',f:'Krátké svaly v hloubce hrudní páteře: jemně ji otáčejí a zpevňují.',note:'Zpevňují a lehce otáčejí páteř.',n:'rr. dorsales hrudních nervů'},
{id:'inters',seg:1,lat:'mm. interspinales',l:3,act:{},swell:1,a:'',b:'',
 z:'trn obratle',u:'trn sousedního obratle',f:'Spojují sousední trny a zpevňují páteř.',note:'Zpevňují páteř.',n:'rr. dorsales míšních nervů'},
{id:'multi',seg:1,reg:['tr','hl'],lat:'mm. multifidi',l:3,act:{back:-5},swell:1,bk:.4,hatch:52,
 a:'p234,112 x100,102 x-50,100 x-180,100 x-270,104 x-340,138 n-384,138 n-416,104 n-444,58',
 b:'p231,134 x100,126 x-50,124 x-180,124 x-270,130 x-336,162 n-376,166 n-406,134 n-434,80',
 z:'bradavkové, příčné a kloubní výběžky od křížové kosti po krk',u:'trny obratlů zpravidla o dva dopředu',f:'Souvislá řada šikmých snopců po celé délce páteře (od křížové kosti po 2. krční obratel): stabilizuje obratle, natahuje a lehce otáčí páteř. Na ocase pokračuje jako m. sacrocaudalis dorsalis medialis.'},
{id:'spin',seg:1,reg:['tr','hl'],lat:'m. spinalis et semispinalis thoracis et cervicis',l:3,act:{back:-7},swell:1,bk:.4,
 a:'x-42,83 x-132,76 x-219,59 x-291,58 x-340,112 n-388,120 n-422,86',b:'x-40,106 x-130,108 x-220,108 x-292,120 x-336,152 n-382,146 n-414,110',
 z:'trny bederních a zadních hrudních obratlů',u:'trny předních hrudních a krčních obratlů',f:'Natahuje hrudní a krční páteř.'},
{id:'transv',lat:'m. transversus abdominis',l:3,under:true,act:{air:-5},swell:1,bk:.12,hatch:92,
 a:'x-108,268 x-60,176 x20,144 p136,136 p176,142',b:'x-118,384 x-50,356 x10,296 x80,244 p179,218',
 apo:'x-112,372 x-90,408 x-40,362 x20,300 x80,252 p162,226 p186,214 x90,228 x20,272 x-60,344',
 z:'vnitřní plocha posledních žeber a příčné výběžky bederních obratlů',u:'linea alba',f:'Nejhlubší břišní sval: stahuje břicho, pomáhá při výdechu a stabilizuje bedra.'},
{id:'iint',lat:'mm. intercostales interni',l:3,act:{air:-6},swell:1,bk:.2,hatch:122,
 a:internal[0].a,b:internal[0].b,also:internal.slice(1),
 z:'přední okraj žebra',u:'zadní okraj předchozího žebra',f:'Vnitřní mezižeberní svaly stahují žebra k sobě při výdechu.'},
{id:'levco',lat:'mm. levatores costarum',l:3,act:{air:4},swell:1,a:'',b:'',
 z:'příčné výběžky hrudních obratlů',u:'přední okraj následujícího žebra',f:'Malé svaly u horního konce mezižeberních prostorů: táhnou žebra dopředu při nádechu.',note:'Pomáhají při nádechu.',n:'nn. intercostales'},
{id:'rthor',lat:'m. rectus thoracis',l:2,act:{air:4},swell:1,
 a:'x-328,246 x-304,288 x-274,328 x-254,346',b:'x-340,262 x-318,300 x-290,340 x-268,360',
 z:'první žebro',u:'chrupavky 2.–4. žebra a hrudní kost',f:'Pomocný vdechový sval.'},
{id:'retr',lat:'m. retractor costae',l:3,act:{air:-4},swell:1,
 a:'x10,148 x-6,200 x-22,240',b:'x26,156 x10,210 x-12,252',
 z:'příčné výběžky prvních bederních obratlů',u:'poslední žebro',f:'Táhne poslední žebro dozadu.'},
{id:'cocc',lat:'m. coccygeus',l:3,act:{tail:10},swell:1,
 a:'p313,186 p313,160 q322,140',b:'p338,190 p341,168 q356,150',
 z:'sedací trn',u:'první ocasní obratle',f:'Tiskne ocas dolů nebo do strany; tvoří pánevní dno.'},
{id:'lani',med:2,lat:'m. levator ani',l:3,act:{tail:6},swell:1,
 a:'p317,208 p334,184 q362,166',b:'p384,198 p382,182 q398,172',
 z:'pánevní dno (kost kyčelní a stydká)',u:'ocasní obratle za kostrčním svalem',f:'Drží pánevní dno, tlačí ocas dolů a pomáhá při kálení.',note:'Tvoří pánevní dno a svírá ho. Z boku to skoro není vidět.'},
{id:'itcd',seg:1,lat:'mm. intertransversarii dorsales caudae',l:3,act:{tail:-6},swell:1,a:'',b:'',
 z:'křížová kost a příčné výběžky ocasních obratlů',u:'příčné výběžky dalších ocasních obratlů',f:'Uklánějí ocas do strany; při stahu obou stran ho zpevňují.',note:'Uklání ocas do strany.',n:'nn. caudales'},
{id:'itcv',seg:1,lat:'mm. intertransversarii ventrales caudae',l:3,act:{tail:6},swell:1,a:'',b:'',
 z:'křížová kost a příčné výběžky ocasních obratlů',u:'příčné výběžky dalších ocasních obratlů',f:'Uklánějí ocas do strany; při stahu obou stran ho zpevňují.',note:'Uklání ocas do strany.',n:'nn. caudales'},
// ---------- střední vrstva ----------
{id:'oint',lat:'m. obliquus internus abdominis',l:2,act:{back:6,air:-3},swell:1,bk:.15,hatch:146,
 a:'p190,108 x98,128 x34,180 x-12,262',b:'p203,138 p200,186 p188,218',ic:'x-40,322 x6,296 x76,246 p152,222',
 apo:'x-52,334 x-72,400 x-30,352 x20,298 x80,250 p162,224 p190,214 p179,206 x92,222 x20,272',
 z:'hrbol kyčelní kosti a bederní povázka',u:'poslední žebro a linea alba',f:'Opora břišní stěny: drží útroby a stabilizuje trup. Jako břišní lis je stlačuje (výdech, močení, kálení, porod). Při stahu obou stran ohýbá páteř, při stahu jedné ji uklání.'},
{id:'rabd',lat:'m. rectus abdominis',l:2,act:{back:11},swell:1,bk:.3,
 a:'x-264,360 x-222,372 x-189,379',b:'x-256,381 x-224,393 x-187,402',
 also:[{a:'x-186,379 x-150,386 x-111,384',b:'x-184,403 x-148,409 x-109,410'},{a:'x-108,384 x-74,368 x-45,340',b:'x-106,410 x-66,391 x-35,355'},
  {a:'x-43,338 x-10,303 x25,272',b:'x-33,354 x2,320 x35,288'},{a:'x27,270 x64,243 x99,223',b:'x37,285 x72,258 x107,237'},{a:'x101,221 p159,211 p190,213',b:'x109,236 p162,226 p195,231'}],
 z:'hrudní kost a chrupavky prvních žeber',u:'hřeben stydké kosti',f:'Ohýbá hřbet a nese vnitřnosti. Šlachové vložky ho dělí na úseky.'},
{id:'iext',lat:'mm. intercostales externi',l:2,act:{air:7},swell:1,bk:.2,hatch:56,
 a:external[0].a,b:external[0].b,also:external.slice(1),
 z:'zadní okraj žebra',u:'přední okraj následujícího žebra',f:'Zevní mezižeberní svaly zvedají žebra: pomáhají bránici při nádechu.'},
{id:'scal',reg:['tr','hl'],lat:'mm. scaleni',l:2,act:{air:3,neck:-9},swell:1,
 a:'n-422,130 n-394,168 x-340,194 x-290,226 x-238,252',b:'n-408,154 n-378,196 x-338,228 x-300,258 x-244,276',
 also:{a:'n-384,166 x-352,206 x-326,244',b:'n-372,182 x-344,218 x-328,258'},
 z:'příčné výběžky 4.–7. krčního obratle',u:'první až devátá žebra',f:'Táhnou žebra dopředu při nádechu; když jsou žebra pevná, ohýbají krk dolů nebo do strany.'},
{id:'ilioc',seg:1,lat:'m. iliocostalis',l:2,act:{back:-6},swell:1,bk:.4,hatch:154,
 a:'p193,112 x100,124 x0,132 x-90,140 x-190,148 x-276,156 x-336,170',b:'p202,134 x100,144 x0,156 x-90,172 x-190,184 x-276,188 x-330,192',
 z:'kost kyčelní a žebra',u:'žebra ležící dopředu a 7. krční obratel',f:'Natahuje páteř, ukloní ji do strany a fixuje žebra.'},
{id:'longi',seg:1,lat:'m. longissimus thoracis et lumborum',l:2,act:{back:-11},swell:1,bk:.4,
 a:'p195,92 x102,75 x0,79 x-91,88 x-189,92 x-280,112 x-350,138',b:'p207,126 x100,138 x0,136 x-90,142 x-190,146 x-280,156 x-344,170',oc:'p210,108',
 apo:'x-200,86 x-90,84 x0,82 x100,76 p188,80 p197,96 x100,104 x0,108 x-90,108 x-190,106',af:['x-180,96 x-130,86','x-100,104 x-40,84','x-10,106 x60,80','x80,102 p171,78'],
 z:'hřeben kosti kyčelní a trny bederních a hrudních obratlů',u:'příčné výběžky obratlů a žebra až po krk',f:'Nejsilnější natahovač páteře; při stahu jen na jedné straně ji ukloní.'},
{id:'sacd',seg:1,lat:'m. sacrocaudalis dorsalis',l:2,act:{tail:-24},swell:1,
 a:'p224,102 p267,108 q322,126 q382,148 q448,180',b:'p227,118 p269,124 q320,142 q380,162 q446,186',
 z:'bederní obratle a křížová kost',u:'ocasní obratle shora',f:'Zvedá ocas.'},
{id:'sacv',seg:1,lat:'m. sacrocaudalis ventralis',l:2,act:{tail:22},swell:1,
 a:'p245,140 p300,148 q360,161 q412,177 q448,189',b:'p248,156 p300,163 q356,174 q406,187 q444,194',
 z:'spodní strana křížové kosti',u:'ocasní obratle zespodu',f:'Sklápí ocas.'},
// ---------- povrch ----------
{id:'ftl',sheet:1,fa:-24,lat:'fascia thoracolumbalis',l:1,act:{},bk:0,
 a:'x-297,59 x-232,51 x-132,71 x-9,71 x113,69 x198,78 x246,92',b:'x-282,72 x-220,88 x-158,106 x-115,129 x-73,139 x-5,130 x103,117 x184,113 x237,106',
 z:'trny hrudních a bederních obratlů',u:'kost kyčelní; přes boční břišní stěnu dolů k bílé čáře (linea alba), kde srůstá s povázkou druhé strany',
 f:'Pevná vazivová blána. Drží u páteře dlouhé zádové svaly a začínají na ní široké svaly trupu (m. latissimus dorsi, mm. serratus dorsales, šikmé břišní svaly).'},
{id:'sdcr',lat:'m. serratus dorsalis cranialis',l:2,act:{air:5},swell:1,bk:.15,hatch:52,
 a:'x-272,104 x-254,146 x-236,184',b:'x-118,96 x-100,132 x-86,172',oc:'x-196,88',
 ic:'x-222,176 x-208,194 x-192,176 x-178,194 x-162,174 x-148,192 x-132,172 x-116,186',
 apo:'x-280,80 x-200,76 x-112,82 x-104,108 x-190,112 x-272,116',
 z:'povázka hřbetu (střední čára)',u:'2.–10. žebro',f:'Táhne žebra dopředu: pomáhá při nádechu.'},
{id:'sdca',lat:'m. serratus dorsalis caudalis',l:2,act:{air:-5},swell:1,bk:.15,hatch:124,
 a:'x-66,100 x-78,138 x-94,178',b:'x10,98 x-2,142 x-18,192',oc:'x-28,92',ic:'x-82,198 x-70,186 x-54,200 x-40,190 x-28,200',
 z:'hrudní a bederní povázka',u:'11.–13. žebro',f:'Táhne poslední žebra dozadu: pomáhá při výdechu.'},
{id:'oext',lat:'m. obliquus externus abdominis',l:1,act:{back:8,air:-3},swell:1,bk:.1,hatch:36,
 a:'x-238,347 x-199,374 x-153,379',b:'x-6,128 x80,142 p169,178 p202,222',oc:'=x23,159 =x0,184 =x-6,176 =x-27,206 =x-37,198 =x-46,221 =x-56,215 =x-65,238 =x-74,233 =x-85,258 =x-93,254 =x-105,279 =x-112,275 =x-128,302 =x-135,296 =x-150,317 =x-160,310 =x-174,329',ic:'x-92,370 x-24,300 x56,244 p155,212',
 apo:'x-156,372 x-128,398 x-96,404 x-56,372 x-14,328 x24,292 x74,252 p154,226 p203,222 p162,200 x60,236 x-28,298 x-96,366',
 af:['x-130,386 x-92,372','x-80,390 x-40,336','x-20,324 x30,272','x50,262 p154,214'],
 z:'žeberní část: 4./5. až 12. žebro a hluboká povázka trupu; bederní část: 13. žebro a fascia thoracolumbalis',u:'dvěma koncovými aponeurózami: na pecten ossis pubis a spolu s m. obliquus internus abdominis do linea alba',f:'Opora břišní stěny: drží útroby a stabilizuje trup. Jako břišní lis je stlačuje (výdech, močení, kálení, porod). Při stahu obou stran ohýbá páteř, při stahu jedné ji uklání.',
 n:'ventrální větve hrudních nervů (nn. intercostales), n. costoabdominalis, n. iliohypogastricus, n. ilioinguinalis'},
{id:'sphani',lat:'m. sphincter ani externus',l:1,act:{},swell:1,
 a:'p434,177 p441,193 p437,207',b:'p450,183 p458,198 p451,212',
 z:'ocasní povázka',u:'obepíná řitní otvor',f:'Svírá řitní otvor.',note:'Svírá řitní otvor.'},
{id:'cutr',lat:'m. cutaneus trunci',l:1,ghost:1,act:{},swell:1,bk:.08,hatch:14,
 a:'x-282,104 x-120,92 x40,96 p160,128',b:'x-262,262 x-170,378 x-40,336 x50,262 p128,214',
 z:'povázka hýždí a hřbetu',u:'kůže a podpaží',f:'Škube kůží (odhání hmyz). Jeho reflex se vyšetřuje při potížích s páteří.',note:'Hýbe jen kůží.'},
]

export const TRUP: MuscleSource[] = LIST.map((m) => ({ reg: ['tr'], ...m }))
