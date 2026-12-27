// Svaly pro stránku Pitva: geometrie kresby a popisky. Tady je pánevní končetina, ostatní oblasti jsou
// v hk.ts (hrudní končetina), trup.ts a hlava.ts (hlava a krk).
// Kresby jsou vlastní a zjednodušené (polohy podle studijních nákresů). Popisy vycházejí ze studijních
// přehledů svalů psa, v Millerovi ještě nejsou ověřené.
//
// Zápis bodu: písmeno úseku a souřadnice v kresbě; bod se hýbe se svým úsekem (viz Seg v rig.ts):
// "p" pánev, "f" stehno, "t" bérec, "m" hlezno, "k" čéška, "q" ocas, "x" hrudník a bedra, "s" lopatka,
// "h" paže, "r" předloktí, "c" tlapa, "n" krk, "d" hlava, "j" dolní čelist, "y" klenba bránice.
// "F u,h" / "T" / "M" = podél stehna, bérce, nártu (u = 0..1 od horního kloubu, h = dozadu).
// "~0.4" = bod sleduje svou kost jen ze 40 %, zbytek drží s kostí nad ní.
// Souřadnice nejsou konečné: do postoje, ve kterém se pes kreslí, je převádí pose.ts (stejně jako kosti).
// a, b = dva okraje svalu od začátku k úponu; oc, ic = tvar konce; to, ten = šlachy; apo, af = povázka vedle svalu;
// pale = světlé povázkové plochy přes bříška (kreslí se přes celý sval);
// ax = dráha k úponu pro výpočet délky; bk = jak moc se sval vyklene. Pořadí = pořadí kreslení uvnitř vrstvy.

import type { Joint } from './rig'
import { HK } from './hk'
import { TRUP } from './trup'
import { HLAVA } from './hlava'
import { ATTACHMENTS } from './attachments'

export type { Joint }
/** oblast těla: hlava a krk, trup, hrudní a pánevní končetina */
export type Region = 'hl' | 'tr' | 'hk' | 'pk'

/** tvar jednoho bříška; ostatní vlastnosti přebírá od svalu */
export interface Belly { a: string; b: string; oc?: string; ic?: string; ten?: string[]; w0?: number; w1?: number; flow?: number; apo?: string; af?: string[]; pale?: string[] }

export interface MuscleSource {
  id: string
  /** kam sval patří; první je jeho hlavní oblast (bez uvedení pánevní končetina) */
  reg?: Region[]
  /** latinský název */
  lat: string
  /** pohled zvenku: 1 povrchová, 2 střední, 3 hluboká vrstva; 4 = sval je vidět jen zevnitř */
  l: 1 | 2 | 3 | 4
  /** je vidět při pohledu zevnitř: 1 na povrchu, 2 pod povrchovými */
  med?: 1 | 2
  /** jiný tvar pro pohled zevnitř, když z každé strany vypadá sval jinak */
  inner?: Belly
  /** další bříška téhož svalu, kreslí se přes první */
  also?: Belly | Belly[]
  /** konce vedou na kosti, které se v postoji posunuly různě: od bodu s tímto číslem (0 = od začátku)
   *  se body okrajů nedrží svých kostí, ale jdou za oběma konci (viz drawing.ts) */
  flow?: number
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
  pale?: string[]
  ax?: string
  sep?: string
  w0?: number
  w1?: number
  /** na jaké délce se šlacha za bříškem zúží z w0 na w1 (bez uvedení 30) */
  tf?: number
  bk?: number
  /** vyklene se i tam, kde se délka na kresbě skoro nemění */
  swell?: 1
  /** šlacha zabíhá hrotem do bříška */
  /** bílá šlacha vybíhající do bříška: číslo udává, jak daleko (1 = třetina) */
  sp?: number
  /** prostý pruh: při pohybu se natahuje rovnoměrně */
  lin?: 1
  /** kreslí se pod kostmi své končetiny (u trupu a hlavy pod kostrou) */
  under?: boolean
  /** plochý sval: směr vláken ve stupních */
  hatch?: number
  /** leží podél páteře: každý bod jde se svým úsekem, netáhne se od začátku k úponu */
  seg?: 1
  /** tenký podkožní sval: kreslí se průsvitně a jen když je vybraný */
  ghost?: 1
  /** začátek */
  z: string
  /** úpon */
  u: string
  /** co dělá */
  f: string
  /** kde sval na kostře začíná (o) a kam se upíná (i): místa jako body; jeden bod = tečka, víc = čára,
   *  se "Z" na konci plocha, s "*" na začátku na vnitřní straně */
  att?: { o: string[]; i: string[] }
  /** hláška, když pohyb z boku není vidět */
  note?: string
}

