// Co je vybrané, odpreparované a z které strany se na nohu díváme. Společné pro všechny obrazovky pitvy.
import { SOURCE } from './muscles'

export interface Selection {
  /** vybraný sval */
  sel: string | null
  /** odpreparované svaly v pořadí, v jakém byly odebrané */
  removed: string[]
  /** pohled na vnitřní stranu (kresba je zrcadlená, hlava vpravo) */
  medial: boolean
}

export const START: Selection = { sel: null, removed: [], medial: false }

type Placed = { l: number; med?: number }
/** patří sval do tohoto pohledu? */
export const shown = (m: Placed, medial: boolean) => (medial ? m.med !== undefined : m.l !== 4)
/** hloubka v daném pohledu: 1 povrch, vyšší číslo leží pod ním */
export const depth = (m: Placed, medial: boolean) => (medial ? m.med! : m.l)

const byId = (id: string) => SOURCE.find((m) => m.id === id)!

export const showLayer = (l: number): Selection => ({ sel: null, removed: SOURCE.filter((m) => m.l < l).map((m) => m.id), medial: false })
export const showMedial = (): Selection => ({ sel: null, removed: [], medial: true })
export const bonesOnly = (s: Selection): Selection => ({ sel: null, removed: SOURCE.map((m) => m.id), medial: s.medial })
export const cut = (s: Selection): Selection => (s.sel ? { ...s, sel: null, removed: [...s.removed, s.sel] } : s)

export function undo(s: Selection): Selection {
  const id = s.removed.at(-1)
  if (!id) return s
  const m = byId(id)
  // vrácený sval musí být vidět, případně se přepne pohled
  return { sel: id, removed: s.removed.slice(0, -1), medial: shown(m, s.medial) ? s.medial : !s.medial }
}

/** výběr ze seznamu: přepne na stranu, kde sval je, vrátí ho a odebere to, co leží nad ním */
export function pick(s: Selection, id: string): Selection {
  if (id === s.sel) return { ...s, sel: null }
  const m = byId(id)
  const medial = shown(m, s.medial) ? s.medial : !s.medial
  const above = SOURCE.filter((x) => shown(x, medial) && depth(x, medial) < depth(m, medial)).map((x) => x.id)
  return { sel: id, removed: [...new Set([...s.removed.filter((x) => x !== id), ...above])], medial }
}
