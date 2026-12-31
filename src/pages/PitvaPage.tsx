import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/ui'
import { MUSCLES } from '../lib/pitva/drawing'
import { MOVES, MOVES_HEADING } from '../lib/pitva/moves'
import { START, bonesOnly, cut, hasInside, lastCut, pick, showLayer, showMedial, showMove, showRegion, shown, undo, type Selection } from '../lib/pitva/state'
import { GROUPS_OF, LAYER_NAME, REGIONS, TEAMS } from '../lib/pitva/labels'
import { MAX_ZOOM, SPOT, createViewer } from '../lib/pitva/viewer'

const LAYERS = [
  { label: 'Povrch', to: (s: Selection) => showLayer(s, 1) },
  { label: 'Střední vrstva', to: (s: Selection) => showLayer(s, 2) },
  { label: 'Hluboká', to: (s: Selection) => showLayer(s, 3) },
  { label: 'Vnitřní strana', to: showMedial },
  { label: 'Jen kostra', to: bonesOnly },
]
const LEGEND = [['#ad351b', 'sval'], ['#f29a1f', 'stahuje se'], ['#4f7ecb', 'protahuje se']]
const zoomCls = 'flex h-[42px] w-[42px] items-center justify-center rounded-full border border-line bg-white/90 hover:bg-paper disabled:opacity-40'
const dot = (color: string) => <i className="mr-1 inline-block h-2.5 w-2.5 rounded-full" style={{ background: color }} />

// rozdělaná pitva přežije přepnutí na jinou stránku aplikace
let remembered: Selection = START

