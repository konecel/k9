// Co je vybrané, odpreparované, na kterou část psa a z které strany se díváme. Společné pro všechny obrazovky pitvy.
import { moveIds, moveRegion } from './moves'
import { SOURCE, type Region } from './muscles'

export type View = 'all' | Region

export interface Selection {
  /** vybraný sval */
  sel: string | null
  /** odpreparované svaly v pořadí, v jakém byly odebrané */
  removed: string[]
  /** pohled na vnitřní stranu končetiny (kresba je zrcadlená, hlava vpravo) */
  medial: boolean
  /** celý pes, nebo jedna oblast */
  region: View
  /** ukázat začátek a úpon vybraného svalu na kostře */
  att: boolean
  /** přehled pohybu (moves.ts): na kostře jsou jen svaly, které ho dělají */
  move: string | null
}

export const START: Selection = { sel: null, removed: [], medial: false, region: 'all', att: false, move: null }

/** vnitřní stranu má jen končetina */
export const hasInside = (v: View) => v === 'hk' || v === 'pk'

type Placed = { l: number; med?: number; reg?: Region[] }
const regions = (m: Placed): Region[] => m.reg ?? ['pk']
export const inView = (m: Placed, v: View) => v === 'all' || regions(m).includes(v)
/** patří sval na tuto stranu? */
export const shown = (m: Placed, medial: boolean) => (medial ? m.med !== undefined : m.l !== 4)
/** hloubka v daném pohledu: 1 povrch, vyšší číslo leží pod ním */
export const depth = (m: Placed, medial: boolean) => (medial ? m.med! : m.l)

const byId = (id: string) => SOURCE.find((m) => m.id === id)!
const here = (v: View) => SOURCE.filter((m) => inView(m, v))

export const showRegion = (s: Selection, region: View): Selection => ({ sel: null, removed: s.move ? [] : s.removed, medial: false, region, att: false, move: null })
export const showLayer = (s: Selection, l: number): Selection => ({ sel: null, removed: here(s.region).filter((m) => m.l < l).map((m) => m.id), medial: false, region: s.region, att: false, move: null })
export const showMedial = (s: Selection): Selection => ({ sel: null, removed: [], medial: true, region: hasInside(s.region) ? s.region : 'pk', att: false, move: null })
export const bonesOnly = (s: Selection): Selection => ({ ...s, sel: null, removed: here(s.region).map((m) => m.id), att: false, move: null })
/** ukáže na kostře jen svaly jednoho pohybu; druhé ťuknutí na tentýž pohyb vrátí celý povrch */
/** svaly oblasti, které do skupiny nepatří */
const outside = (move: string) => {
  const ids = moveIds(move)
  return here(moveRegion(move)).filter((m) => !ids.includes(m.id)).map((m) => m.id)
}
/** v břišní a hrudní stěně leží svaly skupiny ve vrstvách na sobě: ty nad vybraným se odklopí, ať je vidět */
const covering = (move: string, id: string) => {
  const m = byId(id), ids = moveIds(move)
  if (moveRegion(move) !== 'tr') return []
  return here('tr').filter((x) => ids.includes(x.id) && x.id !== id && (x.l < m.l || m.cover?.includes(x.id))).map((x) => x.id)
}
export function showMove(s: Selection, move: string): Selection {
  const region = moveRegion(move)
  if (s.move === move) return showLayer({ ...s, region }, 1)
  return { sel: null, removed: outside(move), medial: false, region, att: false, move }
}
export const cut = (s: Selection): Selection => (s.sel ? { ...s, sel: null, removed: [...s.removed, s.sel] } : s)

/** kam se přepnout, aby byl sval vidět */
function facing(s: Selection, id: string, region: View) {
  const m = byId(id)
  return m.l === 4 || (region === s.region && s.medial && m.med !== undefined)
}

/** co vrátí „Vrátit poslední“; v přehledu pohybu jen to, co bylo odpreparované z jeho svalů */
export const lastCut = (s: Selection) => (s.move ? [...s.removed].reverse().find((id) => moveIds(s.move!).includes(id)) : s.removed.at(-1))

export function undo(s: Selection): Selection {
  const id = lastCut(s)
  if (!id) return s
  if (s.move) return { ...s, sel: id, removed: s.removed.filter((x) => x !== id) }
  const region = inView(byId(id), s.region) ? s.region : regions(byId(id))[0]
  return { sel: id, removed: s.removed.slice(0, -1), medial: facing(s, id, region), region, att: s.att, move: null }
}

/** výběr ze seznamu: ukáže oblast a stranu, kde sval je, vrátí ho a odebere to, co leží nad ním */
export function pick(s: Selection, id: string): Selection {
  if (id === s.sel) return { ...s, sel: null }
  // v přehledu pohybu zůstávají jeho svaly pohromadě a vybraný se zvýrazní; na trupu se odklopí ty, které ho zakrývají
  if (s.move && moveIds(s.move).includes(id)) {
    const removed = moveRegion(s.move) === 'tr' ? [...outside(s.move), ...covering(s.move, id)] : s.removed.filter((x) => x !== id)
    return { ...s, sel: id, removed }
  }
  const m = byId(id)
  // na celém psu je sval malý a zakrytý, proto se přejde na jeho oblast
  const region = s.region !== 'all' && inView(m, s.region) ? s.region : regions(m)[0]
  const medial = facing(s, id, region)
  const above = m.ghost ? [] : here(region).filter((x) => !x.ghost && shown(x, medial) && (depth(x, medial) < depth(m, medial) || m.cover?.includes(x.id))).map((x) => x.id)
  // z přehledu pohybu se odchází do celého psa, ne do rozebraného
  const kept = s.move ? [] : s.removed
  return { sel: id, removed: [...new Set([...kept.filter((x) => x !== id), ...above])], medial, region, att: s.att, move: null }
}
