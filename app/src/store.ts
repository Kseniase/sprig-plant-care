import { clues, drainage, lighting, moisture, knownType, signs, type Answers } from './garden.ts'
import { validReport, type PhotoReport, type VisualSign } from './vision.ts'
import { markOptions } from './evidence.ts'
import { diagnose } from './diagnose.ts'
export const activities = [
  'Checked soil',
  'Watered',
  'Moved',
  'Repotted',
  'Cleaned leaves',
  'Removed pests',
  'Fed',
  'Took a photo',
] as const
export const states = ['Better', 'Same', 'Worse'] as const
export type Trend = (typeof states)[number]
export type JournalEntry = {
  id: string
  date: string
  created: number
  note: string
  photo?: string
  contextPhoto?: string
  trend?: Trend
  actions: string[]
  answers?: Answers
  report?: PhotoReport
  done: string[]
}
export type Plant = {
  id: string
  name: string
  species: string
  room: string
  photo?: string
  created: number
  due: string
  entries: JournalEntry[]
}
export type Garden = {
  format: 'sprig-garden'
  version: 1
  revision: number
  plants: Plant[]
  remind: boolean
  hour: number
}
export const emptyGarden = (): Garden => ({
  format: 'sprig-garden',
  version: 1,
  revision: 0,
  plants: [],
  remind: false,
  hour: 10,
})
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)
const pad = (n: number) => String(n).padStart(2, '0')
export function localDate(date = new Date()) {
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}
export const parseDay = (day: string) => new Date(day + 'T12:00:00')
export function plusDays(day: string, count: number) {
  const d = parseDay(day)
  d.setDate(d.getDate() + count)
  return localDate(d)
}
export function dayGap(day: string, from = localDate()) {
  const n = (value: string) => Date.parse(value + 'T00:00:00Z')
  return Math.round((n(day) - n(from)) / 86400000)
}
export function dateLabel(day: string, long = false) {
  if (!day) return 'No date set'
  const d = parseDay(day)
  return d.toLocaleDateString('en-US', {
    month: long ? 'long' : 'short',
    day: 'numeric',
    year: long || new Date().getFullYear() !== d.getFullYear() ? 'numeric' : undefined,
  })
}
export function dueLabel(day: string, today = localDate()) {
  if (!day) return 'No check-in set'
  const d = dayGap(day, today)
  return d === 0
    ? 'Today'
    : d === 1
      ? 'Tomorrow'
      : d === -1
        ? 'Yesterday'
        : d < 0
          ? -d + ' days overdue'
          : dateLabel(day)
}
export function sortedPlants(plants: Plant[]) {
  return [...plants].sort(
    (a, b) => (a.due || 'z').localeCompare(b.due || 'z') || a.name.localeCompare(b.name),
  )
}
export const latestPlan = (p: Plant) => p.entries.find(e => e.answers)
export const latestPhoto = (p: Plant) => p.photo || p.entries.find(e => e.photo)?.photo
export const sortEntries = (entries: JournalEntry[]) =>
  [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created)
export function validDate(s: unknown): s is string {
  return (
    typeof s === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    !Number.isNaN(parseDay(s).valueOf()) &&
    localDate(parseDay(s)) === s
  )
}
export const validPhoto = (s: unknown) =>
  s === undefined ||
  (typeof s === 'string' && s.length <= 4000000 && /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(s))