export default function PitvaPage() {
  const svg = useRef<SVGSVGElement>(null)
  const viewer = useRef<ReturnType<typeof createViewer>>(null)
  const [state, setState] = useState(remembered)
  const [angles, setAngles] = useState('')
  const [zoom, setZoom] = useState(1)
  const { sel, removed, medial, region, att, move } = state
  const muscle = MUSCLES.find((m) => m.id === sel)
  const moving = MOVES.find((x) => x.id === move)
  const marking = att && Boolean(muscle?.att)

  useEffect(() => {
    const v = createViewer(svg.current!, { onSelect: (id) => setState((s) => ({ ...s, sel: id })), onAngles: setAngles, onZoom: setZoom })
    viewer.current = v
    return () => v.destroy()
  }, [])
  useEffect(() => {
    remembered = state
    viewer.current?.show(state)
  }, [state])

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Pitva psa</h1>
        <p className="text-sm text-muted">
          Ťukni na sval a ukáže se jeho latinský název. Dalším ťuknutím popisek schováš. <strong>Chyť ho prstem a táhni</strong>: sval se stáhne a klouby se pohnou. Hlava psa je vlevo, při pohledu na vnitřní stranu vpravo. <strong>Dvěma prsty</strong> obraz přiblížíš a posuneš.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-[1.2fr_1fr] md:items-start">
        <section className="min-w-0 rounded-xl border border-line bg-white p-2.5 sm:p-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Část těla">
            {REGIONS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={region === id}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium ${region === id ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-paper'}`}
                onClick={() => setState((s) => showRegion(s, id))}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-line pt-2" role="group" aria-label="Vrstva">
            {LAYERS.map((x) => {
              const inside = x.to === showMedial
              const pressed = medial && inside
              return (
                <button
                  key={x.label}
                  type="button"
                  aria-pressed={inside ? pressed : undefined}
                  disabled={inside && !hasInside(region)}
                  title={inside && !hasInside(region) ? 'Vnitřní strana je u končetin' : undefined}
                  className={`rounded-full border px-3 py-1.5 text-sm disabled:opacity-40 ${pressed ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-paper'}`}
                  onClick={() => setState(x.to)}
                >
                  {x.label}
                </button>
              )
            })}
          </div>
          <div className="relative">
            <svg ref={svg} viewBox="120 50 360 660" role="img" aria-label="Boční pohled na psa" className={`block w-full touch-none select-none rounded-lg [&_.lab]:cursor-pointer [&_.mus]:cursor-grab ${hasInside(region) ? 'h-[62vh]' : 'h-[min(62vh,90vw)]'}`} />
            <div className={`absolute right-0 bottom-0 flex gap-1.5 ${hasInside(region) ? 'flex-col' : 'flex-row'}`}>
              <button type="button" aria-label="Přiblížit" className={`${zoomCls} text-xl`} disabled={zoom >= MAX_ZOOM} onClick={() => viewer.current?.zoomStep(1.6)}>+</button>
              <button type="button" aria-label="Oddálit" className={`${zoomCls} text-xl`} disabled={zoom === 1} onClick={() => viewer.current?.zoomStep(1 / 1.6)}>−</button>
              <button type="button" aria-label="Zobrazit celý výřez" className={`${zoomCls} text-xs`} disabled={zoom === 1} onClick={() => viewer.current?.resetZoom()}>Vše</button>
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
              <p className="text-sm text-muted">{medial ? 'vnitřní strana' : muscle.ghost ? 'podkožní sval' : `${LAYER_NAME[muscle.l - 1]} vrstva`}</p>
              <dl className="my-2 grid grid-cols-[2.25rem_1fr] gap-x-2 gap-y-1 text-sm">
                <dt className="text-muted">{marking && dot(SPOT.o)}<abbr title="origo, začátek" className="no-underline">O</abbr></dt><dd>{muscle.z}</dd>
                <dt className="text-muted">{marking && muscle.att!.i.length > 0 && dot(SPOT.i)}<abbr title="insertio, úpon" className="no-underline">I</abbr></dt><dd>{muscle.u}</dd>
                {muscle.n && <><dt className="text-muted"><abbr title="nervus, inervace" className="no-underline">N</abbr></dt><dd>{muscle.n}</dd></>}
                <dt className="text-muted"><abbr title="functio, co sval dělá" className="no-underline">F</abbr></dt><dd>{muscle.f}</dd>
              </dl>
              {muscle.parts && (
                <div className="mb-2 text-sm">
                  <p className="text-muted">Části</p>
                  <ul className="mt-1 space-y-1">
                    {muscle.parts.map((part) => (
                      <li key={part.lat}><span className="italic">{part.lat}</span> – O: {part.z}; I: {part.u}</li>
                    ))}
                  </ul>
                </div>
              )}
              {muscle.remark && <p className="mb-2 text-xs text-muted">{muscle.remark}</p>}
              {TEAMS.filter((t) => t.ids.includes(muscle.id)).map((t) => (
                <p key={t.title} className="mb-2 rounded-lg bg-paper p-2 text-sm"><strong>{t.title}.</strong> {t.text}</p>
              ))}
              {muscle.att && (
                <button
                  type="button"
                  aria-pressed={att}
                  className={`mb-2 rounded-full border px-3 py-1.5 text-sm ${att ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-paper'}`}
                  onClick={() => setState((s) => ({ ...s, att: !s.att }))}
                >
                  Úpony na kostře
                </button>
              )}
              {marking && (
                <p className="mb-2 text-xs text-muted">
                  Kroužek nebo čárkovaná čára leží na druhé straně kosti.{' '}
                  {muscle.att!.i.length === 0 && 'Úpon je v povázce, na kosti proto značku nemá. '}
                  Místa jsou přibližná.
                </p>
              )}
            </>
          ) : (
            <>
              <h2 className="text-lg font-semibold">Vyber sval</h2>
              <p className="my-2 text-sm text-muted">Ťukni do obrázku nebo na název dole.</p>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={!muscle || Boolean(muscle.sheet)} onClick={() => viewer.current?.contract()}>Stáhnout sval</Button>
            <Button variant="ghost" disabled={!muscle} onClick={() => setState(cut)}>Odpreparovat</Button>
            <Button variant="ghost" disabled={!lastCut(state)} onClick={() => setState(undo)}>Vrátit poslední</Button>
          </div>
          {(region === 'hl' || region === 'tr' || region === 'hk') && (
            <div className="mt-3 rounded-lg bg-paper p-2.5">
              <h3 className="mb-1.5 text-xs font-medium text-muted">{MOVES_HEADING[region]}</h3>
              <div className="flex flex-wrap gap-1.5">
                {MOVES.filter((x) => (x.reg ?? 'hl') === region).map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    aria-pressed={x.id === move}
                    className={`rounded-full border px-3 py-1.5 text-sm ${x.id === move ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-paper'}`}
                    onClick={() => setState((s) => showMove(s, x.id))}
                  >
                    {x.title}
                  </button>
                ))}
              </div>
              {moving && (
                <>
                  {moving.parts.map((part) => (
                    <div key={part.label} className="mt-2">
                      <p className="mb-1 text-xs text-muted">{part.label}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {part.ids.flatMap((id) => MUSCLES.filter((m) => m.id === id)).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            aria-pressed={m.id === sel}
                            className={`rounded-full border px-2.5 py-1 text-[13px] italic ${m.id === sel ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-paper'} ${removed.includes(m.id) ? 'line-through opacity-45' : ''}`}
                            onClick={() => setState((s) => pick(s, m.id))}
                          >
                            {m.lat}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  <p className="mt-2 text-xs text-muted">{moving.text}</p>
                </>
              )}
            </div>
          )}
          <p className="mt-3 text-xs text-muted">
            Zkušební verze. Kostra a povrchové svaly z boku jsou vykreslené z prostorových modelů (vytvořených v Meshy, licence CC BY 4.0). Hlubší svaly, hlava a pohled zevnitř jsou vlastní zjednodušené kresby podle studijních nákresů. Rozsah pohybu je jen názorný. Popisy (O, I, N, F) jsou zjednodušené. U žvýkacích, krčních a hlubokých zádových svalů jsou podle studijních podkladů, s Millerem jsou zatím porovnané jen m. brachiocephalicus a m. omotransversarius.
          </p>
          {GROUPS_OF(MUSCLES, region).map((group) => (
            <div key={group.title} className="mt-3">
              <h3 className="mb-1.5 text-xs font-medium text-muted">{group.title}</h3>
              <div className="flex flex-wrap gap-1.5">
                {group.muscles.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={m.id === sel}
                    className={`rounded-full border px-2.5 py-1 text-[13px] italic ${m.id === sel ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-paper'} ${!move && removed.includes(m.id) && shown(m, medial) ? 'line-through opacity-45' : ''}`}
                    onClick={() => setState((s) => pick(s, m.id))}
                  >
                    {m.lat}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