const PK: MuscleSource[] = [
// hluboká vrstva
{id:'ilio',med:2,under:true,lat:'m. iliopsoas',l:3,act:{hip:35},bk:.8,
 a:'p124,126 p162,131 p203,143 p241,163 p266,187 f275,203',b:'p124,148 p160,163 p200,181 p233,197 p256,210 f267,216',oc:'p116,137',
 w0:10,w1:6,
 ax:'f271,210 f277,208',
 z:'bederní obratle a kost kyčelní',u:'malý chocholík stehenní kosti',f:'Hlavní ohýbač kyčle.'},
{id:'glp',flow:0,lat:'m. gluteus profundus',l:3,act:{hip:-15},bk:.5,
 a:'p246,127 p262,148 p281,163 p296,172 f310,175',b:'p328,149 p329,157 p326,163 f324,168 f320,172',oc:'p310,139 p288,128 p265,121',
 w0:8,w1:6,
 ax:'f316,174 f321,170',
 z:'hýžďová plocha a tělo kosti kyčelní',u:'velký chocholík',f:'Natahuje kyčel.'},
{id:'pir',flow:0,lat:'m. piriformis',l:3,act:{hip:-16},
 a:'p296,122 p309,135 f321,148 f325,159',b:'p289,134 p295,150 f305,161 f316,167',oc:'p289,124',
 w0:8,w1:4,
 ax:'f321,164 f320,171',
 z:'poslední křížový a první ocasní obratel',u:'velký chocholík',f:'Natahuje kyčel.'},
{id:'obe',lat:'m. obturatorius externus',l:3,act:{},bk:.6,
 a:'p356,212 p339,204 p322,196 f312,187',b:'p348,228 p329,218 p315,208 f307,196',oc:'p360,224',
 w0:6,w1:3,ax:'f312,192 f316,184',
 z:'zevní plocha pánve kolem ucpaného otvoru (foramen obturatum)',u:'trochanterická jáma stehenní kosti',f:'Otáčí končetinu ven.',note:'Otáčí nohu ven. Z boku to vidět není.'},
{id:'gem',lat:'mm. gemelli',l:3,act:{},bk:.6,
 a:'p372,189 p353,181 p334,172 f322,168',b:'p369,203 p350,197 p329,188 f316,182',oc:'p379,197',ic:'f315,173',
 w0:6,w1:3,ax:'f316,176 f314,181',
 z:'tělo sedací kosti pod malým sedacím zářezem',u:'trochanterická jáma stehenní kosti',f:'Otáčejí končetinu ven.',note:'Otáčejí nohu ven. Z boku to vidět není.'},
{id:'obi',med:2,lat:'m. obturatorius internus',l:3,act:{},bk:.6,
 inner:{a:'p300,226 p319,206 p343,193 p364,184',b:'p384,238 p383,220 p381,205 p375,188',oc:'p367,247 p341,250 p312,243',ten:['p374,180 p379,174'],w0:7,w1:3.6},
 a:'p393,217 p387,199 p375,185 p366,185',b:'p381,229 p374,213 p366,199 p361,192',oc:'p395,228',
 ten:['p353,184 p336,177 f320,172'],w0:6,w1:3.6,
 z:'vnitřní plocha pánve kolem ucpaného otvoru',u:'trochanterická jáma; šlacha přejde přes malý sedací zářez a po mm. gemelli',f:'Otáčí končetinu ven.',note:'Otáčí nohu ven. Z boku to vidět není.'},
{id:'qf',swell:1,lat:'m. quadratus femoris',l:3,act:{hip:-14},bk:.7,
 a:'p377,221 p353,209 p331,204 f312,200',b:'p374,238 p350,232 p326,224 f306,215',oc:'p381,230',ic:'f306,207',
 z:'spodní plocha sedací kosti, dovnitř od sedacího hrbolu',u:'trochanterická jáma stehenní kosti',f:'Natahuje kyčel a otáčí končetinu ven.'},
{id:'pop',med:2,swell:1,lat:'m. popliteus',l:3,act:{stifle:-12},bk:.6,
 a:'f261,363 T.08,17 T.18,18 T.29,13',b:'f255,371 T.08,5 T.18,3 T.29,4',ic:'T.31,8',
 to:'f258,355 f260,369',
 z:'jamka na vnějším kondylu stehenní kosti',u:'zezadu na horní části holenní kosti (šlacha jde pod vnějším postranním vazem)',f:'Ohýbá koleno a otáčí bérec dovnitř.'},
{id:'dff',med:2,sp:1,lat:'m. flexor digitorum profundus',l:3,act:{hock:-25},
 a:'T.09,11 T.22,6 T.42,3 T.62,4 T.8,8',b:'T.09,19 T.2,30 T.37,31 T.55,24 T.7,15 T.8,11',oc:'T.05,15',
 ten:['T.82,9 t366,498 m378,524 m368,580 m363,607 m358,645 m356,665 m346,675 m330,681 m319,691 m307,701','m368,580 m365,601 m358,640 m352,661 m341,670 m325,674 m312,682 m299,692','m368,580 m365,607 m367,642 m366,662 m358,670 m345,676 m335,686 m326,697'],w0:9,w1:2.4,
 z:'dvě hlavy (m. flexor digitorum lateralis a medialis) z lýtkové a holenní kosti, pod hleznem se spojí',u:'zespodu na poslední články 2.–5. prstu',f:'Natahuje hlezno a ohýbá prsty.'},
{id:'ed1',lat:'m. extensor digiti I longus',l:3,act:{hock:6},swell:1,
 a:'T.36,-2 T.47,-7 T.58,-8 T.68,-7',b:'T.38,5 T.47,4 T.58,2 T.68,-2',
 ten:['T.82,-8 T.95,-10 m351,546 m347,581 m340,612 m335,639 m327,652'],w0:4,w1:1.4,
 z:'střední třetina lýtkové kosti',u:'povázka nad kloubem 2. prstu',f:'Natahuje 2. prst (a 1., pokud ho pes má) a pomáhá ohnout hlezno.'},
{id:'edlat',swell:1,lat:'m. extensor digitorum lateralis',l:3,act:{hock:8},
 a:'T.2,9 T.31,3 T.44,3 T.58,7',b:'T.2,15 T.31,15 T.44,13 T.58,10',
 ten:['T.62,9 T.78,9 T.93,11 m365,552 m360,615 m358,647 m352,660'],w0:5,w1:1.8,
 z:'horní třetina lýtkové kosti',u:'první článek 5. prstu; spojuje se se šlachou dlouhého natahovače',f:'Natahuje a odtahuje 5. prst, pomáhá ohnout hlezno.'},
{id:'fbr',swell:1,lat:'m. fibularis brevis',l:3,act:{hock:18},
 a:'T.6,1 T.68,-3 T.76,-1 T.85,4',b:'T.6,7 T.68,10 T.77,10 T.85,7',
 ten:['T.87,6 T.96,10 m368,536 m364,552 m366,575'],w0:5,w1:1.8,
 z:'spodní třetina lýtkové kosti (zčásti i holenní)',u:'báze 5. nártní kosti',f:'Ohýbá hlezno.'},
{id:'vint',lat:'m. vastus intermedius',l:3,act:{stifle:30},bk:.7,
 a:'F.08,-18 F.24,-27 F.45,-29 F.65,-25 F.8,-19 k220,348',b:'F.1,-5 F.26,-7 F.46,-7 F.66,-7 F.82,-6 k230,350',oc:'F.04,-10',
 ten:['k220,354 k218,356'],w0:9,w1:8,
 z:'přední plocha horní části stehenní kosti',u:'na čéšku a čéškovým vazem na hrbol holenní kosti',f:'Natahuje koleno.'},
// střední vrstva
{id:'add',flow:0,med:2,lat:'mm. adductores',l:2,act:{hip:-14},bk:.4,
 a:'p312,237 f294,246',b:'p373,234 f366,268 f340,300 f308,328 f284,344 f270,340',oc:'p356,242 p327,247',ic:'f286,270 f277,306',
 z:'stydká a sedací kost a spona pánevní',u:'drsnina (facies aspera) a vnější hrana stehenní kosti',f:'Přitahuje končetinu a natahuje kyčel.'},
{id:'sm',flow:0,med:2,lat:'m. semimembranosus',l:2,act:{hip:-28,stifle:-12},bk:.5,
 a:'p380,219 f364,234 f327,267 f293,303 f269,333 f262,348',b:'p393,225 f392,253 f362,295 f329,329 f299,351 f277,358',oc:'p387,213',
 ten:['f266,356 f260,361'],w0:8,w1:3,
 also:{flow:0,a:'p393,224 f391,255 f365,297 f335,337 t313,367~.6 t297,379~.6',b:'p409,221 f431,252 f418,296 f392,338 t357,368~.6 t320,391~.6',oc:'p403,214',ten:['t303,386~.6 t297,389~.6'],w0:8,w1:3},
 z:'spodní strana sedacího hrbolu',u:'přední bříško na vnitřní kondyl stehenní kosti, zadní na vnitřní kondyl holenní',f:'Natahuje kyčel a ohýbá koleno.'},
{id:'rf',med:2,sp:1,lat:'m. rectus femoris',l:2,act:{hip:22,stifle:32},
 a:'p269,180 f228,204 f207,238 f198,277 f201,311 f212,333',b:'p276,192 f260,222 f246,260 f234,296 f226,320 f220,334',
 ten:['f216,340 k218,351'],w0:11,w1:7,
 z:'tělo kosti kyčelní před kloubní jamkou',u:'na čéšku a čéškovým vazem na hrbol holenní kosti',f:'Natahuje koleno a ohýbá kyčel.'},
{id:'vas',sp:1,lat:'m. vastus lateralis',l:2,act:{stifle:40},bk:.8,
 a:'f309,170 f286,185 f256,214 f232,252 f218,292 f213,320 k217,345',b:'f327,187 f320,214 f306,254 f283,298 f258,332 k230,350',oc:'f322,171',ic:'',
 ten:['k220,354 k218,356'],w0:12,w1:10,
 z:'horní část stehenní kosti zvenku',u:'na čéšku a čéškovým vazem na hrbol holenní kosti',f:'Natahuje koleno. Celý čtyřhlavý sval je jeho nejsilnější natahovač.'},
{id:'acc',lin:1,lat:'m. abductor cruris caudalis',l:2,act:{stifle:-12},
 a:'p395,201 f404,244 f388,300 f368,345 t357,384~.4 t357,418 t353,450 t346,470',b:'p403,203 f415,247 f399,303 f379,347 t367,387~.4 t368,420 t364,453 t351,473',
 z:'spodní část sakrotuberálního vazu',u:'do povázky bérce na vnější straně (běží nejdřív pod m. biceps femoris, pak přes něj)',f:'Odtahuje končetinu a ohýbá koleno.'},
{id:'sdf',med:2,sp:1,lat:'m. flexor digitorum superficialis',l:2,act:{stifle:-18,hock:-28},
 a:'f271,348 T.1,18~.4 T.25,16~.85 T.42,21 T.56,28 T.66,32',b:'f282,345 T.09,35~.35 T.23,42~.8 T.4,43 T.55,40 T.66,36',oc:'f275,340',
 ten:['T.76,37 T.88,41 m398,496 m386,544 m373,600 m374,615 m368,646 m360,667 m345,676 m328,679','m373,600 m374,615 m367,644 m355,664 m339,671 m321,672','m373,600 m375,618 m373,650 m367,667 m357,674 m346,675'],w0:9,w1:3.4,
 z:'jamka nad kondyly stehenní kosti, zčásti srostlý s vnější hlavou m. gastrocnemius',u:'šlacha obtočí Achillovu, na patním hrbolu udělá čepičku (galea calcanea) a jde na prostřední články 2.–5. prstu',f:'Ohýbá koleno a prsty, natahuje hlezno.'},
{id:'edl',sp:1,lat:'m. extensor digitorum longus',l:2,act:{hock:30},
 a:'T.11,-7 T.2,-19 T.34,-23 T.5,-19 T.64,-13 T.74,-10',b:'T.12,0 T.22,1 T.36,0 T.5,-2 T.64,-4 T.74,-7',
 to:'f243,357 f246,372 t257,386',ten:['T.8,-9 T.92,-12 m348,546 m344,600 m344,613 m340,642 m331,656 m317,664 m306,675 m297,684','m344,600 m350,616 m347,647 m338,662 m324,670 m314,682 m305,692','m344,600 m356,615 m356,647 m350,662 m338,670 m331,679 m322,689'],w0:8,w1:2.2,
 z:'jamka (fossa extensoria) na vnějším kondylu stehenní kosti',u:'poslední články 2.–5. prstu',f:'Natahuje prsty a ohýbá hlezno.'},
// jen zevnitř (při pohledu zvenku se nekreslí)
{id:'tibc',med:2,lat:'m. tibialis caudalis',l:4,act:{hock:-8},swell:1,
 a:'T.14,15 T.26,19 T.4,17 T.55,12',b:'T.16,25 T.28,31 T.41,28 T.56,20',
 ten:['T.72,13 T.9,12 m362,528 m362,547'],w0:5,w1:1.6,
 z:'hlavička lýtkové kosti zezadu',u:'do povázky na vnitřní straně hlezna',f:'Natahuje hlezno.'},
{id:'vmed',med:2,lat:'m. vastus medialis',l:4,act:{stifle:30},bk:.8,
 a:'f296,190 f272,206 f247,234 f228,268 f218,300 f214,324 k219,346',b:'f309,201 f303,230 f287,265 f266,300 f246,330 k231,347',oc:'f305,190',
 ten:['k220,354 k218,356'],w0:10,w1:9,
 z:'horní část stehenní kosti zevnitř',u:'na čéšku a čéškovým vazem na hrbol holenní kosti',f:'Natahuje koleno.'},
{id:'pect',med:2,lat:'m. pectineus',l:4,act:{},swell:1,
 a:'p274,212 f263,231 f259,250 f258,269 f259,288',b:'p292,222 f291,244 f287,264 f281,283 f273,300',oc:'p281,207',
 ten:['F.69,2 F.77,6'],w0:8,w1:2.6,
 z:'hřeben stydké kosti (pecten ossis pubis)',u:'vnitřní hrana drsné plochy stehenní kosti',f:'Přitahuje stehno.',note:'Přitahuje nohu k tělu. Z boku to vidět není.'},
// povrchová vrstva (grac a sarc jsou jen zevnitř, pořadí určuje jejich překryv při pohledu zevnitř)
{id:'gas',med:1,sp:1,lat:'m. gastrocnemius',l:1,act:{stifle:-28,hock:-34},
 a:'f267,346 T.1,15~.35 T.22,12~.75 T.36,15 T.5,21 T.62,28 T.71,34',b:'f284,339 T.06,47~.3 T.17,62~.7 T.32,66~.95 T.47,60 T.6,49 T.73,40',oc:'f273,336',
 ten:['T.82,38 T.9,39 m393,497'],w0:17,w1:8,
 z:'dvě hlavy z hrbolků nad kondyly stehenní kosti (uvnitř jsou sezamské kůstky)',u:'patní hrbol (součást Achillovy šlachy)',f:'Natahuje hlezno a ohýbá koleno.'},
{id:'fib',sp:1,lat:'m. fibularis longus',l:1,act:{hock:24},
 a:'T.03,3 T.11,-5 T.22,-8 T.34,-3 T.47,3',b:'T.02,17 T.12,20 T.23,16 T.36,10 T.48,7',oc:'T-.01,9',
 ten:['T.6,0 T.8,-2 T.95,-2 m360,531 m362,552 m369,567 m352,578'],w0:9,w1:2.4,
 z:'vnější kondyl holenní kosti, hlavička lýtkové kosti a vnější postranní vaz',u:'4. a 5. zánártní kost a báze nártních kostí zespodu',f:'Ohýbá hlezno.'},
{id:'tc',med:1,sp:1,lat:'m. tibialis cranialis',l:1,act:{hock:36},
 a:'T.04,-17 T.11,-30 T.23,-34 T.37,-30 T.52,-22 T.65,-17 T.73,-15',b:'T.08,-3 T.2,-6 T.35,-8 T.5,-10 T.63,-10 T.73,-11',oc:'T.02,-9',
 ten:['T.82,-16 T.93,-19 t349,529 m345,551 m356,581'],w0:10,w1:3,
 z:'vnější kondyl a hřeben holenní kosti',u:'vnitřní strana: 1. zánártní kost a 1.–2. nártní kost',f:'Hlavní ohýbač hlezna.'},
{id:'st',flow:0,med:1,lat:'m. semitendinosus',l:1,act:{hip:-18,stifle:-45,hock:-12},
 a:'p400,209 f408,250 f391,294 t368,329~.12 t345,354~.3 t330,378~.55 t318,394~.8',b:'p415,208 p420,230 f433,264 f416,305 t394,342~.12 t371,368~.3 t351,390~.55 t332,406~.8',oc:'p410,199',
 ten:['t340,408~.8 t362,446 t377,476 m393,503'],w0:12,w1:2.4,
 ax:'t308,408~.8 t290,412 t270,402',
 z:'sedací hrbol',u:'hřeben holenní kosti zevnitř a přídatnou šlachou patní hrbol',f:'Natahuje kyčel, ohýbá koleno a natahuje hlezno.'},
{id:'grac',med:1,lat:'m. gracilis',l:4,act:{hip:-14,stifle:-20,hock:-8},bk:.45,
 a:'p317,240 f310,264 f296,294 f276,324 t258,352~.6 t240,376 t243,394',b:'p389,229 f403,262 f388,300 f362,335 t334,372~.6 t305,396 t280,410',oc:'p355,246',ic:'t258,408',
 ax:'t250,390',ten:['t312,398~.8 t350,440 t376,478 m392,503'],w0:4,w1:2.2,
 z:'spona pánevní',u:'hřeben holenní kosti zevnitř, povázka bérce a přídatnou šlachou patní hrbol',f:'Přitahuje končetinu, natahuje kyčel, ohýbá koleno a natahuje hlezno.'},
{id:'tfl',lat:'m. tensor fasciae latae',l:1,act:{hip:25,stifle:10},bk:.5,
 a:'p188,119 p189,146 p196,177 p205,211 f200,245 f209,279 f218,318',b:'p198,121 p222,146 p250,163 p276,175 f298,187',ic:'f224,290 f235,270 f245,247 f261,227 f280,212',
 apo:'f214,318 f229,286 f243,250 f262,224 f282,208 f298,188 p319,197 f326,222 f314,262 f310,300 f314,338 f292,352 f264,352 k236,362 k216,364 k208,346 f206,322 f194,280 f188,236 f196,214',af:['f224,292 f222,322 k217,350','f237,264 f232,306 k227,352','f256,238 f250,294 k237,354','f278,218 f274,276 f260,340','f208,250 f207,292 f210,326'],ax:'f228,300 k221,348',
 z:'hrbol kyčelní kosti (tuber coxae)',u:'do stehenní a bércové povázky',f:'Napíná stehenní povázku, ohýbá kyčel a natahuje koleno.'},
{id:'bf',sp:1,lat:'m. biceps femoris',l:1,act:{hip:-22,stifle:-15,hock:-10},bk:.45,
 a:'p369,178 p350,186 p332,199 p313,219 f297,247 f287,284 f289,322 f300,358 t317,390~.7 t333,421 t343,450',b:'p384,177 p397,192 p405,212 f421,238 f416,271 f402,306 f382,340 f363,366 t353,392~.7 t351,421 t348,450',oc:'p377,173',ic:'t346,458',
 apo:'f298,300 f308,340 t324,390 t340,426 t322,434 t292,414 t262,401 t240,390 k227,375 k219,356 f228,334 f256,318',
 af:['f296,318 f262,340 k232,362','f296,340 f268,366 t246,389','f302,362 t284,388 t272,403','t316,390 t305,406 t300,418','t326,412 t318,422 t312,426'],
 sep:'p387,192 f397,245 f382,296 f356,348 t341,396 t345,440',ten:['t356,470 t372,489 m393,503'],w0:4,w1:2.2,
 z:'přední část na sakrotuberálním vazu, zadní na sedacím hrbolu',u:'povázkami na čéšku, čéškový vaz a hřeben holenní kosti, přídatnou šlachou na patní hrbol',f:'Natahuje kyčel a hlezno. Přední část natahuje koleno, zadní ho ohýbá.'},
{id:'glm',lat:'m. gluteus medius',l:1,act:{hip:-28},bk:.6,
 a:'p205,87 p227,85 p252,95 p276,112 p299,132 f316,149 f325,162',b:'p187,123 p202,141 p225,156 p251,171 p275,182 f298,183 f316,174',oc:'p181,113 p186,97',
 w0:11,w1:7,
 ax:'f321,169 f321,175',
 z:'hřeben a hýžďová plocha kosti kyčelní',u:'velký chocholík',f:'Nejsilnější natahovač kyčle.'},
{id:'gls',lat:'m. gluteus superficialis',l:1,act:{hip:-20},bk:.6,
 a:'x296,121 p304,143 p302,164 f300,184 f303,204',b:'x323,134 p339,152 f344,172 f332,190 f317,207',oc:'x320,125 x306,119',
 w0:8,w1:5,
 ax:'f307,215 f306,219',
 z:'křížová kost a první ocasní obratle, zčásti sakrotuberální vaz',u:'hýžďová drsnatina (tuberositas glutea) pod velkým chocholíkem',f:'Natahuje kyčel.'},
{id:'sarc',med:1,lin:1,lat:'m. sartorius (pars caudalis)',l:4,act:{hip:22,stifle:-14},bk:.8,
 a:'p197,111 p189,134 p195,170 f189,214 f202,258 f216,300 f229,336 t236,364~.6 t240,386',b:'p212,111 p207,135 p213,171 f208,214 f221,256 f235,298 f248,332 t256,358~.6 t259,380',oc:'p205,105',
 z:'hřeben a přední spodní trn kosti kyčelní, bederní povázka',u:'pod kolenem do povázky, zevnitř k hřebeni holenní kosti',f:'Ohýbá kyčel a koleno.'},
{id:'sar',med:1,lin:1,lat:'m. sartorius (pars cranialis)',l:1,act:{hip:26,stifle:10},bk:.8,
 a:'p184,109 p149,137 p170,169 f165,212 f176,257 f189,301 f203,338 k212,355',b:'p195,108 p185,130 p189,166 f180,212 f192,256 f204,297 f214,331 k220,349',oc:'p190,102',
 z:'hřeben a přední spodní trn kosti kyčelní, bederní povázka',u:'do povázky nad kolenem',f:'Ohýbá kyčel a natahuje koleno.'},
]

export const SOURCE: MuscleSource[] = [...TRUP, ...HLAVA, ...HK, ...PK].map((m) => (ATTACHMENTS[m.id] ? { ...m, att: ATTACHMENTS[m.id] } : m))
