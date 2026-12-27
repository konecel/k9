// Svaly pánevní končetiny pro stránku Pitva: geometrie kresby a popisky.
// Kresby jsou vlastní a zjednodušené (polohy podle studijních nákresů), popisy ještě nejsou ověřené v Millerovi.
//
// Zápis bodu: "p x,y" / "f" / "t" / "m" / "k" = souřadnice v kresbě, které se hýbou s pánví, stehnem, bércem,
// hleznem nebo čéškou. "F u,h" / "T" / "M" = podél stehna, bérce, nártu (u = 0..1 od horního kloubu, h = dozadu).
// "~0.4" = bod sleduje svou kost jen ze 40 %, zbytek drží s kostí nad ní.
// a, b = dva okraje svalu od začátku k úponu; oc, ic = tvar konce; to, ten = šlachy; apo, af = povázka;
// ax = dráha k úponu pro výpočet délky; bk = jak moc se sval vyklene. Pořadí = pořadí kreslení uvnitř vrstvy.

export type Joint = 'hip' | 'stifle' | 'hock'

export interface MuscleSource {
  id: string
  /** latinský název */
  lat: string
  /** 1 povrchová, 2 střední, 3 hluboká vrstva */
  l: 1 | 2 | 3
  /** pohyb kloubů při plném stahu ve stupních, kladně po směru hodin */
  act: Partial<Record<Joint, number>>
  a: string
  b: string
  oc?: string
  ic?: string
  to?: string
  ten?: string[]
  apo?: string
  af?: string[]
  ax?: string
  sep?: string
  w0?: number
  w1?: number
  bk?: number
  /** vyklene se i tam, kde se délka na kresbě skoro nemění */
  swell?: 1
  /** šlacha zabíhá hrotem do bříška */
  sp?: 1
  /** prostý pruh: při pohybu se natahuje rovnoměrně */
  lin?: 1
  /** kreslí se pod pánví */
  under?: boolean
  /** začátek */
  z: string
  /** úpon */
  u: string
  /** co dělá */
  f: string
  /** hláška, když pohyb z boku není vidět */
  note?: string
}

