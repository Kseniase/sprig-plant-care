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
  X,
} from 'lucide-react'
import { type Answers, type Sign, emptyAnswers, lighting, drainage, signName, speciesById } from './garden.ts'
import { compareViews } from './match.ts'
import { isPlantLabel, traits } from './botany.ts'
import { amend, confirmed, relevantClues, reviewMark, setClue, startMarks, toggleSign } from './evidence.ts'
import { MatchRows, ReviewChanges, SoilDetails } from './PhotoReview.tsx'
import { CropPhoto } from './CropPhoto.tsx'
import { AnotherView, type ViewKind, type View } from './AnotherView.tsx'
import { isSpecialist } from './identity.ts'
import { diagnose } from './diagnose.ts'
import { type Plant, latestPhoto, validPhoto, validAnswers } from './store.ts'
import { Dialog, PlantPicker, Signs, Specimen, useApp } from './ui.tsx'
import { PlanView, SavePlan, type Draft } from './Checkup.tsx'
import { CameraButtons, PhotoMap, markDetail, markTitle } from './PhotoTools.tsx'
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
  detailReport?: PhotoReport
  contextReport?: PhotoReport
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
      value?.photo &&
      validPhoto(value.photo) &&
      validReport(value.report) &&
      (!value.selected || isPlantLabel(value.selected)) &&
      (value.contextPhoto === undefined ||
        (validPhoto(value.contextPhoto) &&
          validReport(value.contextReport) &&
          validReport(value.detailReport))) &&
      validAnswers(value.answers, true) &&
      Array.isArray(value.done)
    ) {
      const draft = value as ResultDraft
      // Version 2.0 copied guesses into a draft without recording confirmation.
      // Keep distinct manual selections, saved plants and other observations.
      if (draft.confirmedPlant === undefined) {
        const automatic = !!draft.selected && draft.selected === draft.report.guess
        draft.confirmedPlant = !automatic && draft.answers.species !== 'other'
        if (automatic) {
          draft.answers.species = 'other'
          draft.suggestedName = undefined
          draft.done = []
        }
        draft.answers.unconfirmed = draft.report.marks
          .map(m => m.sign)
          .filter(
            sign =>
              draft.answers.signs.includes(sign) &&
              !(sign === 'yellow'
                ? draft.answers.clues.includes('aged')
                : draft.answers.clues.some(key => key === 'spread' || key === 'bleach')),
          )
      }
      return draft
    }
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
        <p>Choose the changes you can confirm. You can ignore a photo mark from the checkup.</p>
        <Signs current={confirmed(draft)} all pick={sign => setDraft(toggleSign(draft, sign))} />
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
            onChange={e => setDraft(amend(draft, { drain: e.target.value as Answers['drain'] }))}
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
          {relevantClues({ ...draft, signs: confirmed(draft) }).map(([key, copy]) => (
            <button
              key={key}
              className="chip"
              aria-pressed={draft.clues.includes(key)}
              onClick={() => setDraft(amend(draft, { clues: setClue(draft.clues, key) }))}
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
  if (marks.length === 1 && ['pale', 'texture'].includes(marks[0].pattern)) {
    return [markTitle(marks[0]), markDetail(marks[0])]
  }
  if (answers.unconfirmed?.length && marks.length) {
    const parts = [
      has('yellow') ? 'yellow' : '',
      has('brown') ? 'brown' : '',
      has('spots') ? 'dark' : '',
    ].filter(Boolean)
    const colors = parts.length === 3 ? 'Several' : parts.join(' and ') || 'Colored'
    return [
      colors[0].toUpperCase() + colors.slice(1) + ' areas',
      'Check the marked area against a healthy leaf. Your answers below update the care plan.',
    ]
  }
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
            'Check the undersides and the base, or add a close-up of the area that worries you.',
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
    copy = answers.clues.includes('many')
      ? 'Several leaves have changed. Check how the mix feels below the surface and whether the pot drains.'
      : answers.clues.includes('young')
        ? 'Compare the newest fully open leaf with a mature leaf. Check whether the veins are still green.'
        : answers.clues.includes('aged')
          ? 'Look for healthy new growth above the fading leaf. Check again if yellowing spreads.'
          : 'One older leaf can yellow naturally. If several leaves are changing, check moisture and drainage first.'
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
  const [panel, open] = useState<'refine' | 'plant' | 'save' | 'view'>()
  const [cropping, crop] = useState<ViewKind>()
  const [beforeCrop, restore] = useState<ResultDraft>()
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
  const selected = draft.selected
    ? displayLabel(draft.selected)
    : a.species === 'other'
      ? draft.confirmedPlant
        ? 'Other or unknown'
        : 'Choose a plant'
      : species.name
  const [title, description] = assessment(a, report)
  const finding = useMemo(() => diagnose(a), [a])
  function change(part: Partial<Answers>) {
    update({ ...draft, answers: amend(a, part), done: [] })
  }
  function choose(id: string, p?: Plant, label?: PlantLabel) {
    update({
      ...draft,
      plant: p?.id ?? draft.plant,
      confirmedPlant: true,
      answers: amend(a, { species: id }),
      done: [],
      suggestedName: label ? displayLabel(label) : undefined,
      selected: label,
    })
    open(undefined)
  }
  function addView(kind: ViewKind, incoming: View) {
    const leaf = kind === 'leaf' ? incoming : { photo: draft.photo, report: draft.detailReport ?? report }
    const whole =
      kind === 'whole'
        ? incoming
        : { photo: draft.contextPhoto ?? draft.photo, report: draft.contextReport ?? report }
    const combined = compareViews(leaf.report, whole.report)
    const choice = draft.confirmedPlant ? draft.selected : combined.guess
    const answers = startMarks(a, leaf.report.marks, kind === 'leaf' && !cropping ? [] : report.marks)
    update({
      ...draft,
      report: combined,
      photo: leaf.photo,
      detailReport: leaf.report,
      contextPhoto: whole.photo,
      contextReport: whole.report,
      answers: { ...answers, species: draft.confirmedPlant ? a.species : 'other' },
      done: [],
      selected: choice,
      suggestedName: draft.confirmedPlant ? draft.suggestedName : undefined,
    })
    open(undefined)
  }
  function refocus(view: View) {
    restore(draft)
    if (draft.contextPhoto && cropping) addView(cropping, view)
    else {
      const selected = draft.confirmedPlant ? draft.selected : view.report.guess
      const next = startMarks(a, view.report.marks, report.marks)
      update({
        ...draft,
        ...view,
        selected,
        done: [],
        suggestedName: draft.confirmedPlant ? draft.suggestedName : undefined,
        answers: { ...next, species: draft.confirmedPlant ? a.species : 'other' },
      })
    }
    crop(undefined)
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
            contextPhoto={draft.contextPhoto}
            crop={crop}
            report={draft.report}
            signs={a.signs}
            remove={sign => change(reviewMark(a, sign, 'ignore'))}
          />
          {beforeCrop && (
            <button
              className="text-btn restore-crop"
              onClick={() => {
                const original = beforeCrop
                const edited = startMarks(a, original.report.marks, report.marks)
                update({
                  ...original,
                  answers: { ...edited, species: a.species },
                  plant: draft.plant,
                  confirmedPlant: draft.confirmedPlant,
                  done: [],
                  selected: draft.confirmedPlant ? draft.selected : original.selected,
                  suggestedName: draft.suggestedName,
                })
                restore(undefined)
              }}
            >
              Undo crop
            </button>
          )}
          <div className="identity-block">
            <button className="identified row" onClick={() => open('plant')}>
              {species.label ? (
                <span className="specimen">
                  <Specimen label={species.label} />
                </span>
              ) : names.length && !draft.confirmedPlant ? (
                <span className="specimen">
                  <Specimen label={names[0]} />
                </span>
              ) : (
                <span className="round pale">
                  <Leaf size={20} />
                </span>
              )}
              <span className="grow">
                <small>
                  {plant
                    ? plant.name
                    : draft.confirmedPlant
                      ? 'Your choice'
                      : draft.selected
                        ? 'Possible match · confirm for care'
                        : names.length
                          ? 'A few possibilities'
                          : 'Plant type unknown'}
                </small>
                <strong>
                  {a.species === 'other' && names.length > 0 && !draft.confirmedPlant && !draft.selected
                    ? 'Compare ' + names.length + (names.length === 1 ? ' match' : ' matches')
                    : selected}
                </strong>
                {a.species === 'other' && !!names.length && !draft.confirmedPlant && !draft.selected && (
                  <small>{names.map(name => displayLabel(name)).join(' · ')}</small>
                )}
              </span>
              {(a.species !== 'other' || draft.selected) && (
                <span className="change-name">
                  {names.length > 1 && !draft.confirmedPlant ? 'Compare' : 'Change'}
                </span>
              )}
              <ChevronRight size={18} />
            </button>
            {draft.selected && !draft.confirmedPlant && (
              <p className="trait">{traits[draft.selected].shape}</p>
            )}
            {report.pairing && (!draft.confirmedPlant || report.pairing === 'different') && (
              <p className="pair-note" role="status">
                {report.pairing === 'different'
                  ? draft.confirmedPlant
                    ? 'The two photos suggest different plants. Your plan keeps the type you chose.'
                    : 'The two photos suggest different plants. Compare the matches before choosing.'
                  : report.pairing === 'agree'
                    ? 'Both views point to the same plant.'
                    : report.pairing === 'whole'
                      ? 'The whole plant helps with the name. Check the leaf detail for marks.'
                      : 'The whole plant was hard to identify. Compare the leaf detail with the guide.'}
              </p>
            )}
            {plant && report.guess && guideFor(report.guess) !== a.species && !draft.selected && (
              <p className="pair-note">
                The photo suggests {displayLabel(report.guess)}. Tap the plant name to check it against the
                saved type.
              </p>
            )}
            <div className="review-actions">
              {draft.selected && !draft.confirmedPlant && (
                <button
                  className="text-btn"
                  onClick={() => choose(guideFor(draft.selected), undefined, draft.selected)}
                >
                  <Leaf size={16} /> Looks right
                </button>
              )}
              <button className="text-btn add-view-button" onClick={() => open('view')}>
                <ImagePlus size={17} />
                {draft.contextPhoto ? 'Replace a view' : 'Add second photo'}
              </button>
            </div>
          </div>
          <div className="photo-summary">
            <h1>{title}</h1>
            <p>{description}</p>
            {more.length > 0 && report.marks.some(m => a.signs.includes(m.sign)) && (
              <p className="extra-signs">Also selected · {more.map(signName).join(', ')}</p>
            )}
          </div>
          <ReviewChanges answers={a} set={change} report={report} edit={() => open('refine')} />
          <WaterQuestion answers={a} set={change} />
          <SoilDetails answers={a} set={change} />
          <div className="visually-hidden" role="status" aria-live="polite">
            {finding.title}. {finding.steps[0].title}.
          </div>
        </div>
        <div className="scan-plan" ref={plan} tabIndex={-1}>
          {a.species === 'other' && !draft.confirmedPlant && names.length > 0 && (
            <button className="care-type" onClick={() => open('plant')}>
              <Leaf size={18} />
              <span>
                <strong>General plant care</strong>
                <small>Choose a match to tailor the plan.</small>
              </span>
              <ChevronRight size={17} />
            </button>
          )}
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
              <MatchRows
                names={names}
                current={a.species}
                photo={draft.photo}
                whole={draft.contextPhoto}
                choose={name => choose(guideFor(name), undefined, name)}
              />
            ) : undefined
          }
        />
      )}
      {cropping && (
        <CropPhoto
          photo={cropping === 'whole' ? draft.contextPhoto! : draft.photo}
          feedback={feedback}
          stages={stages}
          close={() => crop(undefined)}
          apply={refocus}
        />
      )}
      {panel === 'view' && (
        <AnotherView
          initial={
            !draft.contextPhoto && !draft.selected && a.species === 'other' && report.marks.length
              ? 'whole'
              : 'leaf'
          }
          previous={[draft.photo, draft.contextPhoto]}
          add={(kind, view) => {
            restore(undefined)
            addView(kind, view)
          }}
          feedback={feedback}
          stages={stages}
          close={() => open(undefined)}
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
  const [framing, setFraming] = useState(false)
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
        const species = initial.species || 'other'
        setResult({
          photo: src,
          report: r,
          done: [],
          plant: initial.plant,
          origin: initial.origin,
          sample: photo === 'sample',
          answers: startMarks({ ...emptyAnswers(), species }, r.marks),
          confirmedPlant: !!initial.species && initial.species !== 'other',
          selected,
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
          {result?.sample && !result.contextPhoto
            ? 'Sample photo'
            : result
              ? 'Photo check'
              : plant?.name || 'Photo check'}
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
          {preview && trouble && [feedback.empty, feedback.distant].includes(trouble) && (
            <button className="btn full focus-retake" onClick={() => setFraming(true)}>
              <ScanLine /> Focus on one plant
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
      {framing && preview && (
        <CropPhoto
          photo={preview}
          close={() => setFraming(false)}
          feedback={feedback}
          stages={stages}
          apply={({ photo, report }) => {
            const confirmedPlant = !!initial.species && initial.species !== 'other'
            const selected = confirmedPlant ? undefined : report.guess
            setResult({
              photo,
              report,
              selected,
              confirmedPlant,
              plant: initial.plant,
              done: [],
              origin: initial.origin,
              sample: false,
              answers: startMarks(
                { ...emptyAnswers(), species: confirmedPlant ? initial.species! : 'other' },
                report.marks,
              ),
              suggestedName: undefined,
            })
            setFraming(false)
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
