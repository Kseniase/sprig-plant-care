import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { PhotoCheck, clearPhoto, type ScanStart } from './PhotoCheck.tsx'
import { CheckCircle2, Leaf, X } from 'lucide-react'
import { GardenContext, Logo, type Notice } from './ui.tsx'
import { Home, MyPlants, CareGuide, Article, Navigation, AllSigns, PlantGuide } from './Home.tsx'
import { blankDraft, clearProgress, Checkup, type Draft } from './Checkup.tsx'
import { Calendar, Settings } from './Calendar.tsx'
import { PlantDetail, PlantForm, SavedPlan } from './Plants.tsx'
import {
  emptyGarden,
  getGarden,
  localDate,
  native,
  notifyNative,
  putGarden,
  type Garden,
  type Plant,
} from './store.ts'
import { emptyAnswers, type Sign } from './garden.ts'
import './styles.css'
import './forms.css'
import './adaptive.css'
import './camera.css'
import './review.css'

const readPath = () => window.location.hash.slice(1) || 'home'
function App() {
  const [path, setPath] = useState(readPath)
  const [garden, setGarden] = useState<Garden>(emptyGarden)
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false)
  const [today, setToday] = useState(localDate())
  const [draft, setDraft] = useState<Draft>(blankDraft)
  const [scanJob, setScanJob] = useState<ScanStart>({ origin: 'home' })
  const [notice, toast] = useState<Notice>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const [page, id, tab] = path.split('/')
  function go(next: string, replace = false) {
    if (readPath() !== next) {
      if (replace) window.history.replaceState(null, '', '#' + next)
      else window.history.pushState(null, '', '#' + next)
    }
    setPath(next)
  }
  function scan(source?: File | string, p?: Plant, species?: string) {
    clearPhoto()
    setScanJob({
      source,
      plant: p?.id,
      species: p?.species ?? species,
      origin:
        path === 'scan'
          ? scanJob.origin
          : p && (path === 'add' || path.startsWith('add/') || path.startsWith('edit/'))
            ? 'plant/' + p.id
            : path,
      stamp: Date.now(),
    })
    go('scan')
  }
  function start(p?: Plant, sign?: Sign, species?: string) {
    clearProgress()
    setDraft({
      plant: p?.id,
      origin: path === 'check' ? 'home' : path,
      answers: { ...emptyAnswers(), species: p?.species ?? species ?? 'other', signs: sign ? [sign] : [] },
    })
    go('check')
  }
  async function save(next: Garden, success?: Notice) {
    if (saving.current) return false
    saving.current = true
    setBusy(true)
    setError('')
    try {
      const saved = await putGarden(next)
      setGarden(saved)
      if (native()) void notifyNative(saved).catch(e => setError(e.message))
      if (success) toast(success)
      if (navigator.storage?.persist) void navigator.storage.persist().catch(() => false)
      return true
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Unable to save. Check device storage.'
      setError(message)
      const dlg = document.querySelector('dialog[open]')
      if (dlg) {
        const existing = dlg.querySelector('.save-error') ?? document.createElement('div')
        existing.className = 'error save-error'
        existing.setAttribute('role', 'alert')
        existing.textContent = message
        dlg.querySelector('.dialog-content')?.appendChild(existing)
        existing.scrollIntoView({ block: 'nearest' })
      }
      return false
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  useEffect(() => {
    let active = true
    getGarden()
      .then(g => {
        if (!active) return
        setGarden(g)
        setReady(true)
        if (native() && g.remind) void notifyNative(g).catch(e => setError(e.message))
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    const refresh = () => {
      setToday(localDate())
      if (document.visibilityState === 'visible' && !saving.current)
        void getGarden()
          .then(g => {
            if (active && !saving.current) setGarden(old => (g.revision > old.revision ? g : old))
          })
          .catch(() => {})
    }
    const update = () => setPath(readPath())
    const clock = window.setInterval(() => setToday(localDate()), 30000)
    window.sprigOpenPlant = pid => {
      if (/^[a-z0-9-]+$/i.test(pid)) go('plant/' + pid)
    }
    window.addEventListener('popstate', update)
    window.addEventListener('hashchange', update)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      clearInterval(clock)
      window.removeEventListener('popstate', update)
      window.removeEventListener('hashchange', update)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  useEffect(() => {
    document.title =
      (
        {
          home: 'Sprig · Plant Care',
          check: 'Plant checkup · Sprig',
          scan: 'Photo check · Sprig',
          plants: 'My plants · Sprig',
          calendar: 'Calendar · Sprig',
          guide: 'Care guide · Sprig',
          settings: 'Settings · Sprig',
        } as Record<string, string>
      )[page] ?? 'Sprig · Plant Care'
    window.scrollTo(0, 0)
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [path])
  useEffect(() => {
    if (notice) {
      const n = setTimeout(() => toast(undefined), 3500)
      return () => clearTimeout(n)
    }
  }, [notice])
  if (failed)
    return (
      <main className="empty big-empty">
        <Logo />
        <h1>Storage is unavailable</h1>
        <p>Allow website data in this browser and reopen Sprig to access your plants.</p>
        <button className="btn" onClick={() => location.reload()}>
          Try again
        </button>
      </main>
    )
  if (!ready)
    return (
      <div className="boot">
        <Logo />
      </div>
    )
  const plant = garden.plants.find(p => p.id === id)
  const nav = ['home', 'plants', 'calendar', 'guide'].includes(page)
  const section = ['species', 'read'].includes(page)
    ? 'guide'
    : ['plant', 'add', 'edit', 'plan'].includes(page)
      ? 'plants'
      : page
  let view: ReactNode
  switch (page) {
    case 'home':
      view = <Home />
      break
    case 'plants':
      view = <MyPlants />
      break
    case 'calendar':
      view = <Calendar />
      break
    case 'guide':
      view = <CareGuide />
      break
    case 'settings':
      view = <Settings />
      break
    case 'scan':
      view = (
        <PhotoCheck
          key={scanJob.stamp}
          initial={scanJob}
          reset={() => {
            clearPhoto()
            setScanJob({ origin: 'home' })
          }}
        />
      )
      break
    case 'check':
      view = (
        <Checkup
          initial={draft}
          onReset={() => {
            clearProgress()
            setDraft(blankDraft())
          }}
        />
      )
      break
    case 'add':
      view = <PlantForm species={id} />
      break
    case 'edit':
      view = plant && <PlantForm plant={plant} />
      break
    case 'plant':
      view = plant && <PlantDetail plant={plant} tab={tab} />
      break
    case 'plan':
      view = plant && <SavedPlan plant={plant} id={tab} />
      break
    case 'read':
      view = <Article id={id} />
      break
    case 'species':
      view = <PlantGuide id={id} />
      break
    case 'symptoms':
      view = <AllSigns />
      break
  }
  return (
    <GardenContext.Provider value={{ garden, go, start, scan, save, toast, today, busy }}>
      <div className={'shell ' + (nav ? 'with-nav' : 'focused') + ' page-' + page}>
        {nav && <Navigation section={section} />}
        <main id="main" tabIndex={-1} key={path}>
          {view ?? (
            <div className="empty">
              <Leaf />
              <h1>This page isn’t available</h1>
              <button className="btn" onClick={() => go('home', true)}>
                Back home
              </button>
            </div>
          )}
        </main>
        {notice && (
          <div className="toast" role="status">
            <CheckCircle2 />
            {notice.text}
            {notice.action && <button onClick={notice.action}>{notice.label}</button>}
          </div>
        )}
        {error && (
          <div className="toast error-toast" role="alert">
            <span>{error}</span>
            <button aria-label="Dismiss" onClick={() => setError('')}>
              <X />
            </button>
          </div>
        )}
      </div>
    </GardenContext.Provider>
  )
}
createRoot(document.getElementById('app')!).render(<App />)
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !native()) {
  let pendingUpdate = false
  const refreshHome = () => {
    if (
      !pendingUpdate ||
      document.hidden ||
      (location.hash && location.hash !== '#home') ||
      document.querySelector('dialog[open]') ||
      document.activeElement?.matches('input,textarea,select')
    )
      return
    pendingUpdate = false
    location.reload()
  }
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type !== 'sprig-updated') return
    pendingUpdate = true
    refreshHome()
  })
  document.addEventListener('visibilitychange', refreshHome)
  window.addEventListener('hashchange', refreshHome)
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('./sw.js', { scope: './', updateViaCache: 'none' })
      .then(registration => {
        // An iPhone can resume the same standalone window for days.
        let lastCheck = Date.now()
        function checkForUpdates() {
          if (document.hidden || !navigator.onLine || Date.now() - lastCheck < 15 * 60 * 1000) return
          lastCheck = Date.now()
          void registration.update().catch(() => {})
        }
        document.addEventListener('visibilitychange', checkForUpdates)
        window.addEventListener('online', checkForUpdates)
      })
      .catch(() => {})
  })
}