function strings(a: unknown, values: readonly string[]): a is string[] {
  return (
    Array.isArray(a) &&
    a.length <= values.length &&
    new Set(a).size === a.length &&
    a.every(i => values.includes(i))
  )
}
export function validAnswers(a: Answers, photoCheck = false) {
  return (
    a &&
    knownType(a.species) &&
    strings(
      a.signs,
      signs.map(s => s.id),
    ) &&
    (a.signs.length > 0 || photoCheck) &&
    (a.unconfirmed === undefined ||
      (photoCheck &&
        strings(a.unconfirmed, a.signs) &&
        a.unconfirmed.every(k => ['yellow', 'brown', 'spots'].includes(k)))) &&
    strings(
      a.clues,
      clues.map(t => t[0]),
    ) &&
    (a.markClues === undefined ||
      (photoCheck &&
        !!a.markClues &&
        typeof a.markClues === 'object' &&
        !Array.isArray(a.markClues) &&
        Object.entries(a.markClues).every(
          ([sign, key]) =>
            Object.hasOwn(markOptions, sign) &&
            a.signs.includes(sign as VisualSign) &&
            !a.unconfirmed?.includes(sign as VisualSign) &&
            markOptions[sign as VisualSign].includes(key) &&
            a.clues.includes(key),
        ))) &&
    moisture.some(t => t[0] === a.moisture) &&
    lighting.some(t => t[0] === a.light) &&
    drainage.some(t => t[0] === a.drain)
  )
}
function isId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-z0-9-]{5,80}$/i.test(id)
}
const str = (value: unknown, max: number) => typeof value === 'string' && value.length <= max
const validTime = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n > 0
export function parseBackup(raw: string): Garden {
  const error = new Error('Choose a complete Sprig backup file. Your current plants are unchanged.')
  let db: Garden
  try {
    db = JSON.parse(raw)
    if (
      db?.format !== 'sprig-garden' ||
      db.version !== 1 ||
      !Array.isArray(db.plants) ||
      !Number.isInteger(db.hour) ||
      db.hour < 0 ||
      db.hour > 23 ||
      typeof db.remind !== 'boolean'
    )
      throw error
    const ids = new Set()
    for (const p of db.plants) {
      if (
        !p ||
        !isId(p.id) ||
        ids.has(p.id) ||
        !str(p.name, 60) ||
        !p.name.trim() ||
        !str(p.room, 60) ||
        !knownType(p.species) ||
        !validPhoto(p.photo) ||
        !validTime(p.created) ||
        (!validDate(p.due) && p.due !== '') ||
        !Array.isArray(p.entries)
      )
        throw error
      ids.add(p.id)
      for (const e of p.entries) {
        if (
          !e ||
          !isId(e.id) ||
          ids.has(e.id) ||
          !validDate(e.date) ||
          !validTime(e.created) ||
          !str(e.note, 4000) ||
          !validPhoto(e.photo) ||
          !validPhoto(e.contextPhoto) ||
          (e.contextPhoto !== undefined && (!e.photo || !e.report)) ||
          (e.trend !== undefined && !states.includes(e.trend)) ||
          !strings(e.actions, activities) ||
          (e.report !== undefined && (!e.photo || !e.answers || !validReport(e.report))) ||
          (e.answers !== undefined && !validAnswers(e.answers, !!e.report)) ||
          !Array.isArray(e.done) ||
          e.done.length > 60 ||
          !e.done.every(k => str(k, 64))
        )
          throw error
        ids.add(e.id)
      }
      p.entries = sortEntries(p.entries)
    }
  } catch {
    throw error
  }
  return { ...db, revision: 0, remind: false }
}
let opening: Promise<IDBDatabase> | undefined
function connect() {
  if (!opening)
    opening = new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('sprig-garden', 1)
      r.onupgradeneeded = () => r.result.createObjectStore('records')
      r.onblocked = () => reject(new Error('Close any other Sprig tabs, then reopen the app.'))
      r.onerror = () => reject(r.error)
      r.onsuccess = () => {
        const db = r.result
        db.onversionchange = () => {
          db.close()
          opening = undefined
        }
        db.onclose = () => {
          opening = undefined
        }
        resolve(db)
      }
    })
  return opening
}
export async function getGarden(): Promise<Garden> {
  if (native()) {
    const result = await bridge()!.postMessage({ type: 'load' })
    if (!result) return emptyGarden()
    if (typeof result !== 'string') throw new Error('Unable to open the garden.')
    const data = JSON.parse(result) as Garden
    if (data.format !== 'sprig-garden' || data.version !== 1 || !Array.isArray(data.plants))
      throw new Error('Unknown garden version.')
    return data
  }
  const db = await connect()
  return new Promise((resolve, reject) => {
    const req = db.transaction('records', 'readonly').objectStore('records').get('garden')
    req.onsuccess = () => resolve(req.result || emptyGarden())
    req.onerror = () => reject(req.error)
  })
}
export async function putGarden(next: Garden): Promise<Garden> {
  if (native()) {
    const data = { ...next, revision: next.revision + 1 }
    const saved = await bridge()!.postMessage({
      type: 'store',
      content: JSON.stringify(data),
      expected: next.revision,
    })
    if (saved !== true) throw new Error('Couldn’t save this garden. Check device storage and try again.')
    return data
  }
  const db = await connect()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('records', 'readwrite')
    const os = tx.objectStore('records')
    const read = os.get('garden')
    let changed = false
    const data = { ...next, revision: next.revision + 1 }
    read.onsuccess = () => {
      if ((read.result?.revision ?? 0) !== next.revision) {
        changed = true
        tx.abort()
        return
      }
      os.put(data, 'garden')
    }
    tx.oncomplete = () => resolve(data)
    tx.onabort = () =>
      reject(
        new Error(
          changed
            ? 'Your garden changed in another tab. Reopen Sprig to see the latest version.'
            : 'Couldn’t save to this device. Check available storage and try again.',
        ),
      )
  })
}
function icsEscape(s: string) {
  return s.replaceAll('\\', '\\\\').replaceAll(';', '\\;').replaceAll(',', '\\,').replace(/\r?\n/g, '\\n')
}
function fold(line: string) {
  const enc = new TextEncoder()
  let bytes = 0,
    out = ''
  for (const c of line) {
    const size = enc.encode(c).length
    if (bytes + size > 74) {
      out += '\r\n '
      bytes = 1
    }
    out += c
    bytes += size
  }
  return out
}
export function calendarFile(plants: Plant[], hour: number) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sprig//Plant Care//EN', 'CALSCALE:GREGORIAN']
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
  for (const plant of plants.filter(p => p.due)) {
    const last = latestPlan(plant)
    const text = last?.answers
      ? diagnose(last.answers).watch
      : 'Inspect the leaves and feel the potting mix before watering.'
    const summary = icsEscape('Check ' + plant.name + (plant.room ? ' · ' + plant.room : ''))
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + plant.id + '-' + plant.due + '@sprig.garden',
      'DTSTAMP:' + stamp,
      'DTSTART:' + plant.due.replaceAll('-', '') + 'T' + pad(hour) + '0000',
      'DURATION:PT10M',
      'SUMMARY:' + summary,
      'DESCRIPTION:' + icsEscape(text),
      'BEGIN:VALARM',
      'TRIGGER:PT0S',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + summary,
      'END:VALARM',
      'END:VEVENT',
    )
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n')
}
declare global {
  interface Window {
    webkit?: { messageHandlers?: { sprig?: { postMessage: (payload: unknown) => Promise<unknown> } } }
    sprigOpenPlant?: (id: string) => void
  }
}
const bridge = () => window.webkit?.messageHandlers?.sprig
export const native = () => !!bridge()
export async function notifyNative(garden: Garden, request = false) {
  if (!native()) return
  const answer = await bridge()?.postMessage({
    type: 'reminders',
    request,
    enabled: garden.remind,
    hour: garden.hour,
    items: garden.plants.filter(p => p.due).map(p => ({ id: p.id, name: p.name, date: p.due })),
  })
  if (answer !== true && garden.remind)
    throw new Error('Enable notifications for Sprig in iPhone Settings to receive alerts.')
}
export async function saveFile(name: string, content: string, type: string, preferShare = false) {
  if (native()) {
    await bridge()!.postMessage({ type: 'save', name, content })
    return
  }
  const file = new File([content], name, { type })
  if (preferShare && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      return
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
