import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/ui'
import { MUSCLES } from '../lib/pitva/drawing'
import { MAX_ZOOM, createViewer, type Selection } from '../lib/pitva/viewer'

const LAYERS = [
  { l: 1, label: 'Povrch' },
  { l: 2, label: 'Střední vrstva' },
  { l: 3, label: 'Hluboká' },
  { l: 0, label: 'Jen kostra' },
]
const LAYER_NAME = { 1: 'povrchová', 2: 'střední', 3: 'hluboká' }
const LEGEND = [['#b0443b', 'sval'], ['#ff7a1a', 'stahuje se'], ['#4a7fd6', 'protahuje se']]
const BY_LAYER = [...MUSCLES].sort((x, y) => x.l - y.l)
const zoomCls = 'flex h-[42px] w-[42px] items-center justify-center rounded-full border border-line bg-white/90 hover:bg-paper disabled:opacity-40'

// rozdělaná pitva přežije přepnutí na jinou stránku aplikace
let remembered: Selection = { sel: null, removed: [] }

export default function PitvaPage() {
  const svg = useRef<SVGSVGElement>(null)
  const viewer = useRef<ReturnType<typeof createViewer>>(null)
  const [state, setState] = useState(remembered)
  const [angles, setAngles] = useState('')
  const [zoom, setZoom] = useState(1)
  const { sel, removed } = state
  const muscle = MUSCLES.find((m) => m.id === sel)

  useEffect(() => {
    const v = createViewer(svg.current!, { onSelect: (id) => setState((s) => ({ ...s, sel: id })), onAngles: setAngles, onZoom: setZoom })
    viewer.current = v
    return () => v.destroy()
  }, [])
  useEffect(() => {
    remembered = state
    viewer.current?.show(state)
  }, [state])

  const showLayer = (l: number) => setState({ sel: null, removed: MUSCLES.filter((m) => l === 0 || m.l < l).map((m) => m.id) })
  const cut = () => sel && setState({ sel: null, removed: [...removed, sel] })
  const undo = () => setState({ sel: removed.at(-1) ?? null, removed: removed.slice(0, -1) })
  // výběr ze seznamu sval odkryje: vrátí ho a odebere vrstvy nad ním
  const pick = (id: string, l: number) =>
    setState(id === sel
      ? { sel: null, removed }
      : { sel: id, removed: [...new Set([...removed.filter((x) => x !== id), ...MUSCLES.filter((m) => m.l < l).map((m) => m.id)])] })

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Pitva psa: pánevní končetina</h1>
        <p className="text-sm text-muted">
          Ťukni na sval a ukáže se jeho latinský název. Dalším ťuknutím popisek schováš. <strong>Chyť ho prstem a táhni</strong>: sval se stáhne a klouby se pohnou. Hlava psa je vlevo. <strong>Dvěma prsty</strong> obraz přiblížíš a posuneš.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-[1.2fr_1fr] md:items-start">
        <section className="min-w-0 rounded-xl border border-line bg-white p-2.5 sm:p-4">
          <div className="flex flex-wrap gap-1.5">
            {LAYERS.map((x) => (
              <button key={x.l} type="button" className="rounded-full border border-line bg-white px-3 py-1.5 text-sm hover:bg-paper" onClick={() => showLayer(x.l)}>{x.label}</button>
            ))}
          </div>
          <div className="relative">
            <svg ref={svg} viewBox="120 50 360 660" role="img" aria-label="Boční pohled na pánevní končetinu psa" className="block h-[62vh] w-full touch-none select-none [&_.lab]:cursor-pointer [&_.mus]:cursor-grab" />
            <div className="absolute right-0 bottom-0 flex flex-col gap-1.5">
              <button type="button" aria-label="Přiblížit" className={`${zoomCls} text-xl`} disabled={zoom >= MAX_ZOOM} onClick={() => viewer.current?.zoomStep(1.6)}>+</button>
              <button type="button" aria-label="Oddálit" className={`${zoomCls} text-xl`} disabled={zoom === 1} onClick={() => viewer.current?.zoomStep(1 / 1.6)}>−</button>
              <button type="button" aria-label="Zobrazit celou nohu" className={`${zoomCls} text-xs`} disabled={zoom === 1} onClick={() => viewer.current?.resetZoom()}>Celá</button>
            </div>
          </div>
          <p data-testid="angles" className="min-h-5 text-center text-sm text-muted">{angles}</p>
          <div className="flex justify-center gap-3 text-xs text-muted">
            {LEGEND.map(([color, label]) => (
              <span key={label} className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
                {label}
              </span>
            ))}
          </div>
        </section>

        <section className="min-w-0 rounded-xl border border-line bg-white p-4">
          {muscle ? (
            <>
              <h2 className="text-lg font-semibold italic">{muscle.lat}</h2>
              <p className="text-sm text-muted">{LAYER_NAME[muscle.l]} vrstva</p>
              <dl className="my-2 grid grid-cols-[5.5rem_1fr] gap-x-2 gap-y-1 text-sm">
                <dt className="text-muted">Začátek</dt><dd>{muscle.z}</dd>
                <dt className="text-muted">Úpon</dt><dd>{muscle.u}</dd>
                <dt className="text-muted">Co dělá</dt><dd>{muscle.f}</dd>
              </dl>
            </>
          ) : (
            <>
              <h2 className="text-lg font-semibold">Vyber sval</h2>
              <p className="my-2 text-sm text-muted">Ťukni do obrázku nebo na název dole.</p>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={!muscle} onClick={() => viewer.current?.contract()}>Stáhnout sval</Button>
            <Button variant="ghost" disabled={!muscle} onClick={cut}>Odpreparovat</Button>
            <Button variant="ghost" disabled={!removed.length} onClick={undo}>Vrátit poslední</Button>
          </div>
          <p className="mt-3 text-xs text-muted">
            Zkušební verze. Polohy a tvary svalů vycházejí z nákresů ve studijních skriptech; kresby jsou vlastní a zjednodušené, rozsah pohybu je jen názorný a popisy ještě nejsou ověřené v Millerovi.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {BY_LAYER.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={m.id === sel}
                className={`rounded-full border px-2.5 py-1 text-[13px] italic ${m.id === sel ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-paper'} ${removed.includes(m.id) ? 'line-through opacity-45' : ''}`}
                onClick={() => pick(m.id, m.l)}
              >
                {m.lat}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
