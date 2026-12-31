// Pohyby hlavy a krku a svaly, které je dělají. Společné pro všechny obrazovky pitvy.

export interface Move {
  id: string
  title: string
  parts: { label: string; ids: string[] }[]
  text: string
}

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
]

export const moveIds = (id: string) => MOVES.find((m) => m.id === id)?.parts.flatMap((p) => p.ids) ?? []
