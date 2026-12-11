import { useRef, useState } from 'react'
import {
  Bell,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  Leaf,
  LockKeyhole,
  Plus,
  Smartphone,
} from 'lucide-react'
import {
  calendarFile,
  parseDay,
  localDate,
  plusDays,
  dateLabel,
  sortedPlants,
  native,
  notifyNative,
  saveFile,
  parseBackup,
  type Garden,
} from './store.ts'
import { Confirm, Dialog, PageHead, Portrait, References, useApp } from './ui.tsx'
import { sources, type Source } from './garden.ts'
import { PlantRow } from './Home.tsx'
import { LogCare, Schedule } from './Plants.tsx'

export function Calendar() {
  const { garden, today, go, toast } = useApp()
  const [month, setMonth] = useState(today.slice(0, 7) + '-01')
  const [day, setDay] = useState('')
  const [log, setLog] = useState(''),
    [schedule, setSchedule] = useState('')
  const [pick, setPick] = useState(false),
    [initial, setInitial] = useState<string>()
  function plan(id: string, initial?: string) {
    setInitial(initial)
    setSchedule(id)
    setPick(false)
  }
  const dt = parseDay(month)
  const start = plusDays(month, -dt.getDay())
  function slide(n: number) {
    const d = parseDay(month)
    d.setMonth(d.getMonth() + n)
    setMonth(localDate(d))
    setDay('')
  }
  const firstNext = parseDay(month)
  firstNext.setMonth(firstNext.getMonth() + 1)
  const last = plusDays(localDate(firstNext), -1)
  const days = Array.from({ length: Math.ceil((dt.getDay() + parseDay(last).getDate()) / 7) * 7 }, (_, i) =>
    plusDays(start, i),
  )
  const all = sortedPlants(garden.plants)
  const upcoming = all.filter(p => p.due && p.due >= today)
  const showing = all.filter(p =>
    day
      ? p.due === day
      : p.due && (month.slice(0, 7) === today.slice(0, 7) ? true : p.due.slice(0, 7) === month.slice(0, 7)),
  )
  const unscheduled = all.filter(p => !p.due)
  const history = day ? all.filter(p => p.entries.some(e => e.date === day)) : []
  const p = all.find(p => p.id === (log || schedule))
  const inMonth = month.slice(0, 7) === today.slice(0, 7)
  return (
    <div className="main-page calendar-page">
      <PageHead
        title="Calendar"
        action={
          <button
            className="text-btn"
            onClick={() => {
              setMonth(today.slice(0, 7) + '-01')
              setDay(today)
            }}
          >
            Today
          </button>
        }
      />
      <div className="calendar-layout">
        <div>
          <section className="panel month">
            <div className="month-header">
              <button className="round" aria-label="Previous month" onClick={() => slide(-1)}>
                <ChevronLeft />
              </button>
              <h2>{dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
              <button className="round" aria-label="Next month" onClick={() => slide(1)}>
                <ChevronRight />
              </button>
            </div>
            <div className="month-grid">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(t => (
                <span className="dayname" key={t}>
                  {t}
                </span>
              ))}
              {days.map(d => {
                const count = all.filter(p => p.due === d).length,
                  logged = all.some(p => p.entries.some(e => e.date === d))
                return (
                  <button
                    className={
                      'day' + (d === today ? ' today' : '') + (d < month || d > last ? ' outside' : '')
                    }
                    key={d}
                    aria-current={d === today ? 'date' : undefined}
                    aria-label={
                      dateLabel(d, true) +
                      (count ? ', ' + count + ' check-ins' : '') +
                      (logged ? ', care logged' : '')
                    }
                    aria-pressed={day === d}
                    onClick={() => {
                      if (d < month || d > last) setMonth(d.slice(0, 7) + '-01')
                      setDay(day === d ? '' : d)
                    }}
                  >
                    {Number(d.slice(-2))}
                    <span className="markers">
                      {count > 0 && <i />}
                      {logged && <i className="logged" />}
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="legend">
              <span>
                <i />
                Check-in
              </span>
              <span>
                <i className="logged" />
                Care logged
              </span>
            </div>
          </section>
          {!!upcoming.length && (
            <button
              className="btn soft full mt"
              onClick={() =>
                void saveFile(
                  'Sprig-check-ins.ics',
                  calendarFile(upcoming, garden.hour),
                  'text/calendar',
                  true,
                ).catch(() => toast({ text: 'Couldn’t export the calendar. Please try again.' }))
              }
            >
              <CalendarPlus size={20} />
              Export upcoming check-ins
            </button>
          )}
        </div>
        <div className="agenda">
          <div className="section-head">
            <h2>{day ? dateLabel(day, true) : inMonth ? 'Check-ins' : 'This month'}</h2>
            {(day || !inMonth) && (
              <button
                className="text-btn"
                onClick={() => {
                  setMonth(today.slice(0, 7) + '-01')
                  setDay('')
                }}
              >
                Show all
              </button>
            )}
          </div>
          {day && day >= today && !!all.length && (
            <button className="btn soft full book-date" onClick={() => setPick(true)}>
              <CalendarPlus />
              Schedule a check-in
            </button>
          )}
          {showing.length > 0 ? (
            <div className="agenda-items">
              {showing.map(plant => (
                <div key={plant.id} className="panel agenda-row">
                  <PlantRow plant={plant} check />
                  <div className="agenda-actions">
                    <button className="text-btn" onClick={() => plan(plant.id)}>
                      <CalendarDays size={17} />
                      Reschedule
                    </button>
                    <button className="text-btn" onClick={() => setLog(plant.id)}>
                      <Check size={17} />
                      Log care
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : day && day >= today && !!all.length ? (
            <p className="helper">No plants scheduled for this date.</p>
          ) : (
            <div className="panel empty">
              <CalendarDays />
              <h3>{garden.plants.length ? 'No check-ins scheduled' : 'Plan your first check-in'}</h3>
              <p>
                {garden.plants.length
                  ? 'Choose a plant to set its next date.'
                  : 'Add a plant and choose when to check its leaves and soil.'}
              </p>
              <button className="btn" onClick={() => go(garden.plants.length ? 'plants' : 'add')}>
                {garden.plants.length ? <Leaf /> : <Plus />}
                {garden.plants.length ? 'My plants' : 'Add a plant'}
              </button>
            </div>
          )}
          {!!history.length && (
            <>
              <div className="section-head">
                <h2>Care logged</h2>
              </div>
              <div className="panel list">
                {history.map(p => (
                  <button className="row" key={p.id} onClick={() => go('plant/' + p.id + '/journal')}>
                    <Portrait plant={p} />
                    <span className="grow">
                      <strong>{p.name}</strong>
                      <small>
                        {p.entries
                          .filter(e => e.date === day)
                          .map(
                            e => e.actions.join(', ') || (e.answers ? 'Checkup' : e.trend || 'Journal entry'),
                          )
                          .join(' · ')}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                ))}
              </div>
            </>
          )}
          {!day && !!unscheduled.length && (
            <>
              <div className="section-head">
                <h2>Needs a date</h2>
              </div>
              <div className="panel list">
                {unscheduled.map(p => (
                  <button className="row" key={p.id} onClick={() => plan(p.id)}>
                    <Portrait plant={p} />
                    <strong className="grow">{p.name}</strong>
                    <CalendarPlus />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {p && log && <LogCare plant={p} onClose={() => setLog('')} />}
      {pick && (
        <Dialog title="Choose a plant" onClose={() => setPick(false)}>
          <p>Set the next check-in for {dateLabel(day, true)}.</p>
          <div className="list">
            {all.map(plant => (
              <button className="row" key={plant.id} onClick={() => plan(plant.id, day)}>
                <Portrait plant={plant} />
                <span className="grow">
                  <strong>{plant.name}</strong>
                  <small>{plant.due ? 'Currently set for ' + dateLabel(plant.due) : 'No date set'}</small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {p && schedule && <Schedule plant={p} initial={initial} onClose={() => setSchedule('')} />}
    </div>
  )
}

export function Settings() {
  const { garden, save, today, go, busy } = useApp()
  const input = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<Garden>()
  const [error, setError] = useState(''),
    [loading, setLoading] = useState(false)
  async function load(file?: File) {
    if (!file) return
    setError('')
    setLoading(true)
    try {
      const parsed = parseBackup(await file.text())
      setBackup(parsed)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
      if (input.current) input.current.value = ''
    }
  }
  async function restore() {
    if (!backup) return
    const next = { ...backup, revision: garden.revision, remind: garden.remind }
    if (await save(next, { text: 'Your garden has been restored' })) {
      setBackup(undefined)
      go('plants', true)
    }
  }
  async function alerts() {
    const next = { ...garden, remind: !garden.remind }
    try {
      await notifyNative(next, true)
      await save(next, { text: next.remind ? 'Check-in alerts on' : 'Check-in alerts off' })
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const installed =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone
  return (
    <div className="narrow settings">
      <PageHead title="Settings" back={() => go('home')} />
      {!native() && !installed && (
        <section className="panel settings-group install">
          <h2>
            <Smartphone />
            Add Sprig to your iPhone
          </h2>
          <p>
            Open this page in Safari. Tap Share, choose <strong>Add to Home Screen</strong>, turn on{' '}
            <strong>Open as Web App</strong> if shown, then tap Add.
          </p>
          <p>
            Start your collection from the Home Screen icon. If you already added plants in Safari, use a
            backup to bring them across.
          </p>
        </section>
      )}
      <section className="panel settings-group">
        <h2>
          <Bell />
          Check-ins
        </h2>
        {native() && (
          <button
            className="row"
            role="switch"
            aria-checked={garden.remind}
            disabled={busy}
            onClick={() => void alerts()}
          >
            <span className="grow">iPhone notifications</span>
            <span className="switch">
              <i />
            </span>
          </button>
        )}
        <label className="time-select">
          <span>{native() ? 'Reminder time' : 'Calendar event time'}</span>
          <select value={garden.hour} onChange={e => void save({ ...garden, hour: Number(e.target.value) })}>
            {Array.from({ length: 24 }, (_, n) => (
              <option value={n} key={n}>
                {n % 12 || 12}:00 {n < 12 ? 'AM' : 'PM'}
              </option>
            ))}
          </select>
        </label>
        <p>
          {native()
            ? 'Sprig schedules local alerts for upcoming check-ins on this iPhone.'
            : 'Export your next check-ins from Calendar to get alerts in your calendar app. If you change a date, update the exported event too.'}
        </p>
        <button className="text-btn" onClick={() => go('calendar')}>
          <CalendarDays size={18} />
          Open calendar
        </button>
      </section>
      <section className="panel settings-group">
        <h2>
          <LockKeyhole />
          Your garden data
        </h2>
        <p>
          Plant records and photos are saved on this device. Use a backup to move them to another device or
          restore them later.
        </p>
        <button
          className="row"
          onClick={() =>
            void saveFile('Sprig-' + today + '.json', JSON.stringify(garden), 'application/json', true).catch(
              () => setError('Unable to save this backup. Please try again.'),
            )
          }
        >
          <Download />
          <span className="grow">
            <strong>Save a backup</strong>
            <small>
              {garden.plants.length} {garden.plants.length === 1 ? 'plant' : 'plants'} · Includes photos and
              journal
            </small>
          </span>
          <ChevronRight />
        </button>
        <input
          type="file"
          hidden
          ref={input}
          aria-label="Select backup file"
          accept=".json,application/json"
          onChange={e => void load(e.target.files?.[0])}
        />
        <button className="row" disabled={loading} onClick={() => input.current?.click()}>
          <FileUp />
          <span className="grow">
            <strong>{loading ? 'Checking file…' : 'Restore from backup'}</strong>
            <small>Choose a Sprig JSON file</small>
          </span>
          <ChevronRight />
        </button>
      </section>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <section className="panel settings-group">
        <h2>
          <BookOpen />
          How checkups work
        </h2>
        <p>
          Sprig looks for your plant in the photo and marks yellow areas, browning and dark spots. Tap a
          marker to see what it means. You can correct the plant name, ignore natural markings and add details
          like soil moisture or light to refine your plan.
        </p>
        <p>
          The first photo check loads the recognition model onto this device. Photos stay here. Sprig can look
          for visible changes in the leaves. Check the soil and roots by hand.
        </p>
        <References list={Object.keys(sources) as Source[]} />
      </section>
      <p className="signature">Sprig · Plant care · 2.0</p>
      {backup && (
        <Confirm
          title="Restore this garden?"
          text={
            'This backup has ' +
            backup.plants.length +
            ' ' +
            (backup.plants.length === 1 ? 'plant' : 'plants') +
            '. Restoring it replaces all plants, photos and journal entries in this copy of Sprig.'
          }
          accept="Restore backup"
          destructive
          onAccept={() => void restore()}
          close={() => setBackup(undefined)}
        />
      )}
    </div>
  )
}