export const SOURCE: MuscleSource[] = [
// hluboká vrstva
{id:'ilio',under:true,lat:'m. iliopsoas',l:3,act:{hip:35},bk:.8,
 a:'p96,126 p140,131 p188,143 p232,163 p261,187 f275,203',b:'p96,148 p138,163 p184,181 p222,197 p249,210 f267,216',oc:'p86,137',
 w0:10,w1:6,
 ax:'f271,210 f277,208',
 z:'bederní obratle a kost kyčelní',u:'malý chocholík stehenní kosti',f:'Hlavní ohýbač kyčle.'},
{id:'glp',lat:'m. gluteus profundus',l:3,act:{hip:-15},bk:.5,
 a:'p238,127 p256,148 p278,163 p296,172 f310,175',b:'p333,149 p334,157 p330,163 f324,168 f320,172',oc:'p312,139 p286,128 p260,121',
 w0:8,w1:6,
 ax:'f316,174 f321,170',
 z:'tělo kosti kyčelní',u:'velký chocholík',f:'Natahuje a odtahuje kyčel, otáčí ji dovnitř.'},
{id:'pir',lat:'m. piriformis',l:3,act:{hip:-16},
 a:'p296,122 p311,135 f321,148 f325,159',b:'p287,134 p295,150 f305,161 f316,167',oc:'p287,124',
 w0:8,w1:4,
 ax:'f321,164 f320,171',
 z:'bok křížové kosti a 1. ocasní obratel',u:'velký chocholík',f:'Natahuje a odtahuje kyčel.'},
{id:'qf',swell:1,lat:'m. quadratus femoris',l:3,act:{hip:-14},bk:.7,
 a:'p390,221 p362,209 p336,204 f312,200',b:'p386,238 p358,232 p330,224 f306,215',oc:'p394,230',ic:'f306,207',
 z:'spodní strana sedacího hrbolu',u:'stehenní kost pod velkým chocholíkem',f:'Natahuje kyčel a otáčí ji ven.'},
{id:'pop',swell:1,lat:'m. popliteus',l:3,act:{stifle:-12},bk:.6,
 a:'f261,363 T.08,17 T.18,18 T.29,13',b:'f255,371 T.08,5 T.18,3 T.29,4',ic:'T.31,8',
 to:'f258,355 f260,369',
 z:'vnější kondyl stehenní kosti',u:'horní zadní část holenní kosti',f:'Stabilizuje koleno a otáčí holeň dovnitř.'},
{id:'dff',sp:1,lat:'m. flexor digitorum profundus',l:3,act:{hock:-25},
 a:'T.09,11 T.22,6 T.42,3 T.62,4 T.8,8',b:'T.09,19 T.2,30 T.37,31 T.55,24 T.7,15 T.8,11',oc:'T.05,15',
 ten:['T.82,9 t366,498 m378,524 m368,580 m364,640 m356,672 m326,690 m297,701'],w0:9,w1:2.4,
 z:'zadní strana holenní a lýtkové kosti',u:'poslední články prstů',f:'Ohýbá prsty, pomáhá natáhnout hlezno.'},
{id:'edlat',lat:'m. extensor digitorum lateralis',l:3,act:{},
 a:'T.2,9 T.31,3 T.44,3 T.58,7',b:'T.2,15 T.31,15 T.44,13 T.58,10',
 ten:['T.62,9 T.78,9 T.93,11 m365,552 m362,610 m353,664 m327,688'],w0:5,w1:1.8,
 z:'horní část lýtkové kosti',u:'5. prst',f:'Natahuje a odtahuje 5. prst.',note:'Natahuje 5. prst. Na této kresbě pohyb prstu není vidět.'},
{id:'fbr',swell:1,lat:'m. fibularis brevis',l:3,act:{hock:18},
 a:'T.52,1 T.62,-2 T.73,0 T.83,4',b:'T.52,7 T.62,10 T.73,10 T.83,7',
 ten:['T.87,6 T.96,10 m368,536 m364,552 m361,570'],w0:5,w1:1.8,
 z:'spodní dvě třetiny lýtkové a holenní kosti',u:'horní konec 5. nártní kosti',f:'Ohýbá hlezno.'},
// střední vrstva
{id:'add',lat:'mm. adductores',l:2,act:{hip:-14},bk:.4,
 a:'p303,237 f303,229 f302,221',b:'p385,234 f366,268 f340,300 f308,328 f284,344 f270,340',oc:'p366,242 p332,247',ic:'f293,240 f286,270 f277,306',
 z:'spodina pánve',u:'zadní strana stehenní kosti',f:'Přitahují končetinu k tělu (z boku není vidět) a pomáhají natáhnout kyčel.'},
{id:'sm',lat:'m. semimembranosus',l:2,act:{hip:-28},bk:.5,
 a:'p392,221 f368,240 f338,278 f309,318 f287,344 t282,366~.6',b:'p424,221 f422,250 f404,294 f374,338 f342,366 t312,386~.6',oc:'p411,212',ic:'t296,384~.6',
 sep:'p409,222 f390,252 f362,292 f332,332 t300,370~.6',ax:'t292,386~.6',
 z:'sedací hrbol',u:'spodní konec stehenní kosti a holeň',f:'Natahuje kyčel.'},
{id:'rf',sp:1,lat:'m. rectus femoris',l:2,act:{hip:22,stifle:32},
 a:'p266,183 f236,206 f216,238 f205,278 f205,312 f212,333',b:'p271,194 f260,222 f246,260 f234,296 f226,320 f220,334',
 ten:['f216,340 k218,351'],w0:11,w1:7,
 z:'kost kyčelní před jamkou',u:'přes čéšku na hrbol holenní kosti',f:'Ohýbá kyčel a natahuje koleno.'},
{id:'vas',lat:'m. vastus lateralis',l:2,act:{stifle:40},bk:.8,
 a:'f309,170 f286,185 f256,214 f232,252 f218,292 f213,320 k217,345',b:'f327,187 f320,214 f306,254 f283,298 f258,332 k230,350',oc:'f322,171',ic:'',
 ten:['k220,354 k218,356'],w0:12,w1:10,
 z:'horní část stehenní kosti',u:'přes čéšku na hrbol holenní kosti',f:'Natahuje koleno.'},
{id:'acc',lin:1,lat:'m. abductor cruris caudalis',l:2,act:{},
 a:'p411,201 f404,244 f386,302 f363,350 t340,392~.4 t325,428 t316,448',b:'p420,203 f415,247 f397,307 f374,356 t351,396~.4 t335,430 t319,450',
 z:'sakrotuberální vaz u sedacího hrbolu',u:'povázka bérce',f:'Spolu se zadní částí m. biceps femoris odtahuje končetinu.',note:'Odtahuje nohu do strany. Z boku to vidět není.'},
{id:'sdf',sp:1,lat:'m. flexor digitorum superficialis',l:2,act:{stifle:-18,hock:-28},
 a:'f271,348 T.1,18~.4 T.25,16~.85 T.42,21 T.56,28 T.66,32',b:'f282,345 T.09,35~.35 T.23,42~.8 T.4,43 T.55,40 T.66,36',oc:'f275,340',
 ten:['T.76,37 T.88,41 m398,496 m386,544 m373,600 m365,662 m341,685 m311,696'],w0:9,w1:3.4,
 z:'zadní strana spodního konce stehenní kosti',u:'patní hrbol a prsty',f:'Ohýbá prsty, natahuje hlezno a pomáhá ohnout koleno.'},
{id:'edl',sp:1,lat:'m. extensor digitorum longus',l:2,act:{hock:30},
 a:'T.11,-7 T.2,-19 T.34,-23 T.5,-19 T.64,-13 T.74,-10',b:'T.12,0 T.22,1 T.36,0 T.5,-2 T.64,-4 T.74,-7',
 to:'f243,357 f246,372 t257,386',ten:['T.8,-9 T.92,-12 m348,546 m344,600 m340,652 m320,673 m295,697'],w0:8,w1:2.2,
 z:'spodní konec stehenní kosti',u:'poslední články prstů',f:'Natahuje prsty a ohýbá hlezno.'},
// povrchová vrstva
{id:'gas',sp:1,lat:'m. gastrocnemius',l:1,act:{stifle:-28,hock:-34},
 a:'f267,346 T.1,15~.35 T.22,12~.75 T.36,15 T.5,21 T.62,28 T.71,34',b:'f284,339 T.06,47~.3 T.17,62~.7 T.32,66~.95 T.47,60 T.6,49 T.73,40',oc:'f273,336',
 ten:['T.82,38 T.9,39 m393,497'],w0:17,w1:8,
 z:'zadní strana spodního konce stehenní kosti',u:'patní hrbol (Achillova šlacha)',f:'Natahuje hlezno a pomáhá ohnout koleno.'},
{id:'fib',sp:1,lat:'m. fibularis longus',l:1,act:{hock:24},
 a:'T.03,3 T.11,-5 T.22,-8 T.34,-3 T.47,3',b:'T.02,17 T.12,20 T.23,16 T.36,10 T.48,7',oc:'T-.01,9',
 ten:['T.6,0 T.8,-2 T.95,-2 m360,531 m362,552 m369,567 m352,578'],w0:9,w1:2.4,
 z:'horní konec lýtkové a holenní kosti',u:'4. zánártní kost a báze nártních kostí',f:'Ohýbá hlezno a vytáčí tlapu.'},
{id:'tc',sp:1,lat:'m. tibialis cranialis',l:1,act:{hock:36},
 a:'T.04,-17 T.11,-30 T.23,-34 T.37,-30 T.52,-22 T.65,-17 T.73,-15',b:'T.08,-3 T.2,-6 T.35,-8 T.5,-10 T.63,-10 T.73,-11',oc:'T.02,-9',
 ten:['T.82,-16 T.93,-19 t349,529 m345,551 m356,581'],w0:10,w1:3,
 z:'horní přední část holenní kosti',u:'vnitřní strana nártu',f:'Hlavní ohýbač hlezna.'},
{id:'st',lat:'m. semitendinosus',l:1,act:{hip:-18,stifle:-45,hock:-12},
 a:'p417,209 f408,250 f391,294 t368,329~.12 t345,354~.3 t330,378~.55 t318,394~.8',b:'p434,208 p440,230 f433,264 f416,305 t394,342~.12 t371,368~.3 t351,390~.55 t332,406~.8',oc:'p428,199',
 ten:['t340,408~.8 t362,446 t377,476 m393,503'],w0:12,w1:2.4,
 ax:'t308,408~.8 t290,412 t270,402',
 z:'sedací hrbol',u:'horní část holenní kosti a šlachou k patní kosti',f:'Ohýbá koleno, natahuje kyčel a hlezno.'},
{id:'tfl',lat:'m. tensor fasciae latae',l:1,act:{hip:25,stifle:10},bk:.5,
 a:'p170,119 p167,146 p175,182 p187,219 f202,256',b:'p181,123 p206,148 p238,165 p266,180 f282,198 f267,234',ic:'f219,262 f243,252',
 apo:'f202,255 f219,262 f243,252 f267,234 f284,202 p312,192 p352,195 p340,226 f303,270 f278,304 f256,334 k232,355 k215,353 f207,312',af:['f214,266 f213,306 k217,346','f232,262 f228,302 k224,348','f250,254 f246,300 k233,346','f266,238 f268,280 f254,325'],ax:'f228,300 k221,348',
 z:'přední hrbol kosti kyčelní',u:'stehenní povázka k čéšce',f:'Ohýbá kyčel a pomáhá natáhnout koleno.'},
{id:'bf',lat:'m. biceps femoris',l:1,act:{hip:-22,stifle:-25},bk:.45,
 a:'p366,171 p353,190 p336,212 f317,244 f297,275 f278,304 f258,329 f243,346',b:'p422,202 p430,227 f427,262 f411,301 f387,334 f362,354 f338,362',oc:'p394,183',ic:'f254,360 f283,367 f312,365',
 apo:'f243,345 f254,360 f283,367 f312,365 f338,361 t346,378~.6 t326,398~.8 t292,408 t262,404 t242,392 k229,372 k224,354',
 af:['f262,361 k245,366 k229,366','f276,367 t254,392 t241,393','f292,369 t276,398 t266,404','f308,367 t300,396 t294,407','f324,365 t326,386 t322,397'],ax:'f292,372 t268,398',ten:['t338,404~.8 t358,440 t375,474 m392,503'],w0:4,w1:2.2,
 z:'sedací hrbol a sakrotuberální vaz',u:'povázkou na čéšku, holeň a k patní kosti',f:'Natahuje kyčel; zadní část pomáhá ohnout koleno.'},
{id:'glm',lat:'m. gluteus medius',l:1,act:{hip:-28},bk:.6,
 a:'p190,87 p215,85 p244,95 p273,112 p299,132 f316,149 f325,162',b:'p169,123 p186,141 p213,156 p243,171 p271,182 f298,183 f316,174',oc:'p162,113 p168,97',
 w0:11,w1:7,
 ax:'f321,169 f321,175',
 z:'křídlo kosti kyčelní',u:'velký chocholík',f:'Silný natahovač a odtahovač kyčle.'},
{id:'gls',lat:'m. gluteus superficialis',l:1,act:{hip:-20},bk:.6,
 a:'p297,121 p297,142 f292,166 f293,191 f302,210',b:'p347,140 p357,160 f348,186 f330,205 f313,217',oc:'p335,128 p316,119',
 w0:8,w1:5,
 ax:'f307,215 f306,219',
 z:'křížová kost',u:'třetí chocholík',f:'Natahuje a odtahuje kyčel.'},
{id:'sar',lin:1,lat:'m. sartorius',l:1,act:{hip:26,stifle:8},bk:.8,
 a:'p165,109 p151,128 p156,166 f165,212 f176,257 f189,301 f203,338 k212,355',b:'p178,108 p167,130 p171,166 f180,212 f192,256 f204,297 f214,331 k220,349',oc:'p173,102',
 z:'hřeben kosti kyčelní',u:'u čéšky',f:'Ohýbá kyčel. Přední část pomáhá natáhnout koleno; zadní (tady nekreslená) ho ohýbá.'},
]
