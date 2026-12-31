// Skupiny svalů podle pohybu nebo úkolu: pohyby hlavy a krku, hrudní a bederní páteř, dýchání, hrudní závěs.
// Společné pro všechny obrazovky pitvy.

export interface Move {
  id: string
  title: string
  /** oblast, ve které se skupina nabízí; bez ní hlava a krk */
  reg?: 'tr' | 'hk'
  /** faint: pomocné svaly se kreslí průsvitně, ať je pod nimi vidět ty hlavní */
  parts: { label: string; ids: string[]; faint?: boolean }[]
  text: string
}

export const MOVES_HEADING = {
  hl: 'Pohyby hlavy a krku: ťukni a na kostře zůstanou jen svaly, které pohyb dělají',
  tr: 'Páteř a dýchání: ťukni a na kostře zůstanou jen svaly dané skupiny',
  hk: 'Svalové skupiny: ťukni a na kostře zůstanou jen svaly dané skupiny',
} as const

const HEAD = 'Pohyb hlavy nezávislý na krku se děje hlavně v atlantookcipitálním a atlantoaxiálním kloubu.'

export const MOVES: Move[] = [
  {
    id: 'hlava-ohnuti',
    title: 'Ohnutí hlavy',
    parts: [
      { label: 'Krátké ohybače', ids: ['rcv', 'rcl'] },
      { label: 'Dlouhé ohybače', ids: ['lcap', 'clmas', 'stceph'] },
    ],
    text: `${HEAD} M. sternocephalicus najdeš mezi ohybači i natahovači hlavy.`,
  },
  {
    id: 'hlava-natazeni',
    title: 'Natažení hlavy',
    parts: [
      { label: 'Krátké natahovače', ids: ['rcap', 'rcmi', 'obcr'] },
      { label: 'Dlouhé natahovače', ids: ['lgcap', 'splen', 'semic', 'stceph'] },
    ],
    text: HEAD,
  },
  {
    id: 'krk-stabilizace',
    title: 'Stabilizace krku',
    parts: [{ label: 'Hluboké segmentální svaly', ids: ['intert', 'multic', 'spin', 'inters', 'lcoll'] }],
    text: 'Krční páteř stabilizují hluboké segmentální svaly, které působí mezi jednotlivými obratli.',
  },
  {
    id: 'krk-ohnuti',
    title: 'Ohnutí krku',
    parts: [
      { label: 'Oboustranný stah: ohnutí krku', ids: ['lcoll', 'lcap', 'stceph'] },
      { label: 'Jednostranný stah: úklon krku, když končetina stojí', ids: ['clcer', 'clmas', 'clbr', 'omo'] },
    ],
    text: 'Ohybače krku leží ventrálně od příčných výběžků. M. sternocephalicus při ohnutí krku zároveň natahuje hlavu v atlantookcipitálním kloubu.',
  },
  {
    id: 'krk-natazeni',
    title: 'Natažení krku',
    parts: [{ label: 'Natahovače', ids: ['splen', 'semic', 'lgcer', 'lgatl', 'lgcap', 'spin', 'ilioc'] }],
    text: 'Natahovače krku leží dorzálně od příčných výběžků. Oboustranný stah krk zvedá a natahuje, jednostranný ho uklání (kromě m. spinalis).',
  },
  {
    id: 'trup-epax',
    reg: 'tr',
    title: 'Epaxiální svaly',
    parts: [
      { label: 'Transverzospinální systém (u trnů obratlů)', ids: ['spin', 'multi', 'multil', 'inters', 'rotat'] },
      { label: 'Longissimový systém (uprostřed)', ids: ['longi', 'itlu'] },
      { label: 'Iliokostální systém (nejvíc do stran)', ids: ['ilioc'] },
    ],
    text: 'Epaxiální svaly leží dorzálně od příčných výběžků. Hlavně natahují páteř a pomáhají držet postoj. Dělí se do tří pruhů od trnů obratlů do stran.',
  },
  {
    id: 'trup-hypax',
    reg: 'tr',
    title: 'Hypaxiální svaly',
    parts: [{ label: 'Pod příčnými výběžky obratlů', ids: ['rabd', 'oext', 'oint', 'transv'] }],
    text: 'Hypaxiální svaly leží ventrálně od příčných výběžků. Ohýbají páteř a pomáhají stabilizovat trup. Patří k nim i podbederní svaly (m. quadratus lumborum a mm. psoas).',
  },
  {
    id: 'trup-stab',
    reg: 'tr',
    title: 'Stabilizátory',
    parts: [
      { label: 'Segmentální: jemná kontrola mezi sousedními obratli', ids: ['inters', 'multi', 'multil', 'itlu', 'rotat'] },
      { label: 'Globální: přes více segmentů, trvalým napětím', faint: true, ids: ['longi', 'ilioc', 'spin', 'oext', 'oint', 'transv', 'rabd'] },
    ],
    text: 'Segmentální stabilizátory nedělají velký pohyb: hlídají postavení obratlů a brání nechtěnému pohybu. Globální svaly zpevňují celý trup tonickou aktivitou.',
  },
  {
    id: 'nadech',
    reg: 'tr',
    title: 'Nádech',
    parts: [
      { label: 'Hlavní nádechové svaly', ids: ['dia', 'iext', 'levco', 'rthor'] },
      { label: 'Pomocné nádechové svaly', faint: true, ids: ['sdcr', 'scald', 'scal', 'serv'] },
    ],
    text: 'Nádech zvětšuje hrudní dutinu, hlavně zvednutím žeber a posunem bránice dozadu. U m. serratus ventralis pomáhá při nádechu jeho hrudní část.',
  },
  {
    id: 'vydech',
    reg: 'tr',
    title: 'Výdech',
    parts: [
      { label: 'Hlavní svaly aktivního výdechu', ids: ['iint', 'ttho', 'sdca', 'retr', 'ilioc'] },
      { label: 'Břišní svaly při usilovném výdechu', faint: true, ids: ['rabd', 'oext', 'oint', 'transv'] },
    ],
    text: 'Klidový výdech je hlavně pasivní: plíce a hrudní stěna se samy vracejí. Aktivní výdech zmenšuje hrudník; břišní svaly zvyšují tlak v břiše a pomáhají tlačit bránici dopředu.',
  },
  {
    id: 'zaves',
    reg: 'hk',
    title: 'Hrudní závěs',
    parts: [
      { label: 'Hlavní nosný sval', ids: ['serv'] },
      { label: 'Lopatka a hřbet', ids: ['trap', 'rhomb', 'lat'] },
      { label: 'Prsní svaly', ids: ['pdesc', 'ptran', 'pprof'] },
      { label: 'Krk a předek končetiny', ids: ['clbr', 'clcer', 'clmas', 'omo'] },
    ],
    text: 'Hrudní závěs (thoracic sling) zavěšuje hrudník mezi předními končetinami a spojuje osovou kostru s kostrou končetiny. Pes nemá funkční klíční kost, končetinu k trupu drží jen svaly. Nesou váhu trupu, řídí postavení lopatky a stabilizují hrudník ve stoji i v pohybu.',
  },
]

export const moveIds = (id: string) => MOVES.find((m) => m.id === id)?.parts.flatMap((p) => p.ids) ?? []
export const faintIds = (id: string) => MOVES.find((m) => m.id === id)?.parts.flatMap((p) => (p.faint ? p.ids : [])) ?? []
export const moveRegion = (id: string): 'hl' | 'tr' | 'hk' => MOVES.find((m) => m.id === id)?.reg ?? 'hl'
