import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  Check,
  ChevronRight,
  Camera,
  ImagePlus,
  Leaf,
  LoaderCircle,
  Save,
  ScanLine,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import {
  type Answers,
  type Sign,
  emptyAnswers,
  clues,
  lighting,
  drainage,
  signName,
  speciesById,
} from './garden.ts'
import { isSpecialist } from './identity.ts'
import { diagnose } from './diagnose.ts'
import { type Plant, latestPhoto } from './store.ts'
import { Dialog, PlantPicker, Signs, useApp } from './ui.tsx'
import { PlanView, SavePlan, type Draft } from './Checkup.tsx'
import { CameraButtons, PhotoMap, markDetail } from './PhotoTools.tsx'
import { analyzePhoto, preparePhoto, type PhotoStep } from './scan.ts'
import {
  validReport,
  displayLabel,
  guideFor,
  type PhotoReport,
  type PictureIssue,
  type PlantLabel,
} from './vision.ts'

export interface ScanStart {
  source?: File | string
  plant?: string
  species?: string
  origin: string
  stamp?: number
}
type ResultDraft = Draft & {
  photo: string
  report: PhotoReport
  sample: boolean
  done: string[]
  selected?: PlantLabel
}
const current = 'sprig:photo:2'
export function clearPhoto() {
  try {
    sessionStorage.removeItem(current)
  } catch {
    /* Private storage may be unavailable. */
  }
}
function resume(): ResultDraft | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(current) || 'null')
    if (
      value?.photo?.startsWith('data:image/jpeg;base64,') &&
      validReport(value.report) &&
      Array.isArray(value.answers?.signs) &&
      Array.isArray(value.done)
    )
      return value
  } catch {
    clearPhoto()
  }
}
const feedback: Record<PictureIssue, [string, string]> = {
  small: ['Try a larger photo', 'Use the original image, with a leaf filling the center of the frame.'],
  dark: [
    'The leaves are hard to see',
    'Move near a bright window and take another photo with the light behind you.',
  ],
  bright: [
    'The photo is too bright',
    'Step out of direct sun and tap the leaf to set the exposure before taking the photo.',
  ],
  blur: [
    'Try a sharper photo',
    'Hold the phone steady and tap a leaf to focus. Keep a little distance so the camera can focus.',
  ],
  empty: [
    'I can’t see a plant clearly',
    'Center one plant or leaf in daylight, with a little of its surroundings in view.',
  ],
  distant: [
    'Move a little closer',
    'Fill most of the frame with leaves. Include the area that worries you and some nearby green growth.',
  ],
}
const stages: Record<PhotoStep, string> = {
  opening: 'Opening your photo…',
  loading: 'Loading the plant model…',
  examining: 'Looking at the leaves…',
  mapping: 'Marking visible changes…',
}
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v])
function PhotoDetails({
  answers,
  onChange,
  close,
}: {
  answers: Answers
  onChange: (answers: Answers) => void
  close: () => void
}) {
  const [draft, setDraft] = useState(answers)
  return (
    <Dialog onClose={close} title="Refine the checkup" wide>
      <div className="amend-form">
        <h3>What’s changed?</h3>
        <p>Tap to add a change or remove a mark that’s normal for your plant.</p>
        <Signs
          current={draft.signs}
          all
          pick={sign => setDraft({ ...draft, signs: toggle(draft.signs, sign) })}
        />
        <label>
          How much light does it get?
          <select
            value={draft.light}
            onChange={e => setDraft({ ...draft, light: e.target.value as Answers['light'] })}
          >
            {lighting.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Does the pot have drainage holes?
          <select
            value={draft.drain}
            onChange={e => setDraft({ ...draft, drain: e.target.value as Answers['drain'] })}
          >
            {drainage.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <h3>Other clues</h3>
        <div className="amend-chips">
          {clues.map(([key, copy]) => (
            <button
              key={key}
              className="chip"
              aria-pressed={draft.clues.includes(key)}
              onClick={() => setDraft({ ...draft, clues: toggle(draft.clues, key) })}
            >
              {draft.clues.includes(key) && <Check size={15} />}
              {copy}
            </button>
          ))}
        </div>
        <div className="amend-save">
          <button
            className="btn full"
            onClick={() => {
              onChange(draft)
              close()
            }}
          >
            Update care plan
          </button>
        </div>
      </div>
    </Dialog>
  )
}
function WaterQuestion({ answers, set }: { answers: Answers; set: (v: Partial<Answers>) => void }) {
  const p = speciesById(answers.species)
  if (isSpecialist(p.id))
    return (
      <div className="special-note">
        <strong>{p.name} care</strong>
        <p>{p.water}</p>
      </div>
    )
  const options: [Answers['moisture'], string][] = [
    ['dry', 'Dry'],
    ['damp', 'Damp'],
    ['wet', 'Wet'],
    ['unsure', 'Not sure'],
  ]
  const tips = {
    bark: 'Feel inside the bark or moss near the roots.',
    through: 'Check near the bottom of the pot. The surface can dry first.',
    even: 'Feel just under the surface and lift the pot.',
    partial: 'Feel an inch or two down, near the edge of the pot.',
    general: 'Feel an inch or two down, near the edge of the pot.',
  }
  return (
    <fieldset className="water-choice">
      <legend>{p.waterGroup === 'bark' ? 'How does the orchid mix feel?' : 'How does the soil feel?'}</legend>
      <p>{tips[p.waterGroup]}</p>
      <div>
        {options.map(([id, label]) => (
          <button key={id} aria-pressed={answers.moisture === id} onClick={() => set({ moisture: id })}>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
function assessment(answers: Answers, report: PhotoReport) {
  const marks = report.marks.filter(m => answers.signs.includes(m.sign))
  const extra = answers.signs.filter(s => !marks.some(m => m.sign === s))
  const has = (sign: Sign) => marks.some(m => m.sign === sign)
  if (!marks.length)
    return extra.length
      ? [
          extra.map(signName).join(' · '),
          'Your plan uses the changes you selected and the growing conditions below.',
        ]
      : report.marks.length
        ? ['No marks selected', 'You can add a symptom if your plant is drooping, curling or losing leaves.']
        : [
            'No clear discoloration',
            'I couldn’t pick out a distinct yellow patch, brown edge or dark spot. Check the leaf undersides and add any changes in shape or growth.',
          ]
  const title = has('yellow')
    ? has('spots')
      ? 'Yellowing and spots'
      : has('brown')
        ? 'Yellow and brown areas'
        : 'Yellowing leaves'
    : has('spots')
      ? has('brown')
        ? 'Spots and browning'
        : 'Dark leaf spots'
      : 'Brown leaf areas'
  let copy = markDetail(marks[0])
  if (has('yellow') && marks.length === 1)
    copy =
      'One older leaf can yellow naturally. If several leaves are changing, check moisture and drainage first.'
  if (marks.length > 1)
    copy = has('spots')
      ? 'Look closely at the darker marks. Are they dry and stable, or wet and spreading? Check a nearby leaf for new marks.'
      : 'The leaves show both yellowing and browning. Check whether the edges are crisp and whether the soil stays wet.'
  return [title, copy]
}
function Analysis({
  draft,
  update,
  retake,
  saved,
}: {
  draft: ResultDraft
  update: (next: ResultDraft) => void
  retake: () => void
  saved: (p: Plant) => void
}) {
  const { garden } = useApp()
  const [panel, open] = useState<'refine' | 'plant' | 'save'>()
  const plan = useRef<HTMLDivElement>(null)
  const [below, setBelow] = useState(false)
  useEffect(() => {
    const check = () =>
      setBelow(
        !!plan.current &&
          window.innerWidth < 860 &&
          plan.current.getBoundingClientRect().top > window.innerHeight * 0.46,
      )
    check()
    const resized = new ResizeObserver(check)
    if (plan.current?.parentElement) resized.observe(plan.current.parentElement)
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      resized.disconnect()
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [])
  const a = draft.answers,
    report = draft.report
  const plant = garden.plants.find(p => p.id === draft.plant)
  const species = speciesById(a.species)
  const selected =
    plant?.name ||
    (draft.selected ? displayLabel(draft.selected) : a.species === 'other' ? 'Choose a plant' : species.name)
  const [title, description] = assessment(a, report)
  const finding = useMemo(() => diagnose(a), [a])
  function change(part: Partial<Answers>) {
    update({ ...draft, answers: { ...a, ...part }, done: [] })
  }
  function choose(id: string, p?: Plant, label?: PlantLabel) {
    update({
      ...draft,
      plant: p?.id,
      answers: { ...a, species: id },
      done: [],
      suggestedName: label ? displayLabel(label) : undefined,
      selected: label,
    })
    open(undefined)
  }
  const names = report.matches
  const inPicture = report.marks.map(m => m.sign)
  const more = a.signs.filter(sign => !inPicture.some(s => s === sign))
  return (
    <>
      <div className="scan-grid">
        <div className="scan-visual">
          <PhotoMap
            key={draft.photo.slice(-50)}
            photo={draft.photo}
            report={draft.report}
            signs={a.signs}
            remove={sign => change({ signs: a.signs.filter(x => x !== sign) })}
          />
          <button className="identified row" onClick={() => open('plant')}>
            <span className="round pale">
              <Leaf size={20} />
            </span>
            <span className="grow">
              <small>
                {plant
                  ? 'My plant'
                  : draft.selected && draft.selected === report.guess
                    ? 'Possible match'
                    : a.species === 'other' && !draft.selected
                      ? 'Plant type unknown'
                      : 'Plant type'}
              </small>
              <strong>{selected}</strong>
            </span>
            <span className="change-name">{selected === 'Choose a plant' ? 'Optional' : 'Change'}</span>
            <ChevronRight />
          </button>
          <div className="photo-summary">
            <h1>{title}</h1>
            <p>{description}</p>
            {more.length > 0 && report.marks.some(m => a.signs.includes(m.sign)) && (
              <p className="extra-signs">Also selected · {more.map(signName).join(', ')}</p>
            )}
            <button className="text-btn" onClick={() => open('refine')}>
              <SlidersHorizontal size={17} />
              Edit symptoms & conditions
            </button>
          </div>
          <WaterQuestion answers={a} set={change} />
          <div className="visually-hidden" role="status" aria-live="polite">
            {finding.title}. {finding.steps[0].title}.
          </div>
        </div>
        <div className="scan-plan" ref={plan} tabIndex={-1}>
          <PlanView
            fromPhoto
            finding={finding}
            answers={a}
            done={draft.done}
            onChange={done => update({ ...draft, done })}
          />
          <button className="text-btn full retry-secondary" onClick={retake}>
            <Camera size={18} />
            Check another photo
          </button>
        </div>
      </div>
      <div className={'photo-save' + (below ? ' jump' : '')}>
        <button
          className={'btn full save-button' + (below ? ' soft' : '')}
          aria-label="Save care plan"
          onClick={() => open('save')}
        >
          <Save />
          {below ? 'Save' : 'Save care plan'}
        </button>
        {below && (
          <button
            className="btn see-plan"
            onClick={() => {
              plan.current?.focus({ preventScroll: true })
              plan.current?.scrollIntoView({
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
                block: 'start',
              })
            }}
          >
            See care plan <ArrowDown />
          </button>
        )}
      </div>
      {panel === 'plant' && (
        <PlantPicker
          selected={a.species}
          active={plant?.id}
          onClose={() => open(undefined)}
          onSaved={p => choose(p.species, p)}
          onPick={id => choose(id)}
          suggestions={
            names.length ? (
              <>
                <h3 className="mini-head">From this photo</h3>
                <div className="list">
                  {names.map(name => (
                    <button
                      key={name}
                      className="row"
                      onClick={() => choose(guideFor(name), undefined, name)}
                    >
                      <Leaf size={19} />
                      <strong className="grow">{displayLabel(name)}</strong>
                      {draft.selected === name ? <Check /> : <ChevronRight />}
                    </button>
                  ))}
                </div>
              </>
            ) : undefined
          }
        />
      )}
      {panel === 'refine' && <PhotoDetails answers={a} onChange={change} close={() => open(undefined)} />}
      {panel === 'save' && (
        <SavePlan
          draft={draft}
          finding={finding}
          done={draft.done}
          onClose={() => open(undefined)}
          onSaved={saved}
        />
      )}
    </>
  )
}
export function PhotoCheck({ initial, reset }: { initial: ScanStart; reset: () => void }) {
  const { go, garden, scan, start } = useApp()
  const [result, setResult] = useState<ResultDraft | undefined>(() => resume())
  const [preview, setPreview] = useState<string>()
  const [trouble, setTrouble] = useState<[string, string]>()
  const [stage, setStage] = useState<PhotoStep>('opening')
  const [replace, setReplace] = useState(false)
  const [retry, repeat] = useState(0)
  const plant = garden.plants.find(p => p.id === (result ? result.plant : initial.plant))
  const profile = plant && latestPhoto(plant)
  const photo = initial.source
  const origin = result?.origin || initial.origin
  const back = () => {
    reset()
    go(origin === 'scan' ? 'home' : origin, true)
  }
  const newPhoto = (file: File | string) =>
    scan(file, plant, plant?.species ?? (initial.species === 'other' ? undefined : initial.species))
  const [already] = useState(!!result)
  useEffect(() => {
    if (!photo || already) return
    const controller = new AbortController()
    const signal = controller.signal
    async function analyze() {
      setTrouble(undefined)
      setStage('opening')
      try {
        const src = await preparePhoto(photo!)
        if (signal.aborted) return
        setPreview(src)
        const analysis = await analyzePhoto(src, setStage, signal)
        if (signal.aborted) return
        if (analysis.ok === false) {
          setTrouble(feedback[analysis.reason])
          return
        }
        const r = analysis.report
        const selected = !initial.species || initial.species === 'other' ? r.guess : undefined
        const species = initial.species && initial.species !== 'other' ? initial.species : guideFor(selected)
        setResult({
          photo: src,
          report: r,
          done: [],
          plant: initial.plant,
          origin: initial.origin,
          sample: photo === 'sample',
          answers: { ...emptyAnswers(), signs: r.marks.map(m => m.sign), species },
          selected,
          suggestedName: selected ? displayLabel(selected) : undefined,
        })
      } catch (error) {
        if (!signal.aborted) {
          const opening =
            error instanceof Error &&
            /choose|photo|MB|JPEG|example|smaller/i.test(error.message) &&
            !error.message.includes('photo tools')
          setTrouble(
            opening
              ? ['Try another photo', error.message]
              : [
                  'Photo tools couldn’t load',
                  'Connect to the internet once to load the plant model, then try again. Your photo stays on this device.',
                ],
          )
        }
      }
    }
    void analyze()
    return () => controller.abort()
  }, [photo, already, initial, retry])
  useEffect(() => {
    if (result)
      try {
        sessionStorage.setItem(current, JSON.stringify(result))
      } catch {
        clearPhoto()
      }
  }, [result])
  const busy = !!photo && !trouble && !result
  const manual = () => {
    clearPhoto()
    start(plant, undefined, initial.species)
  }
  return (
    <div className={'photo-screen ' + (result ? 'reviewing' : 'narrow')}>
      <header className="scan-head">
        <button className="round" aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <strong>
          {result?.sample ? 'Sample photo' : result ? 'Photo check' : plant?.name || 'Photo check'}
        </strong>
        {result ? (
          <button className="text-btn" onClick={() => setReplace(true)}>
            <ImagePlus size={18} />
            New photo
          </button>
        ) : (
          <button className="round" aria-label="Close photo check" onClick={back}>
            <X />
          </button>
        )}
      </header>
      {busy && (
        <section className="analyzing" role="status">
          {preview ? (
            <div className="working-shot">
              <img src={preview} alt="Plant photo in progress" />
              <span />
            </div>
          ) : (
            <ScanLine size={52} />
          )}
          <h1>
            <LoaderCircle className="spin" size={25} />
            {stages[stage]}
          </h1>
          <p>
            {stage === 'loading'
              ? 'The first check downloads the model to this device.'
              : 'Your photo stays on this device.'}
          </p>
        </section>
      )}
      {!result && !busy && (
        <section className="scan-picker">
          {preview && trouble ? (
            <img className="problem-photo" src={preview} alt="Photo to retake" />
          ) : (
            <div className="picker-art">
              <ScanLine />
            </div>
          )}
          <h1>{trouble?.[0] || 'Show me the leaves'}</h1>
          <p>
            {trouble?.[1] || 'Use daylight and fill the frame with the affected leaf and some nearby growth.'}
          </p>
          {trouble?.[0] === 'Photo tools couldn’t load' && (
            <button className="btn full retry-model" onClick={() => repeat(v => v + 1)}>
              Try again
            </button>
          )}
          <CameraButtons pick={newPhoto} retake={!!trouble} />
          {profile && (
            <button className="row use-profile panel" onClick={() => newPhoto(profile)}>
              <img src={profile} alt="" />
              <strong className="grow">Check saved photo</strong>
              <ChevronRight />
            </button>
          )}
          {!plant && !trouble && (
            <button className="text-btn" onClick={() => newPhoto('sample')}>
              <ScanLine size={17} />
              Try the sample photo
            </button>
          )}
          <button className="text-btn full" onClick={manual}>
            Check symptoms without a photo
          </button>
        </section>
      )}
      {result && (
        <Analysis
          draft={result}
          update={setResult}
          retake={() => setReplace(true)}
          saved={p => {
            reset()
            go('plant/' + p.id, true)
          }}
        />
      )}
      {replace && (
        <Dialog title="Check another photo" onClose={() => setReplace(false)}>
          <p>Choose a new photo to replace this checkup. Saved entries stay in your journal.</p>
          <CameraButtons pick={newPhoto} />
        </Dialog>
      )}
    </div>
  )
}
