// Popisky ovládání pitvy, společné pro všechny obrazovky.
import { inView, type View } from './state'
import type { Region } from './muscles'

export const REGIONS: [View, string][] = [['all', 'Celý pes'], ['hl', 'Hlava a krk'], ['tr', 'Trup'], ['hk', 'Hrudní končetina'], ['pk', 'Pánevní končetina']]
export const LAYER_NAME = ['povrchová', 'střední', 'hluboká']

/** funkční skupiny: v seznamu mají vlastní nadpis a u jejich svalů se ukáže, co mají společného */
export const TEAMS = [{
  title: 'Žvýkací svaly',
  ids: ['temp', 'mass', 'pteryg', 'digas'],
  text: 'Temporalis, masseter a mm. pterygoidei zvedají a stabilizují dolní čelist při kousání a žvýkání; leží po stranách i uvnitř od čelisti a inervuje je n. mandibularis (V3). Tlama se otevírá hlavně pasivně tíhou čelisti, aktivně ji pomáhá spouštět m. digastricus.',
}, {
  title: 'Mm. longissimus',
  ids: ['lgcap', 'lgatl', 'lgcer', 'longi'],
  text: 'Velká epaxiální skupina, která se táhne od lebky až k pánvi. Krční části natahují a zvedají hlavu a krk, jednostranně krk ohýbají do strany.',
}, {
  title: 'Mm. multifidi',
  ids: ['multic', 'multi', 'multil'],
  text: 'Překrývající se snopce táhnoucí se souvisle od C2 po křížovou kost, na ocase pokračují jako m. sacrocaudalis dorsalis medialis. Jeden snopec obvykle překlene dva obratlové segmenty, dohromady tvoří stabilizační sloupec podél celé páteře.',
}, {
  title: 'Mm. scaleni',
  ids: ['scald', 'scal'],
  text: 'Pomáhají při nádechu tím, že táhnou žebra kraniálně. M. scalenus ventralis pes nemá; pokud se vyskytne, prochází ventrálně od kořenů plexus brachialis (O: processus transversi C3–C6, I: kraniální okraj 1. žebra uprostřed). Některé učebnice (Miller, Budras) ho přesto popisují, podle NAV je jen u kopytníků.',
}, {
  title: 'Mm. serratus dorsalis',
  ids: ['sdcr', 'sdca'],
  text: 'Tenké ploché svaly na hřbetní straně hrudníku s širokou povázkou a zuby na žebrech. Cranialis pomáhá při nádechu, caudalis při výdechu; jejich vlákna jdou proti sobě.',
}]

type Listed = { id: string; l: number; med?: number; reg?: Region[] }
/** seznam svalů pod obrázkem: na celém psu po oblastech, v oblasti podle toho, odkud jsou vidět */
export function GROUPS_OF<T extends Listed>(muscles: T[], view: View): { title: string; muscles: T[] }[] {
  const sorted = [...muscles].sort((x, y) => x.l - y.l)
  const here = sorted.filter((m) => inView(m, view))
  const rest = here.filter((m) => !TEAMS.some((t) => t.ids.includes(m.id)))
  const groups = view === 'all'
    ? REGIONS.slice(1).map(([id, title]) => ({ title, muscles: sorted.filter((m) => (m.reg?.[0] ?? 'pk') === id) }))
    : [
        ...TEAMS.map((t) => ({ title: t.title, muscles: t.ids.flatMap((id) => here.filter((m) => m.id === id)) })),
        { title: 'Zvenku', muscles: rest.filter((m) => m.l !== 4) },
        { title: 'Jen zevnitř', muscles: rest.filter((m) => m.l === 4) },
      ]
  return groups.filter((g) => g.muscles.length)
}
