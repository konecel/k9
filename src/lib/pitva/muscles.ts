// Svaly pro stránku Pitva: geometrie kresby a popisky. Tady je pánevní končetina, ostatní oblasti jsou
// v hk.ts (hrudní končetina), trup.ts a hlava.ts (hlava a krk).
// Povrchové svaly z boku jsou vystřižené z prostorového modelu (miObrazky.ts), jejich geometrie tady se použije
// jen pro pohled zevnitř. Ostatní kresby jsou vlastní a zjednodušené (polohy podle studijních nákresů).
// Popisy vycházejí ze studijních přehledů svalů psa, v Millerovi ještě nejsou ověřené.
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
import { KR } from './kresbaObrazky'
import { MI, type ModelShape } from './miObrazky'

export type { Joint }
/** oblast těla: hlava a krk, trup, hrudní a pánevní končetina */
export type Region = 'hl' | 'tr' | 'hk' | 'pk'

/** tvar jednoho bříška; ostatní vlastnosti přebírá od svalu */
export interface Belly { a: string; b: string; oc?: string; ic?: string; to?: string; ten?: string[]; w0?: number; w1?: number; tf?: number; flow?: number; apo?: string; af?: string[]; pale?: string[]; ax?: string; sep?: string; sp?: number; hatch?: number; model?: ModelShape }

