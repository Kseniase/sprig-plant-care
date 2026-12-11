import { PhotoHero } from './PhotoTools.tsx'
import { useState } from 'react'
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Droplets,
  Flower2,
  HeartPulse,
  House,
  Leaf,
  Plus,
  Settings2,
  Stethoscope,
  Sun,
  Shovel,
  Wind,
} from 'lucide-react'
import { guides, plants, searchableTypes, speciesById, matchPlant } from './garden.ts'
import { dueLabel, latestPlan, sortedPlants, type Plant } from './store.ts'
import { diagnose } from './diagnose.ts'
import { Art, asset, Logo, PageHead, Portrait, References, SearchBox, Signs, useApp } from './ui.tsx'

const tabs = [
  ['home', 'Home', House],
  ['plants', 'My plants', Flower2],
  ['calendar', 'Calendar', CalendarDays],
  ['guide', 'Guide', BookOpen],
] as const
export function Navigation({ section }: { section: string }) {
  const { go, garden, today } = useApp()
  const count = garden.plants.filter(p => p.due && p.due <= today).length
  return (
    <header className={'main-header' + (section === 'home' ? '' : ' inner-header')}>
      <button className="logo-button" onClick={() => go('home')} aria-label="Sprig home">
        <Logo />
      </button>
      <nav aria-label="Main">
        {tabs.map(([path, label, Icon]) => (
          <button
            className="nav-item"
            aria-current={path === section ? 'page' : undefined}
            key={path}
            onClick={() => go(path)}
          >
            <span className="nav-icon">
              <Icon strokeWidth={path === section ? 2.35 : 1.85} />
              {path === 'calendar' && count > 0 && (
                <span className="badge" aria-label={count + ' due'}>
                  {count}
                </span>
              )}
            </span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <button className="round gear" aria-label="Settings" onClick={() => go('settings')}>
        <Settings2 />
      </button>
    </header>
  )
}
export function PlantRow({ plant, check = false }: { plant: Plant; check?: boolean }) {
  const { go, today } = useApp()
  const due = plant.due && plant.due <= today
  const last = latestPlan(plant)
  return (
    <button className="row plant-row" onClick={() => go('plant/' + plant.id)}>
      <Portrait plant={plant} />
      <span className="grow">
        <strong>{plant.name}</strong>
        <small>
          {check && last?.answers
            ? diagnose(last.answers).title
            : plant.room || speciesById(plant.species).name}
        </small>
      </span>
      {plant.due && <span className={due ? 'time due' : 'time'}>{dueLabel(plant.due, today)}</span>}
      <ChevronRight />
    </button>
  )
}
function MyShelf() {
  const { garden, go, today } = useApp()
  const all = sortedPlants(garden.plants)
  const due = all.filter(p => p.due && p.due <= today)
  return (
    <section className={all.length ? 'shelf' : 'shelf first-plant'}>
      <div className="section-head">
        <h2>{due.length ? 'Due for a check' : 'My plants'}</h2>
        {all.length > 0 && (
          <button className="text-btn" onClick={() => go(due.length ? 'calendar' : 'plants')}>
            {due.length ? 'Calendar' : 'See all'}
          </button>
        )}
      </div>
      {all.length === 0 ? (
        <button onClick={() => go('add')} className="empty-shelf">
          <span className="shelf-pic">
            <img src={asset('plant-1.webp')} alt="" />
          </span>
          <span className="grow">
            <strong>Add your first plant</strong>
            <small>Save care plans and track progress.</small>
          </span>
          <span className="plus-mark">
            <Plus />
          </span>
        </button>
      ) : (
        <div className="panel list">
          {(due.length ? due : all).slice(0, 3).map(p => (
            <PlantRow key={p.id} plant={p} check={!!due.length} />
          ))}
          <button className="text-btn add-row" onClick={() => go('add')}>
            <Plus size={18} />
            Add a plant
          </button>
        </div>
      )}
    </section>
  )
}
function Reading() {
  const { go } = useApp()
  return (
    <section className="reading">
      <div className="section-head">
        <h2>Care essentials</h2>
        <button className="text-btn" onClick={() => go('guide')}>
          View guide
        </button>
      </div>
      <div className="panel list">
        {guides.map((g, i) => {
          const Icon = [Droplets, Sun, Leaf, Shovel][i]
          return (
            <button key={g.id} className="row guide-row" onClick={() => go('read/' + g.id)}>
              <span className={'guide-icon guide-' + i}>
                <Icon size={23} />
              </span>
              <span className="grow">
                <strong>{g.title}</strong>
                <small>{g.subtitle}</small>
              </span>
              <ChevronRight />
            </button>
          )
        })}
      </div>
    </section>
  )
}
export function Home() {
  const { start, go, garden, today } = useApp()
  const due = garden.plants.some(p => p.due && p.due <= today)
  return (
    <div className={'home-layout' + (due ? ' has-due' : '')}>
      <div className="home-primary">
        <PhotoHero />
        <section className="home-signs">
          <div className="section-head">
            <h2>Check by symptom</h2>
            <button className="text-btn" onClick={() => go('symptoms')}>
              See all
            </button>
          </div>
          <Signs pick={s => start(undefined, s)} />
        </section>
      </div>
      <div className="home-aside">
        <MyShelf />
        <Reading />
      </div>
    </div>
  )
}
export function AllSigns() {
  const { start, go } = useApp()
  return (
    <div className="narrow">
      <PageHead title="Symptoms" back={() => go('home')} />
      <p className="lead">Choose a change you’ve noticed. You can add more during the checkup.</p>
      <Signs all pick={s => start(undefined, s)} />
      <button className="btn full mt" onClick={() => start()}>
        <Stethoscope />
        Start checkup
      </button>
    </div>
  )
}
export function MyPlants() {
  const { garden, go, scan, today } = useApp()
  const [query, setQuery] = useState('')
  const [dueOnly, setDue] = useState(false)
  const dueCount = garden.plants.filter(p => p.due && p.due <= today).length
  const results = sortedPlants(garden.plants).filter(
    p =>
      (!dueOnly || (p.due && p.due <= today)) &&
      [p.name, p.room, speciesById(p.species).name]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  )
  return (
    <div className="main-page">
      <PageHead
        title="My plants"
        action={
          <button onClick={() => go('add')} aria-label="Add a plant" className="round primary">
            <Plus />
          </button>
        }
      />
      {garden.plants.length === 0 ? (
        <div className="empty big-empty">
          <div className="empty-plants">
            {[2, 0, 1].map(i => (
              <img key={i} alt="" src={asset('plant-' + i + '.webp')} />
            ))}
          </div>
          <h2>Who’s growing at home?</h2>
          <p>Add a plant to save photos, log care and see what changes between check-ins.</p>
          <button onClick={() => go('add')} className="btn">
            <Plus />
            Add your first plant
          </button>
          <button className="text-btn" onClick={() => scan()}>
            Check a photo
          </button>
        </div>
      ) : (
        <>
          <div className="toolbar">
            <SearchBox value={query} onChange={setQuery} placeholder="Search plants or rooms" />
            <div className="chips">
              <button className="chip" aria-pressed={!dueOnly} onClick={() => setDue(false)}>
                All plants · {garden.plants.length}
              </button>
              <button className="chip" aria-pressed={dueOnly} onClick={() => setDue(true)}>
                Due now · {dueCount}
              </button>
            </div>
          </div>
          <div className="plant-grid">
            {results.map(p => {
              const plan = latestPlan(p),
                last = p.entries[0]
              return (
                <button className="plant-tile" key={p.id} onClick={() => go('plant/' + p.id)}>
                  <Portrait plant={p} large />
                  <span className="tile-body">
                    <strong>{p.name}</strong>
                    <small>{p.room || speciesById(p.species).name}</small>
                    {plan?.answers && (
                      <span className="tile-plan">
                        {last?.trend ? last.trend + ' · ' : ''}
                        {diagnose(plan.answers).title}
                      </span>
                    )}
                    {p.due ? (
                      <span className={'tile-status ' + (p.due <= today ? 'due' : '')}>
                        <CalendarDays size={15} />
                        {dueLabel(p.due, today)}
                      </span>
                    ) : (
                      <span className="tile-status">
                        {last?.trend || (plan ? 'Plan saved' : 'No date set')}
                      </span>
                    )}
                  </span>
                </button>
              )
            })}
          </div>
          {!results.length && (
            <div className="empty">
              <Check />
              <h2>{query ? 'No matches' : 'All caught up'}</h2>
              <p>{query ? 'Try a different name or room.' : 'There are no plants waiting for a check-in.'}</p>
              <button
                className="text-btn"
                onClick={() => {
                  setQuery('')
                  setDue(false)
                }}
              >
                Show all plants
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
export function CareGuide() {
  const { go } = useApp()
  const [q, setQ] = useState('')
  const filtered = (q.trim() ? searchableTypes : plants).filter(p => matchPlant(p, q))
  const articles = guides.filter(g =>
    [g.title, g.subtitle, ...g.tips.flat()].join(' ').toLowerCase().includes(q.toLowerCase().trim()),
  )
  return (
    <div className="main-page">
      <PageHead title="Care guide" />
      <SearchBox value={q} onChange={setQ} placeholder="Search by plant, leaf shape or topic" />
      {articles.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Quick reads</h2>
          </div>
          <div className="guide-grid">
            {articles.map(g => (
              <button key={g.id} className="topic" onClick={() => go('read/' + g.id)}>
                <img src={asset('plant-' + g.art + '.webp')} alt="" />
                <strong>{g.title}</strong>
              </button>
            ))}
          </div>
        </section>
      )}
      {filtered.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Plant library</h2>
            <span className="subtle">
              {filtered.length} {filtered.length === 1 ? 'plant' : 'plants'}
            </span>
          </div>
          <div className="library">
            {filtered.map(p => (
              <button key={p.id} className="row" onClick={() => go('species/' + p.id)}>
                <Art species={p.id} />
                <span className="grow">
                  <strong>{p.name}</strong>
                  <small>{p.latin}</small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
        </section>
      )}
      {!filtered.length && !articles.length && (
        <div className="empty">
          <Leaf />
          <h2>No matches yet</h2>
          <p>Try “fern”, “yellow” or “heart-shaped”. You can also check a plant without knowing its name.</p>
          <button className="btn soft" onClick={() => go('symptoms')}>
            View symptoms
          </button>
        </div>
      )}
    </div>
  )
}
export function Basics({ id }: { id: string }) {
  const p = speciesById(id)
  return (
    <div className="basics">
      {(
        [
          [Droplets, 'Water', p.water],
          [Sun, 'Light', p.light],
          [Wind, 'What to watch', p.tip],
        ] as const
      ).map(([Icon, t, detail]) => (
        <div key={t} className="basic">
          <span>
            <Icon size={21} />
          </span>
          <div>
            <h3>{t}</h3>
            <p>{detail}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
export function PlantGuide({ id }: { id: string }) {
  const { scan, go } = useApp()
  const p = speciesById(id)
  return (
    <div className="narrow">
      <PageHead title="Plant profile" back={() => go('guide')} />
      <div className="profile-card">
        <Art species={id} large />
        <h2>{p.name}</h2>
        <em>{p.latin}</em>
        <p>{p.shape}</p>
      </div>
      <div className="two-actions">
        <button className="btn" onClick={() => go('add/' + p.id)}>
          <Plus />
          Add plant
        </button>
        <button className="btn soft" onClick={() => scan(undefined, undefined, p.id)}>
          <HeartPulse />
          Photo check
        </button>
      </div>
      <Basics id={id} />
      <References list={[...new Set([p.source, 'water', 'light'] as const)]} />
    </div>
  )
}
export function Article({ id }: { id: string }) {
  const { scan, go } = useApp()
  const g = guides.find(g => g.id === id) ?? guides[0]
  return (
    <article className="narrow">
      <PageHead title="Care guide" back={() => go('guide')} />
      <div className="article-head">
        <div>
          <h1>{g.title}</h1>
          <p>{g.subtitle}</p>
        </div>
        <img src={asset('plant-' + g.art + '.webp')} alt="" />
      </div>
      <div className="story">
        {g.tips.map(([title, copy]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{copy}</p>
          </section>
        ))}
      </div>
      <button onClick={() => scan()} className="btn full">
        <Stethoscope />
        Check a photo
      </button>
      <References list={[g.source]} />
    </article>
  )
}
