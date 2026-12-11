import test from 'node:test'
import assert from 'node:assert/strict'
import { diagnose } from '../src/diagnose.ts'
import {
  emptyAnswers,
  plants,
  signs,
  clues,
  lighting,
  moisture,
  drainage,
  sources,
  matchPlant,
} from '../src/garden.ts'
import { calendarFile, plusDays, parseBackup, validDate, dayGap, emptyGarden } from '../src/store.ts'
const get = (sign, props = {}) => diagnose({ ...emptyAnswers(), signs: [sign], ...props })
const has = (r, key) => r.steps.some(s => s.key === key)
test('a dry, drooping plant and a wet one get opposite actions', () => {
  const dry = get('droop', { moisture: 'dry', drain: 'yes' })
  assert.equal(dry.key, 'dry')
  assert.ok(has(dry, 'water'))
  const wet = get('droop', { moisture: 'wet' })
  assert.equal(wet.key, 'wet')
  assert.ok(has(wet, 'pause'))
  assert.ok(has(wet, 'wetinspect'))
  assert.ok(!has(wet, 'water'))
  const unsure = get('droop')
  assert.equal(unsure.key, 'unknown')
  assert.ok(has(unsure, 'measure'))
})
test('soft stems come first and wet soil alone is never called rot', () => {
  for (const [water] of moisture)
    for (const [clue] of clues) {
      const plan = get('soft', {
        signs: ['soft', 'pests', 'spots', 'yellow', 'brown', 'drop'],
        moisture: water,
        clues: [clue],
      })
      assert.equal(plan.key, 'root')
      assert.ok(has(plan, 'inspect'))
      assert.ok(!has(plan, 'water'))
      assert.equal(plan.days, 1)
    }
  assert.equal(get('yellow', { moisture: 'wet' }).key, 'wet')
})
test('a sealed pot and dry soil prompt a drainage fix before watering', () => {
  const plan = get('droop', { moisture: 'dry', drain: 'no' })
  assert.ok(plan.steps.findIndex(s => s.key === 'holes') < plan.steps.findIndex(s => s.key === 'water'))
})
test('pest and spreading leaf symptoms preserve both interventions', () => {
  const mixed = get('pests', {
    moisture: 'wet',
    clues: ['spread', 'cotton', 'webs'],
    signs: ['pests', 'spots'],
  })
  for (const key of ['dryLeaves', 'pause', 'drain', 'scout', 'clean']) assert.ok(has(mixed, key))
  assert.equal(mixed.steps.filter(s => s.key === 'isolate').length, 1)
  assert.ok(!mixed.steps.some(s => /damp cloth/.test(s.detail)))
  assert.equal(get('pests', { clues: ['webs'] }).title, 'Spider mites may be present')
  assert.equal(get('pests', { clues: ['flies'], moisture: 'damp' }).key, 'flies')
  assert.equal(get('spots', { light: 'direct', moisture: 'damp', clues: ['bleach'] }).key, 'sun')
  assert.equal(get('slow', { light: 'low', moisture: 'damp' }).key, 'dim')
  assert.equal(get('yellow', { moisture: 'damp', clues: ['aged'] }).key, 'aging')
})
test('water preferences differ for cacti, ferns and orchid bark', () => {
  const cactus = get('droop', { species: 'cactus', moisture: 'dry' }),
    orchid = get('droop', { species: 'orchid', moisture: 'dry' })
  assert.ok(cactus.steps.some(s => s.detail.includes('full dry-down')))
  assert.ok(orchid.steps.some(s => s.detail.includes('bark or moss')))
  assert.match(get('droop', { species: 'fern', moisture: 'wet' }).steps[0].detail, /even moisture/)
  assert.equal(get('curl', { species: 'prayer', moisture: 'damp' }).key, 'fold')
  assert.ok(matchPlant(plants[0], 'split leaf'))
})
test('every plant, sign, light, moisture and drainage combination returns coherent actions', () => {
  let total = 0
  for (const species of ['other', ...plants.map(t => t.id)])
    for (const s of signs)
      for (const [light] of lighting)
        for (const [soil] of moisture)
          for (const [drain] of drainage) {
            const p = get(s.id, { species, moisture: soil, light, drain })
            assert.ok(p.title && p.why && p.watch && p.days >= 1 && p.steps.length >= 2)
            assert.ok(p.references.every(k => sources[k][2].startsWith('https://')))
            assert.equal(new Set(p.steps.map(t => t.key)).size, p.steps.length)
            if (soil !== 'dry' || s.id === 'soft') assert.ok(!has(p, 'water'))
            if (soil === 'wet' && s.id !== 'soft') assert.ok(has(p, 'pause'))
            if (soil === 'unsure' && s.id !== 'soft') assert.ok(has(p, 'measure'))
            if (s.id === 'soft') assert.ok(has(p, 'hold'))
            total++
          }
  assert.equal(total, 7344)
})
test('local dates survive leap years, New Year and daylight saving boundaries', () => {
  assert.equal(plusDays('2024-02-28', 1), '2024-02-29')
  assert.equal(plusDays('2026-03-07', 2), '2026-03-09')
  assert.equal(dayGap('2026-11-02', '2026-10-31'), 2)
  assert.equal(plusDays('2026-12-31', 1), '2027-01-01')
  assert.ok(!validDate('2026-02-30'))
  assert.ok(validDate('2028-02-29'))
})
const base = {
  id: 'plant-1',
  created: 1760000000000,
  room: 'Office',
  species: 'monstera',
  name: 'Moss, Lily; Москва 🌱',
  due: '2027-01-05',
  entries: [],
}
test('calendar export preserves local time, escapes punctuation and folds at UTF-8 boundaries', () => {
  const ics = calendarFile(
    [
      { ...base, name: base.name.repeat(5) },
      { ...base, due: '' },
    ],
    8,
  )
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 1)
  assert.ok(ics.includes('DTSTART:20270105T080000'))
  assert.ok(ics.includes('BEGIN:VALARM'))
  assert.ok(ics.includes('Moss\\, Lily\\;'))
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'))
  assert.ok(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75))
})
test('backups reject damaged entries and executable photo URLs', () => {
  const garden = { ...emptyGarden(), plants: [base] }
  assert.deepEqual(parseBackup(JSON.stringify(garden)), garden)
  for (const invalid of [
    {},
    null,
    [],
    { ...garden, plants: [base, base] },
    { ...garden, plants: [{ ...base, photo: 'javascript:alert(1)' }] },
    { ...garden, plants: [{ ...base, entries: [{ date: '2026-12-12' }] }] },
  ])
    assert.throws(() => parseBackup(JSON.stringify(invalid)))
})