export interface MuscleSource {
  id: string
  /** kam sval patří; první je jeho hlavní oblast (bez uvedení pánevní končetina) */
  reg?: Region[]
  /** latinský název */
  lat: string
  /** části svalu: latinský název, začátek a úpon každé z nich */
  parts?: { lat: string; z: string; u: string }[]
  /** poznámka pod popisem, třeba když se zdroje liší */
  remark?: string
  /** svaly ze stejné vrstvy, které ho zakrývají: při výběru ze seznamu se odeberou taky */
  cover?: string[]
  /** povázky, do kterých sval přechází: při výběru svítí s ním a při stahu nezešednou */
  fascia?: string[]
  /** o kolik se při plném stahu posune jeho přechod do první z nich (v bodech kresby) */
  pull?: number
  /** pořadí mezi vrstvami kostry, dokud není vybraný: hluboký sval neleží přes záda a břišní stěnu */
  depth?: number
  /** inervace, pokud je doplněná */
  n?: string
  /** pohled zvenku: 1 povrchová, 2 střední, 3 hluboká vrstva; 4 = sval je vidět jen zevnitř */
  l: 1 | 2 | 3 | 4
  /** je vidět při pohledu zevnitř: 1 na povrchu, 2 pod povrchovými */
  med?: 1 | 2
  /** jiný tvar pro pohled zevnitř, když z každé strany vypadá sval jinak */
  inner?: Belly & { also?: Belly | Belly[] }
  /** bříško vystřižené z prostorového modelu: kreslí se jako obrázek (viz miObrazky.ts) */
  model?: ModelShape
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
  /** samostatná blána (povázka): kreslí se průsvitně, nestahuje se */
  sheet?: 1
  /** směr vláken blány ve stupních; bez uvedení od začátku k úponu */
  fa?: number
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
  /** při pohybu se bříško natahuje rovnoměrně, místo aby konec lnul ke své kosti: 1 = úplně (prostý pruh), mezi 0 a 1 zčásti */
  lin?: number
  /** kreslí se pod kostmi své končetiny (u trupu a hlavy pod kostrou) */
  under?: boolean
  /** plochý sval: směr vláken ve stupních */
  hatch?: number
  /** leží podél páteře: každý bod jde se svým úsekem, netáhne se od začátku k úponu */
  seg?: 1
  /** tenký podkožní sval: kreslí se průsvitně a jen když je vybraný */
  ghost?: 1
  /** kožní sval: v pohledu na celého psa se neukazuje, jen v jeho oblasti */
  skin?: 1
  /** kožní sval přes celý krk: leží navrchu, ale když je vybraný jiný sval, prosvítá a ťuknutí jím projde */
  veil?: 1
  /** sval má vlastní namalovaný obrázek: kreslí se vždy celý, kresba z čar zůstává jen pro pohled zevnitř */
  painted?: 1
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
{id:'ilio',depth:4,med:2,under:true,lat:'m. iliopsoas',l:3,act:{hip:35},bk:.8,
 a:'=p204,106 =p230,125 =p257,147 =p283,171 =p307,198 =f328,231',b:'=p192,122 =p213,143 =p237,165 =p262,189 =p288,214 =f320,241',ic:'=f330,241',oc:'=p194,108',
 w0:10,w1:6,
 ax:'=f325,242 =f331,239',
 z:'bederní obratle a kost kyčelní',u:'malý chocholík stehenní kosti',f:'Hlavní ohýbač kyčle (m. psoas major a m. iliacus): vede nohu dopředu a otáčí stehno ven. Ohýbá bedra a podsazuje pánev.'},
{id:'glp',flow:0,lat:'m. gluteus profundus',l:3,act:{hip:-15},bk:.5,
 a:'=p300,140 =p318,157 =p336,175 =p347,188 =f353,196',b:'=p369,171 =p369,180 =p366,187 =f363,193 =f360,199',oc:'=p353,159 =p336,143 =p318,131',
 w0:8,w1:6,
 ax:'=f358,201 =f356,205',
 z:'hýžďová plocha a tělo kosti kyčelní',u:'velký chocholík',f:'Hlavně odtahuje končetinu; kyčel natahuje slaběji.'},
{id:'pir',flow:0,lat:'m. piriformis',l:3,act:{hip:-16},
 a:'=p322,121 =p335,147 =f346,170 =f353,190',b:'=p340,124 =p353,150 =f361,172 =f360,193',oc:'=p331,113',
 w0:8,w1:4,
 ax:'=f357,195 =f357,199',
 z:'poslední křížový a první ocasní obratel',u:'velký chocholík',f:'Natahuje kyčel.'},
{id:'obe',lat:'m. obturatorius externus',l:3,act:{},bk:.6,
 a:'=p386,223 =p373,213 =p361,209 =f350,208',b:'=p380,238 =p367,232 =p356,224 =f349,217',oc:'=p390,232',
 w0:6,w1:3,ax:'=f352,214 =f355,210',
 z:'zevní plocha pánve kolem ucpaného otvoru (foramen obturatum)',u:'trochanterická jáma stehenní kosti',f:'Otáčí končetinu ven a přitahuje ji.',note:'Otáčí nohu ven. Z boku to vidět není.'},
{id:'gem',lat:'mm. gemelli',l:3,act:{},bk:.6,
 a:'=p395,192 =p380,190 =p366,192 =f354,197',b:'=p392,208 =p378,210 =p365,208 =f352,205',oc:'=p399,200',ic:'=f350,200',
 w0:6,w1:3,ax:'=f352,199 =f350,204',
 z:'tělo sedací kosti pod malým sedacím zářezem',u:'trochanterická jáma stehenní kosti',f:'Otáčejí končetinu ven.',note:'Otáčejí nohu ven. Z boku to vidět není.'},
{id:'obi',med:2,lat:'m. obturatorius internus',l:3,act:{},bk:.6,
 inner:{a:'=p340,238 =p358,222 =p374,208 =p386,194',b:'=p392,244 =p397,227 =p398,208 =p394,194',oc:'=p382,251 =p364,253 =p348,248',ten:['=p391,190 =p389,186'],w0:7,w1:3.6},
 a:'=p399,216 =p398,205 =p393,196 =p384,190',b:'=p387,222 =p386,210 =p382,202 =p377,196',oc:'=p397,224',
 ten:['=p371,192 =p361,195 =f354,200'],w0:6,w1:3.6,
 z:'vnitřní plocha pánve kolem ucpaného otvoru',u:'trochanterická jáma; šlacha přejde přes malý sedací zářez a po mm. gemelli',f:'Otáčí končetinu ven a pomáhá natahovat kyčel.',note:'Otáčí nohu ven. Z boku to vidět není.'},
{id:'qf',swell:1,lat:'m. quadratus femoris',l:3,act:{hip:-14},bk:.7,
 a:'=p394,214 =p378,214 =p362,218 =f349,222',b:'=p390,232 =p375,235 =p360,234 =f346,235',oc:'=p398,224',ic:'=f343,228',
 z:'spodní plocha sedací kosti, dovnitř od sedacího hrbolu',u:'trochanterická jáma stehenní kosti',f:'Natahuje kyčel, otáčí končetinu ven a vede ji dozadu.'},
{id:'pop',med:2,swell:1,lat:'m. popliteus',l:3,act:{stifle:-12},bk:.6,
 a:'f261,363 T.08,17 T.18,18 T.29,13',b:'f255,371 T.08,5 T.18,3 T.29,4',ic:'T.31,8',
 to:'f258,355 f260,369',
 z:'jamka na vnějším kondylu stehenní kosti',u:'zezadu na horní části holenní kosti (šlacha jde pod vnějším postranním vazem)',f:'Ohýbá koleno, otáčí bérec dovnitř a snímá polohu kolena (propriocepce).'},
{id:'dff',med:2,sp:1,lat:'m. flexor digitorum profundus',l:3,act:{hock:-25},
 a:'T.09,11 T.22,6 T.42,3 T.62,4 T.8,8',b:'T.09,19 T.2,30 T.37,31 T.55,24 T.7,15 T.8,11',tf:40,oc:'T.05,15',
 ten:['=t455,564 =m464,586 =m467,610 =m468,640 =m468,672 =m465,699 =m458,714 =m448,728 =m438,739 =m427,750','=m468,672 =m461,699 =m449,713 =m434,730 =m417,744','=m468,672 =m468,699 =m463,716 =m455,732 =m445,744'],w0:7,w1:2.2,
 z:'dvě hlavy (m. flexor digitorum lateralis a medialis) z lýtkové a holenní kosti, pod hleznem se spojí',u:'zespodu na poslední články 2.–5. prstu',f:'Natahuje hlezno a ohýbá prsty.'},
{id:'ed1',lat:'m. extensor digiti I longus',l:3,act:{hock:6},swell:1,
 a:'T.36,-2 T.47,-7 T.58,-8 T.68,-7',b:'T.38,5 T.47,4 T.58,2 T.68,-2',
 ten:['=t428,553 =t440,580 =m444,608 =m446,640 =m445,668 =m443,692 =m439,705'],w0:4,w1:1.4,
 z:'střední třetina lýtkové kosti',u:'povázka nad kloubem 2. prstu',f:'Natahuje 2. prst (a 1., pokud ho pes má) a pomáhá ohnout hlezno.'},
{id:'edlat',swell:1,lat:'m. extensor digitorum lateralis',l:3,act:{hock:8},
 a:'T.2,9 T.31,3 T.44,3 T.58,7',b:'T.2,15 T.31,15 T.44,13 T.58,10',
 ten:['=t428,524 =t442,548 =t455,572 =m461,600 =m464,630 =m466,665 =m466,692 =m463,707'],w0:5,w1:1.8,
 z:'horní třetina lýtkové kosti',u:'první článek 5. prstu; spojuje se se šlachou dlouhého natahovače',f:'Natahuje a odtahuje 5. prst, pomáhá ohnout hlezno.'},
{id:'fbr',swell:1,lat:'m. fibularis brevis',l:3,act:{hock:18},
 a:'T.6,1 T.68,-3 T.76,-1 T.85,4',b:'T.6,7 T.68,10 T.77,10 T.85,7',
 ten:['=t455,571 =m462,592 =m465,610 =m468,629'],w0:4,w1:1.8,
 z:'spodní třetina lýtkové kosti (zčásti i holenní)',u:'báze 5. nártní kosti',f:'Ohýbá hlezno.'},
{id:'vint',lat:'m. vastus intermedius',l:3,act:{stifle:30},bk:.7,
 a:'=f330,218 =f319,252 =f314,292 =f314,332 =f314,366 =k306,390',b:'=f340,224 =f334,256 =f332,295 =f330,334 =f325,365 =k315,390',oc:'=f336,214',
 ten:['=k305,396 =k304,399'],w0:9,w1:8,
 z:'přední plocha horní části stehenní kosti',u:'na čéšku a čéškovým vazem na hrbol holenní kosti',f:'Natahuje koleno.'},
// střední vrstva
{id:'add',flow:0,hatch:-42,med:2,lat:'mm. adductores',l:2,act:{hip:-14},bk:.4,
 a:'=p352,241 =f350,272 =f346,308 =f341,342 =f337,368',b:'=p398,228 =f391,262 =f378,302 =f364,340 =f351,366',oc:'=p374,231',ic:'=f341,375',
 z:'stydká a sedací kost a spona pánevní',u:'drsnina (facies aspera) a vnější hrana stehenní kosti',f:'Přitahuje končetinu, natahuje kyčel a vede nohu dozadu.'},
{id:'sm',flow:0,med:2,lat:'m. semimembranosus',l:2,act:{hip:-28,stifle:-12},bk:.5,
 a:'=p398,222 =f392,252 =f380,294 =f366,335 =f356,368 =f350,388',b:'=p410,224 =f408,258 =f398,300 =f384,342 =f372,374 =f360,391',lin:0.6,oc:'=p399,214',
 ten:['=f350,390 =f346,396'],w0:8,w1:3,
 also:{flow:0,a:'=p409,224 =f406,258 =f396,302 =f382,346 =t373,389~0.2 =t370,421~0.45',b:'=p422,219 =f433,256 =f432,304 =f419,354 =t404,399~0.2 =t390,432~0.65',oc:'=p413,211',ten:['=t380,432~0.6 =t373,437~0.6'],w0:8,w1:3},
 z:'spodní strana sedacího hrbolu',u:'přední bříško na vnitřní kondyl stehenní kosti, zadní na vnitřní kondyl holenní',f:'Natahuje kyčel, vede nohu dozadu a přitahuje ji. Zadní část pomáhá ohýbat koleno.'},
{id:'rf',med:2,sp:1,lat:'m. rectus femoris',l:2,act:{hip:22,stifle:32},
 a:'=p317,197 =f293,233 =f273,275 =f270,318 =f279,355 =f296,379',b:'=p323,206 =f321,250 =f318,295 =f313,334 =f308,362 =f304,377',
 ten:['=f301,383 =k303,394'],w0:11,w1:7,
 z:'tělo kosti kyčelní před kloubní jamkou',u:'na čéšku a čéškovým vazem na hrbol holenní kosti',f:'Natahuje a zpevňuje koleno, ohýbá kyčel a posouvá trup dopředu.'},
{id:'vas',lat:'m. vastus lateralis',l:2,act:{stifle:40},bk:.8,
 a:'=f350,198 =f322,216 =f298,251 =f280,293 =f277,330 =f286,355',b:'=f369,209 =f367,235 =f359,276 =f348,322 =f336,352 =f322,372',oc:'=f362,196',ic:'=f300,363 =f311,373',
 ten:[],w0:12,w1:10,
 apo:'=f282,342 =k284,364~0.55 =k294,390 =k299,405 =k312,405 =k320,391 =k327,372~0.55 =f337,348',
 z:'horní část stehenní kosti zvenku',u:'na čéšku a čéškovým vazem na hrbol holenní kosti',f:'Natahuje koleno. Celý čtyřhlavý sval je jeho nejsilnější natahovač a drží psa proti gravitaci.'},
{id:'acc',lin:1,lat:'m. abductor cruris caudalis',l:2,act:{stifle:-12},
 a:'=p404,197 =f428,232 =f438,279 =f440,332 =t438,382~0.4 =t440,430 =t439,470 =t428,514',b:'=p411,194 =f437,229 =f448,278 =f449,332 =t447,384~0.4 =t447,432 =t445,472 =t434,520',ic:'=t431,526',
 z:'spodní část sakrotuberálního vazu',u:'do povázky bérce na vnější straně (běží nejdřív pod m. biceps femoris, pak přes něj)',f:'Odtahuje končetinu a ohýbá koleno. Pomáhá m. biceps femoris a je důležitý pro vnímání polohy (propriocepci).'},
{id:'sdf',med:2,sp:1,lat:'m. flexor digitorum superficialis',l:2,act:{stifle:-18,hock:-28},
 a:'=f352,379 =t361,409~0.4 =t377,437~0.85 =t399,464 =t421,486 =t441,505',b:'=f363,370 =t377,390~0.35 =t397,416~0.8 =t416,447 =t432,476 =t443,504',tf:40,oc:'=f354,369',
 ten:['=t458,524 =t472,546 =m484,562 =m488,576 =m484,596 =m479,622 =m477,652 =m476,680 =m472,703 =m461,722','=m476,680 =m470,706 =m457,721 =m444,729','=m476,680 =m466,702 =m450,716 =m436,723'],w0:7,w1:2.4,
 z:'jamka nad kondyly stehenní kosti, zčásti srostlý s vnější hlavou m. gastrocnemius',u:'šlacha obtočí Achillovu, na patním hrbolu udělá čepičku (galea calcanea) a jde na prostřední články 2.–5. prstu',f:'Ohýbá koleno a prsty, natahuje hlezno.'},
{id:'edl',sp:1,lat:'m. extensor digitorum longus',l:2,act:{hock:30},
 a:'T.11,-7 T.2,-19 T.34,-23 T.5,-19 T.64,-13 T.74,-10',b:'T.12,0 T.22,1 T.36,0 T.5,-2 T.64,-4 T.74,-7',tf:40,
 to:'f243,357 f246,372 t257,386',ten:['=t430,562 =t440,582 =m444,605 =m446,635 =m447,668 =m444,696 =m436,709 =m425,721 =m414,737','=m447,668 =m447,695 =m441,713 =m432,729 =m423,743','=m447,668 =m452,692 =m452,710 =m447,724 =m440,738'],w0:6,w1:2.2,
 z:'jamka (fossa extensoria) na vnějším kondylu stehenní kosti',u:'poslední články 2.–5. prstu',f:'Natahuje 2.–5. prst a ohýbá hlezno.'},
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
 a:'=p318,222 =f320,252 =f323,282 =f330,308 =f340,327',b:'=p330,231 =f340,254 =f345,282 =f346,308 =f344,334',oc:'=p325,221',
 ten:['F.69,2 F.77,6'],w0:8,w1:2.6,
 z:'hřeben stydké kosti (pecten ossis pubis)',u:'vnitřní hrana drsné plochy stehenní kosti',f:'Přitahuje stehno, otáčí ho ven a ohýbá kyčel. Při dysplazii kyčlí se někdy chirurgicky protíná.',note:'Přitahuje nohu k tělu. Z boku to vidět není.'},
