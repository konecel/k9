// Popisky ovládání pitvy, společné pro všechny obrazovky.
import { inView, type View } from './state'
import type { Region } from './muscles'

export const REGIONS: [View, string][] = [['all', 'Celý pes'], ['hl', 'Hlava a krk'], ['tr', 'Trup'], ['hk', 'Hrudní končetina'], ['pk', 'Pánevní končetina']]
export const LAYER_NAME = ['povrchová', 'střední', 'hluboká']

type Listed = { l: number; med?: number; reg?: Region[] }
/** seznam svalů pod obrázkem: na celém psu po oblastech, v oblasti podle toho, odkud jsou vidět */
export function GROUPS_OF<T extends Listed>(muscles: T[], view: View): { title: string; muscles: T[] }[] {
  const sorted = [...muscles].sort((x, y) => x.l - y.l)
  const groups = view === 'all'
    ? REGIONS.slice(1).map(([id, title]) => ({ title, muscles: sorted.filter((m) => (m.reg?.[0] ?? 'pk') === id) }))
    : [
        { title: 'Zvenku', muscles: sorted.filter((m) => m.l !== 4 && inView(m, view)) },
        { title: 'Jen zevnitř', muscles: sorted.filter((m) => m.l === 4 && inView(m, view)) },
      ]
  return groups.filter((g) => g.muscles.length)
}
