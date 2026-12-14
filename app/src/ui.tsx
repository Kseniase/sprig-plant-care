import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  CircleHelp,
  ImagePlus,
  Leaf,
  LoaderCircle,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import {
  searchPlants,
  unknown,
  speciesById,
  sources,
  signs,
  type Sign,
  type Source,
  type Species,
} from './garden.ts'
import { type Garden, type Plant, latestPhoto, localDate, plusDays, dateLabel } from './store.ts'
import { compress } from './photo.ts'
export type Notice = { text: string; action?: () => void; label?: string }
export type AppContext = {
  garden: Garden
  save: (next: Garden, notice?: Notice) => Promise<boolean>
  go: (path: string, replace?: boolean) => void
  toast: (n: Notice) => void
  scan: (source?: File | string, p?: Plant, species?: string) => void
  start: (p?: Plant, sign?: Sign, species?: string) => void
  today: string
  busy: boolean
}
export const GardenContext = createContext<AppContext>(null!)
export const useApp = () => useContext(GardenContext)
export const asset = (file: string) => './assets/' + file
export function Logo() {
  return (
    <span className="logo">
      <svg width="38" height="38" viewBox="0 0 52 52" fill="none" aria-hidden="true">
        <path
          d="M23.7 29C13 28.6 5 20.4 4 9.7c10.6-1.1 20.2 4.9 21.1 15.2-4.6-4.2-8.8-6.8-12.8-7.7 4.9 3.3 8.8 7.6 11.4 11.8ZM24 47C21.9 31.3 29.6 17.9 40 11.6c-6.2 1.7-10.7 5.3-13.7 9.7C27.2 10 36 3.7 49.2 4.5c1.1 15.3-6.4 25.7-20.6 26.2C27 35 26.9 40.9 27.7 46.8Z"
          fill="currentColor"
        />
        <path
          d="M21.7 45.6c-2.9-7.3-10.5-7.5-17-8.2 3.5-8.4 15.3-9.6 16.7 1.3.3 2.2.3 4.3.3 6.9Z"
          fill="#95af43"
        />
      </svg>
      Sprig
    </span>
  )
}
export function PageHead({
  title,
  back,
  action,
  subtitle,
}: {
  title: string
  back?: () => void
  action?: ReactNode
  subtitle?: string
}) {
  return (
    <header className="page-head">
      {back && (
        <button className="round" aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
      )}
      <div className="grow">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}
export function Dialog({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const cb = useRef(onClose)
  cb.current = onClose
  useEffect(() => {
    const d = ref.current!
    const old = document.body.style.overflow
    const previous = document.activeElement as HTMLElement | null
    d.showModal()
    document.body.style.overflow = 'hidden'
    const onCancel = (e: Event) => {
      e.preventDefault()
      cb.current()
    }
    d.addEventListener('cancel', onCancel)
    d.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
    return () => {
      d.removeEventListener('cancel', onCancel)
      d.close()
      document.body.style.overflow = old
      previous?.focus?.({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={ref}
      aria-label={title}
      onClick={e => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="dialog-content">
        <div className="dialog-head">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={onClose} className="round">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Confirm({
  title,
  text,
  accept,
  close,
  onAccept,
  destructive = false,
}: {
  title: string
  text: string
  accept: string
  close: () => void
  onAccept: () => void
  destructive?: boolean
}) {
  return (
    <Dialog title={title} onClose={close}>
      <p>{text}</p>
      <div className="column gap-sm mt">
        <button className={'btn full ' + (destructive ? 'danger' : '')} onClick={onAccept}>
          {accept}
        </button>
        <button className="btn soft full" onClick={close}>
          Cancel
        </button>
      </div>
    </Dialog>
  )
}
export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (s: string) => void
  placeholder: string
}) {
  return (
    <div className="search">
      <Search />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
      {value && (
        <button aria-label="Clear search" onClick={() => onChange('')}>
          <X />
        </button>
      )}
    </div>
  )
}
// Request the same complete reference file for every plant, including offline.
let specimenFile: Promise<Record<string, string>> | undefined
function loadSpecimens() {
  if (!specimenFile)
    specimenFile = new Promise<Record<string, string>>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = asset('specimens.js')
      script.onload = () => {
        const bank = (window as Window & { sprigSpecimens?: Record<string, string> }).sprigSpecimens
        script.remove()
        if (bank) resolve(bank)
        else reject(new Error('Reference photos unavailable'))
      }
      script.onerror = () => {
        script.remove()
        reject(new Error('Reference photos unavailable'))
      }
      document.head.append(script)
    }).catch(() => {
      specimenFile = undefined
      return {}
    })
  return specimenFile
}
export function Specimen({
  label,
  alt = '',
  fallback,
}: {
  label: string
  alt?: string
  fallback?: ReactNode
}) {
  const [bank, setBank] = useState<Record<string, string>>()
  useEffect(() => {
    let live = true
    void loadSpecimens().then(images => {
      if (live) setBank(images)
    })
    return () => {
      live = false
    }
  }, [])
  const src = bank?.[label]
  return src ? (
    <img src={'data:image/jpeg;base64,' + src} alt={alt} loading="lazy" decoding="async" />
  ) : (
    (fallback ?? <Leaf aria-hidden="true" />)
  )
}
export function Art({
  species,
  photo,
  large = false,
  alt = '',
}: {
  species: string
  photo?: string
  large?: boolean
  alt?: string
}) {
  const p = speciesById(species)
  return (
    <span className={'plant-art' + (large ? ' large' : '') + (photo || p.art < 0 ? ' has-photo' : '')}>
      {photo ? (
        <img alt={alt} src={photo} />
      ) : p.art >= 0 ? (
        <img alt={alt} src={asset('plant-' + p.art + '.webp')} />
      ) : (
        <Specimen label={p.label || ''} alt={alt} fallback={<Leaf size={large ? 46 : 27} aria-hidden />} />
      )}
    </span>
  )
}
export function Portrait({ plant, large = false }: { plant: Plant; large?: boolean }) {
  return <Art species={plant.species} photo={latestPhoto(plant)} large={large} />
}
export function SpeciesList({
  pick,
  selected,
  includeUnknown = true,
  query,
  limit,
}: {
  pick: (p: Species) => void
  selected?: string
  includeUnknown?: boolean
  query: string
  limit?: number
}) {
  const results = searchPlants(query)
  return (
    <div className="list species-list">
      {includeUnknown && (
        <button className="row" onClick={() => pick(unknown)}>
          <span className="round pale">
            <CircleHelp />
          </span>
          <span className="grow">
            <strong>{unknown.name}</strong>
            <small>Continue without a species</small>
          </span>
          {selected === 'other' ? <Check /> : <ChevronRight />}
        </button>
      )}
      {results.slice(0, limit).map(p => (
        <button className="row" onClick={() => pick(p)} key={p.id}>
          <Art species={p.id} />
          <span className="grow">
            <strong>{p.name}</strong>
            <small>{p.latin}</small>
          </span>
          {selected === p.id ? <Check /> : <ChevronRight />}
        </button>
      ))}
      {!results.length && (
        <p className="no-results">
          No matching plants.{' '}
          {includeUnknown
            ? 'Choose “Other or unknown” to continue.'
            : 'Try a common name like pothos or fern.'}
        </p>
      )}
    </div>
  )
}
export function PlantPicker({
  onClose,
  selected,
  onPick,
  onSaved,
  suggestions,
  active,
}: {
  onClose: () => void
  selected: string
  onPick: (id: string) => void
  onSaved?: (p: Plant) => void
  suggestions?: ReactNode
  active?: string
}) {
  const [q, setQ] = useState('')
  const { garden } = useApp()
  const matching = garden.plants.filter(p =>
    [p.name, p.room, speciesById(p.species).name].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  return (
    <Dialog title="Choose a plant" onClose={onClose}>
      <SearchBox value={q} onChange={setQ} placeholder="Search by name or leaf shape" />
      {!q && suggestions}
      {onSaved && matching.length > 0 && (
        <>
          <h3 className="mini-head">My plants</h3>
          <div className="list">
            {matching.map(p => (
              <button key={p.id} className="row" onClick={() => onSaved(p)}>
                <Portrait plant={p} />
                <span className="grow">
                  <strong>{p.name}</strong>
                  <small>{p.room || speciesById(p.species).name}</small>
                </span>
                {active === p.id ? <Check /> : <ChevronRight />}
              </button>
            ))}
          </div>
          <h3 className="mini-head">{active ? 'Change plant type' : 'New plant'}</h3>
        </>
      )}
      <SpeciesList query={q} pick={p => onPick(p.id)} selected={selected} />
    </Dialog>
  )
}
export function Signs({
  current = [],
  pick,
  all = false,
}: {
  current?: Sign[]
  pick: (id: Sign) => void
  all?: boolean
}) {
  return (
    <div className="symptom-grid">
      {signs.slice(0, all ? 9 : 6).map(s => {
        const yes = current.includes(s.id)
        return (
          <button
            key={s.id}
            aria-pressed={all ? yes : undefined}
            onClick={() => pick(s.id)}
            className={'symptom tint-' + s.art + (yes ? ' selected' : '')}
          >
            <img alt="" src={asset('sign-' + s.art + '.webp')} />
            <span>{s.name}</span>
            {yes && (
              <span className="selection">
                <Check size={14} strokeWidth={3} />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
export function References({ list, species }: { list: readonly Source[]; species?: Species }) {
  return (
    <details className="references">
      <summary>Care sources</summary>
      <div className="list">
        {species?.botanicalSource && !list.some(id => sources[id][2] === species.botanicalSource) && (
          <a className="row" href={species.botanicalSource} target="_blank" rel="noreferrer">
            <span className="grow">
              <strong>{species.latin}</strong>
              <small>{new URL(species.botanicalSource).hostname}</small>
            </span>
          </a>
        )}
        {list.map(id => (
          <a key={id} href={sources[id][2]} target="_blank" rel="noreferrer" className="row">
            <span className="grow">
              <strong>{sources[id][0]}</strong>
              <small>{sources[id][1]}</small>
            </span>
            <ChevronRight />
          </a>
        ))}
      </div>
    </details>
  )
}
export function DateField({
  value,
  onChange,
  days = 3,
  min = localDate(),
  optional = true,
}: {
  value: string
  onChange: (s: string) => void
  days?: number
  min?: string
  optional?: boolean
}) {
  const choices = [...new Set([1, days, 7])].sort((a, b) => a - b)
  return (
    <div className="date-field">
      <div className="chips">
        {choices.map(n => (
          <button
            key={n}
            className="chip"
            type="button"
            aria-pressed={value === plusDays(min, n)}
            onClick={() => onChange(plusDays(min, n))}
          >
            {n === 1 ? 'Tomorrow' : 'In ' + n + ' days'}
          </button>
        ))}
      </div>
      <label className="date-input">
        <span>{value ? dateLabel(value, true) : 'Choose a date'}</span>
        <input
          type="date"
          min={min}
          aria-label="Next check-in date"
          value={value}
          onChange={e => onChange(e.target.value)}
        />
      </label>
      {optional && value && (
        <button className="text-btn minor" type="button" onClick={() => onChange('')}>
          Remove date
        </button>
      )}
    </div>
  )
}
export function PhotoInput({
  value,
  onChange,
  label = 'Add photo',
  small = false,
}: {
  value?: string
  onChange: (data?: string) => void
  label?: string
  small?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function load(file?: File) {
    if (!file) return
    setError('')
    setBusy(true)
    try {
      onChange(await compress(file))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }
  return (
    <div className={'photo-input' + (small ? ' compact' : '')}>
      <input
        hidden
        ref={ref}
        type="file"
        accept="image/*"
        aria-label={label}
        onChange={e => void load(e.target.files?.[0])}
      />
      <button
        type="button"
        disabled={busy}
        className={small ? 'btn soft' : 'photo-prompt'}
        onClick={() => ref.current?.click()}
      >
        {busy ? <LoaderCircle className="spin" /> : small ? <ImagePlus /> : <Camera />}
        {small ? (
          busy ? (
            'Preparing…'
          ) : value ? (
            'Change photo'
          ) : (
            label
          )
        ) : (
          <>
            <span className="grow">
              <strong>{busy ? 'Preparing photo…' : value ? 'Change photo' : label}</strong>
              <small>Check the whole photo on your device</small>
            </span>
            <Plus size={20} />
          </>
        )}
      </button>
      {value && (
        <button className="round" type="button" aria-label="Remove photo" onClick={() => onChange(undefined)}>
          <Trash2 size={18} />
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