// povrchová vrstva (grac a sarc jsou jen zevnitř, pořadí určuje jejich překryv při pohledu zevnitř)
{id:'gas',med:1,sp:1,lat:'m. gastrocnemius',l:1,act:{stifle:-28,hock:-34},
 a:'=f347,378 =t355,407~0.35 =t369,433~0.75 =t389,459 =t411,482 =t432,501 =t449,514',b:'=f361,364 =t380,380~0.3 =t401,397~0.7 =t421,423~0.95 =t437,454 =t446,484 =t455,514',ic:'=t455,521',oc:'=f349,367',
 ten:['=t466,532 =t476,548 =m484,566'],w0:8,w1:6,
 z:'dvě hlavy z hrbolků nad kondyly stehenní kosti (uvnitř jsou sezamské kůstky)',u:'patní hrbol (součást Achillovy šlachy)',f:'Natahuje hlezno a ohýbá koleno. Ve stoji drží psa proti gravitaci, pruží a dává odraz.'},
{id:'fib',sp:1,lat:'m. fibularis longus',l:1,act:{hock:24},
 a:'T.03,3 T.11,-5 T.22,-8 T.34,-3 T.47,3',b:'T.02,17 T.12,20 T.23,16 T.36,10 T.48,7',tf:40,oc:'T-.01,9',
 ten:['=t410,508 =t430,544 =t447,574 =m455,592 =m461,603 =m468,610'],w0:6,w1:2.4,
 z:'vnější kondyl holenní kosti, hlavička lýtkové kosti a vnější postranní vaz',u:'4. a 5. zánártní kost a báze nártních kostí zespodu',f:'Ohýbá hlezno a ve švihu stáčí tlapu (pronace).'},
{id:'tc',med:1,sp:1,lat:'m. tibialis cranialis',l:1,act:{hock:36},
 a:'T.04,-17 T.11,-30 T.23,-34 T.37,-30 T.52,-22 T.65,-17 T.73,-15',b:'T.08,-3 T.2,-6 T.35,-8 T.5,-10 T.63,-10 T.73,-11',tf:40,oc:'T.02,-9',
 ten:['=t426,562 =t436,584 =m442,600 =m449,612 =m456,622'],w0:6,w1:3,
 z:'vnější kondyl a hřeben holenní kosti',u:'vnitřní strana: 1. zánártní kost a 1.–2. nártní kost',f:'Hlavní ohýbač hlezna; také vytáčí tlapu ven.'},
{id:'st',flow:0,med:1,lat:'m. semitendinosus',l:1,act:{hip:-18,stifle:-45,hock:-12},
 a:'=p404,205 =f421,241 =f427,284 =t427,332~0.12 =t417,383~0.5 =t404,428~0.55 =t393,458~0.6',b:'=p420,204 =f445,234 =f455,282 =t453,333~0.12 =t442,388~0.5 =t427,434~0.55 =t408,469~0.65',lin:0.6,oc:'=p417,196',
 ten:['=t422,489~0.8 =t448,515 =t466,541 =m481,566'],w0:12,w1:2.4,
 ax:'=t395,457~0.8 =t377,457 =t357,444',
 z:'sedací hrbol',u:'hřeben holenní kosti zevnitř a přídatnou šlachou patní hrbol',f:'Natahuje kyčel, ohýbá koleno a natahuje hlezno.'},
{id:'grac',med:1,lat:'m. gracilis',l:4,act:{hip:-14,stifle:-20,hock:-8},bk:.45,
 a:'=p344,242 =f334,283 =f325,329 =f320,378 =t322,419~0.6 =t329,446 =t336,460',b:'=p395,232 =f421,268 =f428,312 =f419,357 =t399,404~0.6 =t377,439 =t356,460',oc:'=p370,229',ic:'=t342,462',
 ax:'=t340,462',ten:['=t390,478~0.8 =t425,503 =t455,535 =m481,566'],w0:4,w1:2.2,
 z:'spona pánevní',u:'hřeben holenní kosti zevnitř, povázka bérce a přídatnou šlachou patní hrbol',f:'Přitahuje končetinu, natahuje kyčel, ohýbá koleno a natahuje hlezno.',remark:'Jiný studijní seznam uvádí, že pomáhá koleno natahovat (hlavně když noha stojí), ne ohýbat. Ověř si to.'},
{id:'tfl',lat:'m. tensor fasciae latae',l:1,fascia:['fl'],pull:13,act:{hip:25,stifle:10},bk:.5,
 a:'=p236,139 =p240,173 =p253,212 =f267,254 =f281,296 =f292,332 =f300,353',b:'=p247,136 =p270,160 =p299,180 =p327,199 =f351,214',ic:'=f296,326 =f300,283 =f309,246 =f330,229',
 z:'hrbol kyčelní kosti (tuber coxae)',u:'vějířovitě do stehenní povázky (fascia lata) a dál do bércové',f:'Napíná stehenní povázku, ohýbá kyčel, natahuje koleno a ve švihu vede nohu dopředu.'},
{id:'glm',lat:'m. gluteus medius',l:1,act:{hip:-28},bk:.6,
 a:'=p231,108 =p246,95 =p272,90 =p303,101 =p330,133 =p348,165 =f359,192',b:'=p234,148 =p253,160 =p279,173 =p306,188 =p328,201 =f343,207 =f353,206',oc:'=p225.5,127',
 w0:11,w1:7,
 ax:'=f360,196 =f360,202',
 z:'hřeben a hýžďová plocha kosti kyčelní',u:'velký chocholík',f:'Nejsilnější natahovač kyčle; také odtahuje končetinu.'},
{id:'gls',lat:'m. gluteus superficialis',l:1,act:{hip:-20},bk:.6,
 a:'=x324,117 =p335,138 =p344,165 =f347,201 =f349,229',b:'=x349,129 =p360,147 =p369,168 =p373,189 =f369,211 =f360,234',ic:'=f355,240',oc:'=x340,118',
 w0:8,w1:5,
 ax:'=f356,240 =f356,246',
 z:'křížová kost a první ocasní obratle, zčásti sakrotuberální vaz',u:'hýžďová drsnatina (tuberositas glutea) pod velkým chocholíkem',f:'Natahuje kyčel, odtahuje končetinu, vede ji dozadu a otáčí ven.'},
{id:'bf',sp:1,lat:'m. biceps femoris',fascia:['fl'],l:1,act:{hip:-22,stifle:-15,hock:-10},bk:.45,
 a:'=p394,151 =p383,156 =p372,170 =p352,200 =f342,233 =f339,272 =f343,312 =f353,353 =f368,391 =t386,429~0.7 =t404,465 =t420,496',b:'=p394,151 =p406,156 =p421,175 =p431,203 =f436,241 =f438,290 =f437,342 =f436,390 =t440,428~0.7 =t439,465 =t434,497',oc:'',ic:'=t428,509',
 apo:'=f350,290 =f338,338 =f322,383 =k307,403 =k316,426 =t336,453 =t364,476 =t394,495 =t424,509 =t430,480 =t418,452 =f398,420 =f378,384 =f364,340',
 af:['=f338,348 =k318,402 =t332,430','=f347,382 =t342,424 =t358,452','=f360,404 =t372,446 =t396,478','=t378,428 =t394,462 =t412,492'],
 sep:'=p398,166 =p413,198 =f419,246 =f417,300 =f413,350 =f414,400 =t421,450 =t429,494',ten:['=t434,507 =t450,532 =t464,548 =m475,561 =m482,568'],w0:4,w1:2.2,
 z:'přední část na sakrotuberálním vazu, zadní na sedacím hrbolu',u:'povázkami na čéšku, čéškový vaz a hřeben holenní kosti, přídatnou šlachou na patní hrbol',f:'Natahuje kyčel a hlezno a odtahuje končetinu. Přední část natahuje koleno; zadní ho ve švihu ohýbá a v opoře pomáhá natahovat. Je hlavním zdrojem odrazu.'},
{id:'fl',sheet:1,lat:'fascia lata',l:1,act:{},bk:0,
 a:'p257,193 p191,240 f191,240 f192,315 k205,371 k222,389',b:'p406,217 f359,253 f332,312 f290,362 k235,391',oc:'p301,165',
 z:'m. tensor fasciae latae a povázka hýžďové krajiny',u:'čéška; dál přechází do povázky bérce',
 f:'Pevná povázka na zevní straně stehna. Napíná ji m. tensor fasciae latae, který přes ni pomáhá ohýbat kyčel a natahovat koleno.'},
{id:'sarc',med:1,lin:1,lat:'m. sartorius (pars caudalis)',l:4,act:{hip:22,stifle:-14},bk:.8,
 a:'=p236,128 =p237,150 =p246,179 =f260,222 =f276,265 =f292,309 =f307,353 =t319,392~0.6 =t330,430',b:'=p249,121 =p254,146 =p264,175 =f277,218 =f293,261 =f309,305 =f325,349 =t339,388~0.6 =t347,427',ic:'=t338,435',oc:'=p241,118',
 z:'přední spodní trn kyčelní kosti (spina iliaca ventralis cranialis)',u:'pod kolenem do povázky, zevnitř k hřebeni holenní kosti',f:'Ohýbá kyčel a koleno.'},
{id:'sar',med:1,lin:1,lat:'m. sartorius (pars cranialis)',l:1,act:{hip:26,stifle:10},bk:.8,
 a:'=p240,113 =p229,139 =p232,176 =f236,216 =f249,258 =f258,300 =f270,342 =f288,380 =k303,403',b:'=p252,117 =p243,139 =p248,174 =f254,213 =f267,255 =f276,297 =f289,340 =f304,378 =k315,401',ic:'=k309,410',oc:'=p247,108',
 z:'hřeben kyčelní kosti (crista iliaca) a bederní povázka',u:'do povázky nad kolenem',f:'Ohýbá kyčel a natahuje koleno. Vede nohu dopředu a přitahuje ji.'},
]

