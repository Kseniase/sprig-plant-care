import { useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Columns2, Plus, SlidersHorizontal } from 'lucide-react'
import { traits, type PlantLabel } from './botany.ts'
import { type Answers, type Clue, type Sign, clues, signName } from './garden.ts'
import { confirmed, insectClues, reviewMark, setClue, toggleSign } from './evidence.ts'
import { Specimen } from './ui.tsx'
import { displayLabel, guideFor, type PhotoReport, type VisualSign } from './vision.ts'
import { visualTitle } from './PhotoTools.tsx'
import { isSpecialist } from './identity.ts'

export function MatchRows({
  names,
  choose,
  current,
  photo,
  whole,
}: {
  photo: string
  whole?: string
  names: PlantLabel[]
  choose: (name: PlantLabel) => void
  current: string
}) {
  const [index, select] = useState(0)
  const [compare, show] = useState(false)
  const [detail, zoom] = useState(false)
  const label = names[index]
  const name = displayLabel(label)
  return (
    <section className="suggestions">
      <div className="compare-title">
        <h3 className="mini-head">From your photo</h3>
        <button className="text-btn" aria-pressed={compare} onClick={() => show(!compare)}>
          <Columns2 size={16} />
          {compare ? 'Show list' : 'Side by side'}
        </button>
      </div>
      {compare ? (
        <div className="match-compare">
          <div className="compare-photos">
            <figure>
              <img src={whole && !detail ? whole : photo} alt="Your plant" />
              <figcaption>
                {whole ? (
                  <button className="text-btn" onClick={() => zoom(!detail)}>
                    {detail ? 'Show plant' : 'Show leaf'}
                  </button>
                ) : (
                  'Your photo'
                )}
              </figcaption>
            </figure>
            <figure>
              <Specimen label={label} alt={traits[label].latin} fallback={<span>Shape guide below</span>} />
              <figcaption>Reference</figcaption>
            </figure>
          </div>
          <div className="compare-browse">
            {names.length > 1 && (
              <button
                aria-label="Previous match"
                onClick={() => select((index + names.length - 1) % names.length)}
              >
                <ChevronLeft size={20} />
              </button>
            )}
            <div aria-live="polite">
              <strong>{name}</strong>
              <em>{traits[label].latin}</em>
              {names.length > 1 && (
                <small>
                  {index + 1} of {names.length}
                </small>
              )}
            </div>
            {names.length > 1 && (
              <button aria-label="Next match" onClick={() => select((index + 1) % names.length)}>
                <ChevronRight size={20} />
              </button>
            )}
          </div>
          <p>{traits[label].shape}</p>
          <button className="btn full" onClick={() => choose(label)}>
            <Check size={18} />
            Use {name}
          </button>
        </div>
      ) : (
        <>
          <p>Compare the leaves and stems. Tap the closest match.</p>
          <div className="match-rows">
            {names.map(name => (
              <button className="match-row" key={name} onClick={() => choose(name)}>
                <span className="specimen">
                  <Specimen label={name} alt={traits[name].latin} />
                </span>
                <span className="grow">
                  <strong>{displayLabel(name)}</strong>
                  {traits[name].latin !== displayLabel(name) && <em>{traits[name].latin}</em>}
                  <span>{traits[name].shape}</span>
                </span>
                {current === guideFor(name) ? <Check /> : <ChevronRight />}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

type Change = { answers: Answers; set: (v: Partial<Answers>) => void }
type Decision = Clue | 'ignore'
const choices: Record<VisualSign, [Decision, string][]> = {
  yellow: [
    ['aged', 'One older leaf'],
    ['many', 'Several leaves'],
    ['young', 'New leaves pale between green veins'],
    ['ignore', 'Normal pattern'],
  ],
  brown: [
    ['crisp', 'Crisp tips or edges'],
    ['stable', 'Dry, unchanged patch'],
    ['spread', 'Wet or spreading'],
    ['bleach', 'Sun-facing patch'],
    ['ignore', 'Normal color'],
  ],
  spots: [
    ['powder', 'New white powder'],
    ['spread', 'Wet or spreading'],
    ['stable', 'Dry and unchanged'],
    ['bleach', 'Sun-facing patch'],
    ['ignore', 'Normal markings'],
  ],
}
const prompts = {
  yellow: 'Which leaves are turning yellow?',
  brown: 'What is the brown area like?',
  spots: 'What does the patch look like?',
}
function CheckMark({ answers: a, set, sign }: { sign: VisualSign } & Change) {
  const [expanded, expand] = useState(false)
  const options = choices[sign]
  const pending = a.unconfirmed?.includes(sign)
  const ignored = !a.signs.includes(sign)
  const picked: Decision | undefined = ignored
    ? 'ignore'
    : pending
      ? undefined
      : (a.markClues?.[sign] ??
        options.find(
          ([k]) => k !== 'ignore' && a.clues.includes(k) && !Object.values(a.markClues ?? {}).includes(k),
        )?.[0])
  if (picked && !expanded)
    return (
      <button className="answered" onClick={() => expand(true)}>
        <Check size={17} />
        <span>
          {visualTitle[sign]} · {ignored ? 'Ignored' : options.find(([k]) => picked === k)?.[1]}
        </span>
        <span>Change</span>
      </button>
    )
  return (
    <fieldset className="follow-up">
      <legend>{prompts[sign]}</legend>
      <div className="responses">
        {options.map(([key, label]) => (
          <button
            key={key}
            className="chip"
            aria-pressed={picked === key}
            onClick={() => {
              set(reviewMark(a, sign, key))
              expand(false)
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
function ClueChoices({ answers: a, set, keys, title }: { keys: Clue[]; title: string } & Change) {
  return (
    <fieldset className="follow-up">
      <legend>{title}</legend>
      <div className="responses">
        {keys.map(key => {
          const checked = a.clues.includes(key)
          return (
            <button
              key={key}
              className="chip"
              aria-pressed={checked}
              onClick={() => set({ clues: setClue(a.clues, key) })}
            >
              {checked && <Check size={15} />}
              {clues.find(x => x[0] === key)?.[1]}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
export function ReviewChanges({
  answers: a,
  set,
  report,
  edit,
}: { report: PhotoReport; edit: () => void } & Change) {
  const marks = report.marks.map(m => m.sign)
  const checks = [
    ...new Set([
      ...marks,
      ...a.signs.filter((s): s is VisualSign => s === 'brown' || s === 'spots' || s === 'yellow'),
    ]),
  ]
  const extras: Sign[] = checks.length
    ? ['droop', 'pests', 'soft']
    : ['yellow', 'brown', 'spots', 'droop', 'curl', 'pests', 'drop', 'soft']
  const verified = confirmed(a)
  return (
    <div className="check-marks">
      {checks.map(key => (
        <CheckMark key={key} answers={a} set={set} sign={key} />
      ))}
      <fieldset className="follow-up additions">
        <legend>{checks.length ? 'Anything else?' : 'What has changed?'}</legend>
        <div className="responses">
          {extras.map(key => {
            const active = verified.includes(key)
            return (
              <button
                className="chip"
                key={key}
                aria-pressed={active}
                onClick={() => set(toggleSign(a, key))}
              >
                {active ? <Check size={15} /> : <Plus size={15} />}
                {signName(key)}
              </button>
            )
          })}
        </div>
      </fieldset>
      {verified.includes('pests') && (
        <ClueChoices answers={a} set={set} keys={insectClues} title="What can you see up close?" />
      )}
      <button className="text-btn refine-conditions" onClick={edit}>
        <SlidersHorizontal size={17} /> Edit symptoms & conditions
      </button>
    </div>
  )
}
export function SoilDetails({ answers: a, set }: Change) {
  if (isSpecialist(a.species)) return null
  const keys: Clue[] = []
  if (a.moisture === 'wet') {
    if (a.drain !== 'no') keys.push('recent')
    keys.push('persistent')
  }
  if (a.moisture === 'dry') keys.push('shrivel')
  if (a.signs.includes('droop') && a.moisture !== 'dry') keys.push('after')
  if (!keys.length) return null
  return (
    <div className="soil-details">
      <ClueChoices
        answers={a}
        set={set}
        keys={keys}
        title={a.moisture === 'wet' ? 'How long has it been wet?' : 'Does this fit too?'}
      />
      {a.moisture === 'wet' && (
        <button
          className="chip"
          aria-pressed={a.drain === 'no'}
          onClick={() => set({ drain: a.drain === 'no' ? 'unsure' : 'no' })}
        >
          {a.drain === 'no' && <Check size={15} />}No drainage hole
        </button>
      )}
    </div>
  )
}
