import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronRight,
  CloudSun,
  Droplets,
  Flower2,
  HelpCircle,
  Leaf,
  ScanSearch,
  Sun,
  SunDim,
  X,
} from 'lucide-react'
import {
  type Answers,
  type Clue,
  type Sign,
  signName,
  emptyAnswers,
  speciesById,
  clues,
  moisture,
  lighting,
  drainage,
} from './garden.ts'
import { type Plant, type JournalEntry, plusDays, uid, sortEntries, validDate } from './store.ts'
import { isSpecialist } from './identity.ts'
import { guideFor } from './vision.ts'
import { amend, confirmed, relevantClues, setClue } from './evidence.ts'
import { diagnose, type Finding } from './diagnose.ts'
import {
  Art,
  Confirm,
  DateField,
  Dialog,
  PhotoInput,
  PlantPicker,
  Portrait,
  References,
  Signs,
  useApp,
} from './ui.tsx'
export interface Draft {
  plant?: string
  answers: Answers
  photo?: string
  contextPhoto?: string
  confirmedPlant?: boolean
  report?: import('./vision.ts').PhotoReport
  suggestedName?: string
  origin: string
}
export const blankDraft = (): Draft => ({ answers: emptyAnswers(), origin: 'home' })
const sessionKey = 'sprig:checkup:1'
type Progress = { draft: Draft; index: number; done: string[]; soilPicked: boolean; lightPicked: boolean }
export function clearProgress() {
  try {
    sessionStorage.removeItem(sessionKey)
  } catch {
    /* Storage may be unavailable in a web view. */
  }
}
function restoreProgress(): Progress | undefined {
  try {
    const raw = sessionStorage.getItem(sessionKey)
    if (!raw) return
    const p = JSON.parse(raw)
    if (
      p?.draft?.answers &&
      Array.isArray(p.draft.answers.signs) &&
      Array.isArray(p.draft.answers.clues) &&
      Array.isArray(p.done) &&
      [0, 1, 2, 3].includes(p.index)
    )
      return p
  } catch {
    clearProgress()
  }
}
function toggle<T>(items: T[], key: T) {
  return items.includes(key) ? items.filter(i => i !== key) : [...items, key]
}
export function CareSteps({
  finding,
  done,
  onChange,
}: {
  finding: Finding
  done: string[]
  onChange: (next: string[]) => void
}) {
  const n = finding.steps.filter(s => done.includes(s.key)).length
  return (
    <section className="care-steps">
      <div className="section-head">
        <h2>What to do now</h2>
        <span className="subtle">
          {n} of {finding.steps.length} done
        </span>
      </div>
      <div className="panel list">
        {finding.steps.map(s => (
          <button
            className={'task' + (done.includes(s.key) ? ' complete' : '')}
            role="checkbox"
            aria-checked={done.includes(s.key)}
            key={s.key}
            onClick={() => onChange(toggle(done, s.key))}
          >
            <span className="checkbox">{done.includes(s.key) && <Check size={17} strokeWidth={3} />}</span>
            <span className="grow">
              <strong>{s.title}</strong>
              <span className="detail">{s.detail}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
export function Observation({ answers, photo }: { answers: Answers; photo?: string }) {
  return (
    <details className="observation">
      <summary>What you observed</summary>
      {photo && <img className="journal-photo" src={photo} alt="Plant on the day of the checkup" />}
      <dl>
        {[
          ['Plant', speciesById(answers.species).name],
          ['Symptoms', confirmed(answers).map(signName).join(', ') || 'No change confirmed'],
          ...(answers.unconfirmed?.length
            ? [['Check in photo', answers.unconfirmed.map(signName).join(', ')]]
            : []),
          ['Moisture', moisture.find(t => t[0] === answers.moisture)?.[1]],
          ['Drainage hole', drainage.find(t => t[0] === answers.drain)?.[1]],
          ['Light', lighting.find(t => t[0] === answers.light)?.[1]],
          [
            'Other clues',
            answers.clues.map(id => clues.find(t => t[0] === id)?.[1]).join(', ') || 'None selected',
          ],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
export function PlanView({
  finding,
  done,
  onChange,
  answers,
  photo,
  footer,
  saved = false,
  fromPhoto = false,
}: {
  saved?: boolean
  fromPhoto?: boolean
  finding: Finding
  done: string[]
  onChange: (next: string[]) => void
  answers: Answers
  photo?: string
  footer?: ReactNode
}) {
  return (
    <>
      <section className={'result-head' + (finding.urgent ? ' important' : '')}>
        <span className="eyebrow">
          <ScanSearch size={18} />
          {finding.urgent ? 'Check today' : 'What the clues suggest'}
        </span>
        {fromPhoto ? <h2>{finding.title}</h2> : <h1>{finding.title}</h1>}
        <p>{finding.why}</p>
      </section>
      {finding.related.length > 0 && (
        <details className="related">
          <summary>What else could be happening?</summary>
          {finding.related.map(r => (
            <div key={r.title}>
              <h3>{r.title}</h3>
              <p>{r.why}</p>
            </div>
          ))}
        </details>
      )}
      <CareSteps finding={finding} done={done} onChange={onChange} />
      <section className="next-look">
        <CalendarDays />
        <div>
          <h3>
            {saved
              ? 'What to watch for'
              : finding.days === 1
                ? 'Look again tomorrow'
                : 'Look again in ' + finding.days + ' days'}
          </h3>
          <p>{finding.watch}</p>
        </div>
      </section>
      {footer}
      <Observation answers={answers} photo={photo} />
      <References species={speciesById(answers.species)} list={finding.references} />
    </>
  )
}
export function SavePlan({
  draft,
  finding,
  done,
  onClose,
  onSaved,
}: {
  draft: Draft
  finding: Finding
  done: string[]
  onClose: () => void
  onSaved: (p: Plant) => void
}) {
  const { garden, save, today, busy } = useApp()
  const [target, setTarget] = useState(draft.plant || '')
  const existing = garden.plants.find(p => p.id === target)
  const p = speciesById(draft.answers.species)
  const suggestion =
    !draft.confirmedPlant && p.id === 'other' && draft.report?.guess
      ? speciesById(guideFor(draft.report.guess))
      : undefined
  const candidate = suggestion ?? p
  const [useCorrection, setCorrection] = useState(!!draft.confirmedPlant)
  const pickSpecies = (id: string, corrected = useCorrection) => {
    if (corrected) return candidate.id
    const selected = garden.plants.find(plant => plant.id === id)
    return selected && selected.species !== 'other' ? selected.species : draft.answers.species
  }
  const conflict =
    existing &&
    existing.species !== 'other' &&
    existing.species !== candidate.id &&
    (candidate.id !== 'other' || draft.confirmedPlant)
  const askType = suggestion && (!existing || existing.species === 'other')
  const species = pickSpecies(target)
  const adjusted = species !== draft.answers.species
  const answers = adjusted ? { ...draft.answers, species } : draft.answers
  const plan = adjusted ? diagnose(answers) : finding
  const [revisedChecks, setRevisedChecks] = useState<string[]>([])
  const [name, setName] = useState(
    existing?.name || draft.suggestedName || (p.id === 'other' ? (draft.report ? 'My plant' : '') : p.name),
  )
  const [room, setRoom] = useState(existing?.room || '')
  const [pickedDate, setDate] = useState<string>()
  const date = pickedDate ?? plusDays(today, plan.days)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  async function submit() {
    if (date && (!validDate(date) || date < today)) {
      setError('Choose today or a future date.')
      return
    }
    if (!existing && !name.trim()) {
      setError('Give this plant a name, like “Kitchen plant”.')
      return
    }
    const entry: JournalEntry = {
      id: uid(),
      date: today,
      created: Date.now(),
      actions: [],
      done: adjusted ? revisedChecks : done,
      photo: draft.photo,
      contextPhoto: draft.contextPhoto,
      report: draft.report,
      note: note.trim(),
      answers,
    }
    const plant: Plant = {
      id: existing?.id ?? uid(),
      created: existing?.created ?? Date.now(),
      name: existing
        ? species !== existing.species &&
          species !== 'other' &&
          [speciesById(existing.species).name, 'My plant'].includes(existing.name)
          ? speciesById(species).name
          : existing.name
        : name.trim(),
      room: existing?.room ?? room.trim(),
      species,
      due: date,
      photo: existing?.photo,
      entries: sortEntries([entry, ...(existing?.entries ?? [])]),
    }
    if (
      await save(
        { ...garden, plants: [plant, ...garden.plants.filter(p => p.id !== plant.id)] },
        { text: 'Care plan saved for ' + plant.name },
      )
    ) {
      onSaved(plant)
    }
  }
  return (
    <Dialog title="Save care plan" onClose={onClose}>
      <div className="form">
        {draft.report && garden.plants.length > 0 && !draft.plant && (
          <label>
            Save to
            <select
              value={target}
              onChange={e => {
                const id = e.target.value
                setCorrection(false)
                const next = diagnose({ ...draft.answers, species: pickSpecies(id, false) })
                setRevisedChecks(
                  done.filter(key =>
                    next.steps.some(
                      step =>
                        step.key === key &&
                        finding.steps.some(old => old.key === key && step.detail === old.detail),
                    ),
                  ),
                )
                setTarget(id)
                setError('')
              }}
            >
              <option value="">New plant</option>
              {garden.plants.map(p => (
                <option value={p.id} key={p.id}>
                  {p.name}
                  {p.room ? ' · ' + p.room : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        {existing ? (
          <div className="row plain">
            <Portrait plant={existing} />
            <strong>{existing.name}</strong>
          </div>
        ) : (
          <>
            <label>
              Plant name
              <input
                value={name}
                maxLength={60}
                placeholder="e.g. Kitchen plant"
                onChange={e => {
                  setName(e.target.value)
                  setError('')
                }}
              />
            </label>
            <label>
              Room <span className="optional">Optional</span>
              <input
                value={room}
                maxLength={60}
                placeholder="e.g. Living room"
                onChange={e => setRoom(e.target.value)}
              />
            </label>
          </>
        )}
        {askType && (
          <fieldset className="type-conflict">
            <legend>Does this look like {suggestion.name}?</legend>
            <button
              aria-pressed={useCorrection}
              onClick={() => {
                setCorrection(true)
                if (name === 'My plant') setName(suggestion.name)
              }}
            >
              {useCorrection && <Check size={16} />}Use {suggestion.name}
            </button>
            <button
              aria-pressed={!useCorrection}
              onClick={() => {
                setCorrection(false)
                if (name === suggestion.name) setName('My plant')
              }}
            >
              {!useCorrection && <Check size={16} />}Keep general care
            </button>
          </fieldset>
        )}
        {conflict && (
          <fieldset className="type-conflict">
            <legend>Which type should {existing.name} use?</legend>
            <button aria-pressed={!useCorrection} onClick={() => setCorrection(false)}>
              {!useCorrection && <Check size={16} />}Keep {speciesById(existing.species).name}
            </button>
            <button aria-pressed={useCorrection} onClick={() => setCorrection(true)}>
              {useCorrection && <Check size={16} />}Change to {candidate.name}
            </button>
            <p className="helper">
              {useCorrection
                ? 'The new type updates the profile and this plan. Earlier checkups stay the same.'
                : 'This plan uses the saved plant type.'}
            </p>
          </fieldset>
        )}
        {adjusted && (
          <div className="stack">
            <p className="helper" role="status">
              Plan updated for {speciesById(species).name}. {plan.title}.
            </p>
            <CareSteps finding={plan} done={revisedChecks} onChange={setRevisedChecks} />
          </div>
        )}
        <label>
          Notes <span className="optional">Optional</span>
          <textarea
            rows={2}
            value={note}
            maxLength={4000}
            onChange={e => setNote(e.target.value)}
            placeholder="What changed recently?"
          />
        </label>
        <div>
          <h3>Next check-in</h3>
          <p className="helper">Come back to compare the leaves and soil.</p>
          <DateField
            value={date}
            onChange={s => {
              setDate(s)
              setError('')
            }}
            days={plan.days}
          />
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn full" onClick={() => void submit()} disabled={busy}>
          <Check />
          {busy ? 'Saving…' : existing ? 'Save to journal' : 'Save plant & plan'}
        </button>
      </div>
    </Dialog>
  )
}
function Options<K extends string>({
  title,
  options,
  value,
  change,
  icons,
}: {
  title: string
  options: readonly (readonly [K, string, string])[]
  value: K | undefined
  change: (v: K) => void
  icons: ReactNode[]
}) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="options">
        {options.map(([id, label, copy], i) => (
          <button className="option" aria-pressed={value === id} key={id} onClick={() => change(id)}>
            <span className="option-icon">{icons[i]}</span>
            <span className="grow">
              <strong>{label}</strong>
              <small>{copy}</small>
            </span>
            <span className="radio">{id === value && <span />}</span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}
export function Checkup({ initial, onReset }: { initial: Draft; onReset: () => void }) {
  const { garden, go, scan } = useApp()
  const [progress] = useState(restoreProgress)
  const [draft, setDraft] = useState(progress?.draft ?? initial)
  const [index, setIndex] = useState(progress?.index ?? 0)
  const [done, setDone] = useState<string[]>(progress?.done ?? [])
  const [showPicker, pick] = useState(false),
    [confirm, setConfirm] = useState(false),
    [saving, setSaving] = useState(false)
  const [soilPicked, setSoilPicked] = useState(progress?.soilPicked ?? false),
    [lightPicked, setLightPicked] = useState(progress?.lightPicked ?? false)
  useEffect(() => {
    const data = { draft, index, done, soilPicked, lightPicked }
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify(data))
    } catch {
      try {
        sessionStorage.setItem(sessionKey, JSON.stringify({ ...data, draft: { ...draft, photo: undefined } }))
      } catch {
        clearProgress()
      }
    }
  }, [draft, index, done, soilPicked, lightPicked])
  const a = draft.answers
  const plant = garden.plants.find(p => p.id === draft.plant)
  const species = speciesById(a.species)
  const finding = useMemo(() => diagnose(a), [a])
  function set(part: Partial<Answers>) {
    setDraft(d => ({ ...d, answers: amend(d.answers, part) }))
    setDone([])
  }
  function sign(id: Sign) {
    set({ signs: toggle(a.signs, id) })
  }
  function extra(id: Clue) {
    set({ clues: setClue(a.clues, id) })
  }
  function choose(id: string, p?: Plant) {
    setDraft(d => ({
      ...d,
      plant: p?.id ?? d.plant,
      confirmedPlant: true,
      answers: amend(d.answers, { species: id }),
    }))
    setDone([])
    pick(false)
  }
  function leave() {
    onReset()
    go(draft.origin, true)
  }
  function close() {
    if (a.signs.length || draft.photo || index > 0) setConfirm(true)
    else leave()
  }
  useEffect(() => {
    window.scrollTo(0, 0)
    document.getElementById('step-title')?.focus({ preventScroll: true })
  }, [index])
  const moreInfo: Record<string, string> = {
    through: 'Check toward the bottom with a clean wooden stick. A dry surface can hide moisture below.',
    bark: 'Feel inside the bark or moss near the roots. Moss may stay wet even when the surface looks dry.',
    even: 'Touch the surface, then feel just below it. Lift the pot to check its weight.',
  }
  const next = () => {
    if (index < 3) setIndex(index + 1)
    else setSaving(true)
  }
  return (
    <div className="narrow checkup">
      <header className="flow-head">
        <button
          className="round"
          aria-label="Go back"
          onClick={() => (index === 0 ? close() : setIndex(index - 1))}
        >
          <ArrowLeft />
        </button>
        <div>
          <strong>{index === 3 ? 'Your care plan' : 'Plant checkup'}</strong>
          {index < 3 && <small>Step {index + 1} of 3</small>}
        </div>
        <button className="round" aria-label="Close checkup" onClick={close}>
          <X />
        </button>
      </header>
      {index < 3 && (
        <div className="progress" aria-hidden>
          {[0, 1, 2].map(i => (
            <span key={i} className={i <= index ? 'filled' : ''} />
          ))}
        </div>
      )}
      {index === 0 && (
        <>
          <h1 id="step-title" tabIndex={-1}>
            What do you see?
          </h1>
          <p className="lead">Pick all the changes you’ve noticed.</p>
          <button className="row panel plant-choice" onClick={() => pick(true)}>
            {plant ? (
              <Portrait plant={plant} />
            ) : a.species === 'other' ? (
              <span className="choice-icon">
                <Flower2 />
              </span>
            ) : (
              <Art species={a.species} />
            )}
            <span className="grow">
              <strong>{plant?.name || (a.species === 'other' ? 'Choose a plant' : species.name)}</strong>
              <small>
                {plant
                  ? species.name
                  : a.species === 'other'
                    ? 'Optional · Any houseplant works'
                    : species.latin}
              </small>
            </span>
            <ChevronRight />
          </button>
          <PhotoInput
            label="Check a photo instead"
            onChange={photo => {
              if (photo) scan(photo, plant, a.species)
            }}
          />
          <Signs current={a.signs} pick={sign} all />
        </>
      )}
      {index === 1 && (
        <>
          <h1 id="step-title" tabIndex={-1}>
            Check the growing conditions
          </h1>
          {isSpecialist(species.id) ? (
            <div className="special-note">
              <strong>{species.name} care</strong>
              <p>{species.water}</p>
            </div>
          ) : (
            <>
              <p className="lead">
                {moreInfo[species.waterGroup] ??
                  'Feel an inch or two below the surface near the edge of the pot. Then lift the pot to check its weight.'}
              </p>
              <Options
                title={
                  species.waterGroup === 'bark' ? 'How does the orchid mix feel?' : 'How does the soil feel?'
                }
                options={moisture}
                value={soilPicked ? a.moisture : undefined}
                change={moisture => {
                  setSoilPicked(true)
                  set({ moisture })
                }}
                icons={[<SunDim />, <Leaf />, <Droplets />, <HelpCircle />]}
              />
              <fieldset>
                <legend>Does the pot have drainage holes?</legend>
                <div className="segments">
                  {drainage.map(([id, t]) => (
                    <button key={id} aria-pressed={a.drain === id} onClick={() => set({ drain: id })}>
                      {t}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}
          <Options
            title="How much light does it get?"
            options={lighting}
            value={lightPicked ? a.light : undefined}
            change={light => {
              setLightPicked(true)
              set({ light })
            }}
            icons={[<CloudSun />, <Sun />, <SunDim />, <HelpCircle />]}
          />
          {((!soilPicked && !isSpecialist(species.id)) || !lightPicked) && (
            <p className="helper">You can leave a question open if you’re unsure.</p>
          )}
        </>
      )}
      {index === 2 && (
        <>
          <h1 id="step-title" tabIndex={-1}>
            Any other clues?
          </h1>
          <p className="lead">
            Check the undersides of leaves, the base and the pot. Skip anything you haven’t seen.
          </p>
          {(['On the plant', 'Around the plant'] as const).map((title, i) => (
            <fieldset key={title}>
              <legend>{title}</legend>
              <div className="clues panel list">
                {relevantClues(a)
                  .filter(
                    ([k]) => ['move', 'salt', 'draft', 'recent', 'persistent', 'after'].includes(k) === !!i,
                  )
                  .map(([id, label]) => (
                    <button
                      key={id}
                      role="checkbox"
                      aria-checked={a.clues.includes(id)}
                      onClick={() => extra(id)}
                    >
                      <span>{label}</span>
                      <span className="checkbox">
                        {a.clues.includes(id) && <Check strokeWidth={3} size={17} />}
                      </span>
                    </button>
                  ))}
              </div>
            </fieldset>
          ))}
        </>
      )}
      {index === 3 && (
        <PlanView
          finding={finding}
          done={done}
          onChange={setDone}
          answers={a}
          photo={draft.photo}
          footer={
            <button className="text-btn edit-answer" onClick={() => setIndex(0)}>
              Review my answers
            </button>
          }
        />
      )}
      <div className="sticky-next">
        <button className="btn full" disabled={!a.signs.length} onClick={next}>
          {index === 3
            ? 'Save care plan'
            : index === 2
              ? 'See my care plan'
              : index === 0 && !a.signs.length
                ? 'Select a symptom'
                : index === 0
                  ? 'Continue · ' + a.signs.length + ' selected'
                  : 'Continue'}
        </button>
      </div>
      {showPicker && (
        <PlantPicker
          selected={a.species}
          active={plant?.id}
          onPick={id => choose(id)}
          onSaved={p => choose(p.species, p)}
          onClose={() => pick(false)}
        />
      )}
      {confirm && (
        <Confirm
          title="Leave this checkup?"
          text="Your answers and photo haven’t been saved to a plant."
          accept="Leave checkup"
          destructive
          close={() => setConfirm(false)}
          onAccept={leave}
        />
      )}
      {saving && (
        <SavePlan
          draft={draft}
          done={done}
          finding={finding}
          onClose={() => setSaving(false)}
          onSaved={p => {
            onReset()
            go('plant/' + p.id, true)
          }}
        />
      )}
    </div>
  )
}