/** svaly o dvou bříškách jsou v modelu po částech */
const PARTS: Record<string, string[]> = { delt: ['delt', 'delt2'] }

/** obrázek, obrys a střední čára místo kresby z čar: buď namalovaný (kresbaObrazky.ts), nebo z modelu. Kresba
 *  z čar zůstává pro pohled zevnitř a u hlubších svalů, ze kterých model ukazuje jen kousek, i pro chvíli, kdy je sval
 *  odkrytý nebo vybraný */
function fromModel(m: MuscleSource): MuscleSource {
  const painted = KR[m.id]
  const [first, ...rest] = [...(painted ?? (PARTS[m.id] ?? [m.id]).flatMap((k) => MI[k] ?? [])), ...(KR[`${m.id}_over`] ?? [])]
  // namalovaný pohled zevnitř (<id>_med) má přednost před kresbou z čar
  const belly = (x: ModelShape): Belly => ({ a: '', b: '', model: x })
  const [med0, ...med] = KR[`${m.id}_med`] ?? []
  const inside = med0 && { ...belly(med0), also: med.map(belly) }
  if (!first) return inside ? { ...m, inner: inside } : m
  const { a, b, oc, ic, to, ten, apo, af, pale, ax, sep, sp, hatch, flow, w0, w1, tf, also, inner, ...keep } = m
  return {
    ...keep, ...belly(first), also: rest.map(belly), painted: painted ? 1 : undefined,
    inner: inside ?? inner ?? (m.med || (!painted && m.l > 1) ? { a, b, oc, ic, to, ten, apo, af, pale, ax, sep, sp, hatch, flow, w0, w1, tf, also } : undefined),
  }
}

export const SOURCE: MuscleSource[] = [...TRUP, ...HLAVA, ...HK, ...PK].map((m) => fromModel(ATTACHMENTS[m.id] ? { ...m, att: ATTACHMENTS[m.id] } : m))
