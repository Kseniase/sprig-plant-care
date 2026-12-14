import { useState } from 'react'
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  Check,
  ChevronRight,
  Ellipsis,
  HeartPulse,
  NotebookPen,
  Pencil,
  Plus,
  Stethoscope,
  Trash2,
} from 'lucide-react'
import {
  type JournalEntry,
  type Plant,
  activities,
  calendarFile,
  dateLabel,
  localDate,
  dueLabel,
  latestPlan,
  plusDays,
  saveFile,
  sortEntries,
  states,
  uid,
  validDate,
  type Trend,
} from './store.ts'
import { speciesById } from './garden.ts'
import { diagnose } from './diagnose.ts'
import {
  Art,
  Confirm,
  DateField,
  Dialog,
  PageHead,
  PhotoInput,
  PlantPicker,
  Portrait,
  References,
  useApp,
} from './ui.tsx'
import { Basics } from './Home.tsx'
import { PhotoMap } from './PhotoTools.tsx'
import { PlanView } from './Checkup.tsx'

export function PlantForm({ plant, species }: { plant?: Plant; species?: string }) {
  const { garden, go, today, save, busy, scan } = useApp()
  const initial = speciesById(plant?.species ?? species ?? 'other')
  const [id, setId] = useState(initial.id)
  const [room, setRoom] = useState(plant?.room ?? '')
  const [name, setName] = useState(plant?.name ?? (id === 'other' ? '' : initial.name))
  const [photo, setPhoto] = useState(plant?.photo)
  const [date, setDate] = useState(plant ? plant.due : plusDays(today, initial.interval))
  const [custom, setCustom] = useState(false)
  const [picker, setPicker] = useState(false),
    [remove, setRemove] = useState(false)
  const [error, setError] = useState('')
  const p = speciesById(id)
  function pick(next: string) {
    const n = speciesById(next)
    if (!name.trim() || name.trim() === p.name) setName(n.id === 'other' ? '' : n.name)
    if (!plant && !custom) setDate(plusDays(today, n.interval))
    setId(next)
    setPicker(false)
    setError('')
  }
  function back() {
    go(plant ? 'plant/' + plant.id : species ? 'species/' + species : 'plants')
  }
  async function submit(checkPhoto = false) {
    if (!name.trim() && !checkPhoto) {
      setError('Give your plant a name so you can find it again.')
      return
    }
    if (date && (!validDate(date) || (date < today && date !== plant?.due))) {
      setError('Choose today or a future date.')
      return
    }
    const updated: Plant = {
      id: plant?.id || uid(),
      name: name.trim() || (id === 'other' ? 'My plant' : p.name),
      species: id,
      room: room.trim(),
      photo,
      due: date,
      entries: plant?.entries ?? [],
      created: plant?.created ?? Date.now(),
    }
    const next = plant
      ? garden.plants.map(x => (x.id === plant.id ? updated : x))
      : [updated, ...garden.plants]
    if (
      await save({ ...garden, plants: next }, { text: plant ? 'Plant updated' : updated.name + ' added' })
    ) {
      go('plant/' + updated.id, true)
      if (checkPhoto && photo) scan(photo, updated)
    }
  }
  async function destroy() {
    if (!plant) return
    if (
      await save(
        { ...garden, plants: garden.plants.filter(x => x.id !== plant.id) },
        { text: plant.name + ' removed' },
      )
    )
      go('plants', true)
  }
  return (
    <div className="narrow">
      <PageHead title={plant ? 'Edit plant' : 'Add a plant'} back={back} />
      <div className="form">
        <div className="profile-photo">
          <Art large photo={photo} species={id} />
          <PhotoInput small value={photo} onChange={setPhoto} label="Add a photo" />
        </div>
        {photo && (
          <button
            className="photo-intent row"
            onClick={() => {
              if (!plant && !name.trim() && !room.trim() && !custom) scan(photo, undefined, id)
              else void submit(true)
            }}
            disabled={busy}
          >
            <Camera size={22} />
            <span className="grow">
              <strong>
                {!plant && !name.trim() && !room.trim() && !custom
                  ? 'Identify & check this plant'
                  : 'Save & check photo'}
              </strong>
              <small>Look for changes on the leaves</small>
            </span>
            <ChevronRight />
          </button>
        )}
        <div>
          <h3>Plant type</h3>
          <button className="row panel plant-choice" onClick={() => setPicker(true)}>
            <Art species={id} />
            <span className="grow">
              <strong>{id === 'other' ? 'Choose a plant type' : p.name}</strong>
              <small>{id === 'other' ? 'Optional · Leave blank if unsure' : p.latin}</small>
            </span>
            <ChevronRight />
          </button>
        </div>
        <label>
          Plant name
          <input
            autoComplete="off"
            maxLength={60}
            value={name}
            placeholder="e.g. Kitchen fern"
            onChange={e => {
              setName(e.target.value)
              setError('')
            }}
          />
        </label>
        <label>
          Room <span className="optional">Optional</span>
          <input
            autoComplete="off"
            maxLength={60}
            value={room}
            placeholder="e.g. Bedroom"
            onChange={e => setRoom(e.target.value)}
          />
        </label>
        <div>
          <h3>Next check-in</h3>
          <p className="helper">A day to inspect the leaves and feel the soil.</p>
          <DateField
            value={date}
            days={p.interval}
            onChange={d => {
              setDate(d)
              setCustom(true)
              setError('')
            }}
          />
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="btn full" onClick={() => void submit()} disabled={busy}>
          {plant ? <Check /> : <Plus />}
          {plant ? 'Save changes' : 'Add plant'}
        </button>
        {plant && (
          <button className="text-btn delete" onClick={() => setRemove(true)}>
            <Trash2 size={18} />
            Delete plant
          </button>
        )}
      </div>
      {picker && <PlantPicker onClose={() => setPicker(false)} onPick={pick} selected={id} />}
      {remove && plant && (
        <Confirm
          title={'Delete ' + plant.name + '?'}
          text="This removes the plant, its photos, checkups and care history from this device."
          accept="Delete plant"
          destructive
          close={() => setRemove(false)}
          onAccept={() => void destroy()}
        />
      )}
    </div>
  )
}
export function LogCare({
  plant,
  entry,
  onClose,
}: {
  plant: Plant
  entry?: JournalEntry
  onClose: () => void
}) {
  const { today, garden, save, busy, go, scan } = useApp()
  const [note, setNote] = useState(entry?.note ?? ''),
    [date, setDate] = useState(entry?.date ?? today)
  const [photo, setPhoto] = useState(entry?.photo)
  const [trend, setTrend] = useState<Trend | undefined>(entry?.trend)
  const [chosen, setChosen] = useState<string[]>(entry?.actions ?? [])
  const [error, setError] = useState('')
  const profile = speciesById(plant.species)
  const prior = latestPlan(plant)
  const interval = prior?.answers ? diagnose(prior.answers).days : profile.interval
  const initialDue = entry
    ? plant.due
    : plant.due && plant.due > today
      ? plant.due
      : plusDays(today, interval)
  const [due, setDue] = useState(initialDue)
  const [changed, setChanged] = useState(false)
  function pick(t: Trend) {
    const next = t === trend ? undefined : t
    setTrend(next)
    if (!changed)
      setDue(
        next === 'Worse'
          ? plusDays(today, 1)
          : next === 'Better'
            ? plusDays(today, profile.interval)
            : initialDue,
      )
  }
  async function submit(check = false) {
    if (!validDate(date) || date > today) {
      setError('Choose today or an earlier day for your log.')
      return
    }
    if (due && (!validDate(due) || (due < today && due !== plant.due))) {
      setError('The next check-in should be today or later.')
      return
    }
    if (!(note.trim() || photo || trend || chosen.length || entry?.answers)) {
      setError('Choose how it looks, log an action, add a note or attach a photo.')
      return
    }
    const e: JournalEntry = {
      id: entry?.id || uid(),
      created: entry?.created ?? Date.now(),
      date,
      photo,
      note: note.trim(),
      trend,
      actions: chosen,
      done: entry?.done || [],
      answers: entry?.answers,
      contextPhoto: photo === entry?.photo ? entry?.contextPhoto : undefined,
      report: photo === entry?.photo ? entry?.report : undefined,
    }
    const updated = {
      ...plant,
      entries: sortEntries([e, ...plant.entries.filter(x => x.id !== e.id)]),
      due: date < today && !changed ? plant.due : due,
    }
    if (
      await save(
        { ...garden, plants: garden.plants.map(x => (x.id === plant.id ? updated : x)) },
        { text: entry ? 'Journal updated' : 'Care logged' },
      )
    ) {
      onClose()
      if (check) scan(photo, updated)
      else if (!entry) go('plant/' + plant.id + '/journal', true)
    }
  }
  return (
    <Dialog title={entry ? 'Edit journal entry' : 'Log care'} onClose={onClose}>
      <div className="form">
        <div className="row plain">
          <Portrait plant={plant} />
          <strong>{plant.name}</strong>
        </div>
        <label>
          Log date
          <input type="date" max={today} value={date} onChange={e => setDate(e.target.value)} />
        </label>
        <div>
          <h3>How does it look?</h3>
          <div className="segments">
            {states.map(s => (
              <button key={s} aria-pressed={trend === s} onClick={() => pick(s)}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h3>What did you do?</h3>
          <div className="chips">
            {activities
              .filter(a => a !== 'Took a photo')
              .map(a => (
                <button
                  className="chip"
                  key={a}
                  aria-pressed={chosen.includes(a)}
                  onClick={() => setChosen(chosen.includes(a) ? chosen.filter(x => x !== a) : [...chosen, a])}
                >
                  {chosen.includes(a) && <Check size={15} />}
                  {a}
                </button>
              ))}
          </div>
        </div>
        <label>
          Notes
          <textarea
            maxLength={4000}
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="New growth, more spots, firmer leaves…"
            rows={3}
          />
        </label>
        {photo && <img alt="Journal preview" className="journal-photo" src={photo} />}
        {entry?.report ? (
          <small>The marked photo is part of this checkup. Add a new entry for a new photo.</small>
        ) : (
          <PhotoInput small value={photo} onChange={setPhoto} label="Add progress photo" />
        )}
        <div>
          <h3>Next check-in</h3>
          {date < today && !changed && (
            <p className="helper">A past entry keeps your schedule unless you choose a new date.</p>
          )}
          <DateField
            value={date < today && !changed ? plant.due : due}
            days={interval}
            onChange={d => {
              setDue(d)
              setChanged(true)
            }}
          />
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {(trend === 'Worse' || (photo && !entry)) && (
          <button className="btn full" disabled={busy} onClick={() => void submit(true)}>
            <Stethoscope />
            {photo ? 'Save & check photo' : 'Save & start checkup'}
          </button>
        )}
        <button
          className={'btn full' + (trend === 'Worse' || (photo && !entry) ? ' soft' : '')}
          disabled={busy}
          onClick={() => void submit()}
        >
          <Check />
          {entry ? 'Save changes' : 'Save entry'}
        </button>
      </div>
    </Dialog>
  )
}
export function Schedule({
  plant,
  onClose,
  initial,
}: {
  plant: Plant
  onClose: () => void
  initial?: string
}) {
  const { garden, save, today, busy, toast } = useApp()
  const [value, setValue] = useState(initial ?? plant.due)
  const [error, setError] = useState('')
  async function commit() {
    if (value && (!validDate(value) || value < today)) {
      setError('Choose today or a future date.')
      return
    }
    if (
      await save(
        { ...garden, plants: garden.plants.map(x => (x.id === plant.id ? { ...plant, due: value } : x)) },
        { text: value ? 'Next check-in saved' : 'Check-in removed' },
      )
    )
      onClose()
  }
  return (
    <Dialog title="Next check-in" onClose={onClose}>
      <div className="form">
        <p>Choose a day to see how {plant.name} is doing.</p>
        <DateField
          value={value}
          onChange={d => {
            setValue(d)
            setError('')
          }}
          days={speciesById(plant.species).interval}
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn full" disabled={busy} onClick={() => void commit()}>
          Save date
        </button>
        {value && value >= today && (
          <button
            className="btn soft full"
            onClick={() =>
              void saveFile(
                'Sprig-check-in.ics',
                calendarFile([{ ...plant, due: value }], garden.hour),
                'text/calendar',
                true,
              ).catch(() => toast({ text: 'Couldn’t share the calendar file. Try again.' }))
            }
          >
            <CalendarDays />
            Export to Calendar
          </button>
        )}
      </div>
    </Dialog>
  )
}
function Compare({
  photos,
  close,
}: {
  photos: { id: string; src: string; date: string }[]
  close: () => void
}) {
  const [a, setA] = useState(photos[photos.length - 1].id),
    [b, setB] = useState(photos[0].id)
  return (
    <Dialog title="Compare photos" wide onClose={close}>
      <p>Compare the same leaves or look for new growth.</p>
      <div className="compare">
        {[a, b].map((id, i) => {
          const item = photos.find(p => p.id === id)!
          return (
            <div key={i}>
              <img src={item.src} alt={(i ? 'Later' : 'Earlier') + ' plant photo'} />
              <label>
                {i ? 'Second photo' : 'First photo'}
                <select value={id} onChange={e => (i ? setB : setA)(e.target.value)}>
                  {photos.map((p, j) => (
                    <option key={p.id} value={p.id}>
                      {dateLabel(p.date)} · {photos.length - j}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )
        })}
      </div>
    </Dialog>
  )
}
function Journal({ plant }: { plant: Plant }) {
  const { garden, save, go, scan } = useApp()
  const [options, setOptions] = useState<JournalEntry>(),
    [edit, setEdit] = useState<JournalEntry>(),
    [remove, setRemove] = useState<JournalEntry>()
  const [compare, setCompare] = useState(false)
  const [zoom, setZoom] = useState<JournalEntry>()
  const photos = plant.entries.filter(e => e.photo).map(e => ({ id: e.id, src: e.photo!, date: e.date }))
  if (plant.photo) photos.push({ id: 'profile', src: plant.photo, date: localDate(new Date(plant.created)) })
  async function destroy() {
    if (!remove) return
    const updated = { ...plant, entries: plant.entries.filter(e => e.id !== remove.id) }
    if (
      await save(
        { ...garden, plants: garden.plants.map(p => (p.id === plant.id ? updated : p)) },
        { text: 'Entry removed' },
      )
    )
      setRemove(undefined)
  }
  return (
    <>
      {photos.length > 1 && (
        <button className="btn soft full" onClick={() => setCompare(true)}>
          <Camera />
          Compare photos
        </button>
      )}
      {plant.entries.length === 0 ? (
        <div className="empty">
          <NotebookPen />
          <h2>Your first entry</h2>
          <p>Log today’s care or take a photo to start this plant’s history.</p>
        </div>
      ) : (
        <div className="journal">
          {plant.entries.map(e => (
            <article className="panel journal-card" key={e.id}>
              <div className="entry-header">
                <time dateTime={e.date}>{dateLabel(e.date, true)}</time>
                {e.trend && <span className={'trend ' + e.trend.toLowerCase()}>{e.trend}</span>}
                <button className="round" aria-label="Entry options" onClick={() => setOptions(e)}>
                  <Ellipsis />
                </button>
              </div>
              {e.answers && (
                <button className="row saved-result" onClick={() => go('plan/' + plant.id + '/' + e.id)}>
                  <Stethoscope />
                  <span className="grow">
                    <strong>{diagnose(e.answers).title}</strong>
                    <small>View care plan</small>
                  </span>
                  <ChevronRight />
                </button>
              )}
              {e.actions.length > 0 && (
                <div className="chips">
                  {e.actions.map(t => (
                    <span className="log-tag" key={t}>
                      {t}
                    </span>
                  ))}
                </div>
              )}
              {e.note && <p className="note">{e.note}</p>}
              {e.photo && (
                <button className="photo-view" aria-label="Expand plant photo" onClick={() => setZoom(e)}>
                  <img className="journal-photo" src={e.photo} alt={'Plant on ' + dateLabel(e.date)} />
                </button>
              )}
            </article>
          ))}
        </div>
      )}
      {options && (
        <Dialog title="Journal entry" onClose={() => setOptions(undefined)}>
          <div className="form">
            <button
              className="btn soft"
              onClick={() => {
                setEdit(options)
                setOptions(undefined)
              }}
            >
              <Pencil />
              Edit entry
            </button>
            <button
              className="text-btn delete"
              onClick={() => {
                setRemove(options)
                setOptions(undefined)
              }}
            >
              <Trash2 />
              Delete entry
            </button>
          </div>
        </Dialog>
      )}
      {edit && <LogCare plant={plant} entry={edit} onClose={() => setEdit(undefined)} />}
      {remove && (
        <Confirm
          title="Delete this entry?"
          text="The notes, photo and any care plan in this entry will be removed."
          accept="Delete entry"
          destructive
          onAccept={() => void destroy()}
          close={() => setRemove(undefined)}
        />
      )}
      {compare && <Compare photos={photos} close={() => setCompare(false)} />}
      {zoom && (
        <Dialog title={dateLabel(zoom.date, true)} onClose={() => setZoom(undefined)} wide>
          <img className="full-photo" alt="Plant at this check-in" src={zoom.photo} />
          <button className="btn mt full" onClick={() => scan(zoom.photo, plant)}>
            <Camera />
            Check this photo
          </button>
        </Dialog>
      )}
    </>
  )
}
function SavedFinding({ plant, entry }: { plant: Plant; entry: JournalEntry }) {
  const { garden, save } = useApp()
  const finding = diagnose(entry.answers!)
  function mark(done: string[]) {
    const updated = {
      ...plant,
      entries: plant.entries.map(e => (e.id === entry.id ? { ...entry, done } : e)),
    }
    void save({ ...garden, plants: garden.plants.map(p => (p.id === plant.id ? updated : p)) })
  }
  return (
    <>
      {entry.report && entry.photo && (
        <div className="saved-map">
          <PhotoMap
            contextPhoto={entry.contextPhoto}
            photo={entry.photo}
            report={entry.report}
            signs={entry.answers!.signs}
          />
        </div>
      )}
      <PlanView
        saved
        finding={finding}
        done={entry.done}
        onChange={mark}
        answers={entry.answers!}
        photo={entry.report ? undefined : entry.photo}
      />
    </>
  )
}
export function SavedPlan({ plant, id }: { plant: Plant; id: string }) {
  const { go } = useApp()
  const e = plant.entries.find(x => x.id === id)
  return (
    <div className="narrow">
      <PageHead
        title="Saved care plan"
        subtitle={e ? dateLabel(e.date, true) : ''}
        back={() => go('plant/' + plant.id + '/journal')}
      />
      {e?.answers ? <SavedFinding entry={e} plant={plant} /> : <p>This care plan has been removed.</p>}
    </div>
  )
}
export function PlantDetail({ plant, tab }: { plant: Plant; tab?: string }) {
  const { go, scan, today } = useApp()
  const [log, setLog] = useState(false),
    [schedule, setSchedule] = useState(false)
  const profile = speciesById(plant.species)
  const plan = latestPlan(plant)
  const selected = tab ?? (plan ? 'plan' : 'care')
  const prev = plant.entries.find(e => e.actions.includes('Watered'))
  return (
    <div className="narrow plant-detail">
      <div className="detail-head">
        <button className="round" onClick={() => go('plants')} aria-label="Back to my plants">
          <ArrowLeft />
        </button>
        <button className="text-btn" onClick={() => go('edit/' + plant.id)}>
          <Pencil size={16} />
          Edit plant
        </button>
      </div>
      <div className="plant-summary">
        <Portrait plant={plant} large />
        <div>
          <h1>{plant.name}</h1>
          <p>
            {[
              plant.species === 'other'
                ? 'Houseplant'
                : plant.name === profile.name
                  ? profile.latin
                  : profile.name,
              plant.room,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {prev && <small>Last watered {dateLabel(prev.date)}</small>}
        </div>
      </div>
      <div className="two-actions">
        <button className="btn" onClick={() => scan(undefined, plant)}>
          <Camera />
          Photo check
        </button>
        <button className="btn soft" onClick={() => setLog(true)}>
          <Plus />
          Log care
        </button>
      </div>
      <button className="schedule-row row" onClick={() => setSchedule(true)}>
        <CalendarDays />
        <span className="grow">Next check-in</span>
        <strong>{plant.due ? dueLabel(plant.due, today) : 'Set date'}</strong>
        <ChevronRight />
      </button>
      <div className="segments profile-tabs">
        {[
          ['plan', 'Care plan'],
          ['journal', 'Journal'],
          ['care', 'Basics'],
        ].map(([id, label]) => (
          <button
            key={id}
            aria-pressed={selected === id}
            onClick={() => go('plant/' + plant.id + '/' + id, true)}
          >
            {label}
          </button>
        ))}
      </div>
      {selected === 'plan' &&
        (plan ? (
          <>
            <p className="plan-date">Checkup from {dateLabel(plan.date, true)}</p>
            <SavedFinding plant={plant} entry={plan} />
          </>
        ) : (
          <div className="empty">
            <HeartPulse />
            <h2>How’s {plant.name} doing?</h2>
            <p>Take a photo to see what to check and how to help.</p>
            <button className="btn" onClick={() => scan(undefined, plant)}>
              Check a photo
            </button>
          </div>
        ))}
      {selected === 'journal' && <Journal plant={plant} />}
      {selected === 'care' && (
        <>
          <Basics id={plant.species} />
          <References species={profile} list={[profile.source]} />
        </>
      )}
      {log && <LogCare plant={plant} onClose={() => setLog(false)} />}
      {schedule && <Schedule plant={plant} onClose={() => setSchedule(false)} />}
    </div>
  )
}
