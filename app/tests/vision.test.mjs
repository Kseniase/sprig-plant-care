import test from 'node:test'
import assert from 'node:assert/strict'
import { plantLabels } from '../src/labels.ts'
import { describePhoto, guideFor, qualityCheck, validReport } from '../src/vision.ts'
import { knownType, speciesById, sources, emptyAnswers } from '../src/garden.ts'
import { diagnose } from '../src/diagnose.ts'
import { emptyGarden, parseBackup } from '../src/store.ts'

function image(paint) {
  const data = new Uint8ClampedArray(320 * 320 * 4)
  for (let y = 0; y < 320; y++)
    for (let x = 0; x < 320; x++) data.set([...paint(x, y), 255], (320 * y + x) * 4)
  return data
}
const green = [42, 133, 65]
const yellow = image((x, y) => (((x - 181) / 64) ** 2 + ((y - 109) / 50) ** 2 < 1 ? [218, 180, 30] : green))
function scores(plant = true) {
  const logits = new Float32Array(110).fill(-5)
  logits[plantLabels.indexOf('monstera-deliciosa')] = 8
  const scene = new Float32Array(256 * 150).fill(-6)
  for (let i = 0; i < 256; i++) scene[i * 150 + (plant ? 17 : 0)] = 8
  return { logits, scene, damage: new Float32Array(256).fill(0.9) }
}
test('a mark points to a changed region inside the predicted foliage', () => {
  const result = describePhoto(yellow, scores())
  assert.equal(result.ok, true)
  assert.equal(result.report.guess, 'monstera-deliciosa')
  assert(validReport(result.report))
  assert.deepEqual(
    result.report.marks.map(x => x.sign),
    ['yellow'],
  )
  const mark = result.report.marks[0]
  assert(Math.abs(mark.x * 320 - 181) < 35)
  assert(Math.abs(mark.y * 320 - 109) < 30)
})
test('a confident name alone cannot turn a yellow object into a damaged plant', () => {
  assert.deepEqual(describePhoto(yellow, scores(false)), { ok: false, reason: 'empty' })
  const healthy = scores()
  healthy.damage.fill(0.01)
  assert.deepEqual(describePhoto(yellow, healthy).report.marks, [])
  const ambiguous = scores()
  ambiguous.logits.fill(0)
  const r = describePhoto(yellow, ambiguous).report
  assert.equal(r.guess, undefined)
  assert.deepEqual(r.matches, [])
  assert.equal(r.marks[0].sign, 'yellow')
})
test('an uninterpretable photo gets a retake prompt before inference', () => {
  assert.equal(qualityCheck(new Uint8ClampedArray(12)), 'small')
  assert.equal(qualityCheck(new Uint8ClampedArray(yellow.length)), 'dark')
  assert.equal(qualityCheck(new Uint8ClampedArray(yellow.length).fill(255)), 'bright')
  assert.equal(qualityCheck(new Uint8ClampedArray(yellow.length).fill(126)), 'empty')
  assert.equal(qualityCheck(image(x => [80 + x / 3, 126, 60])), 'blur')
})
test('corrupt outputs and invalid saved coordinates are rejected', () => {
  const broken = scores()
  broken.scene[50] = NaN
  assert.throws(() => describePhoto(yellow, broken), /Incomplete/)
  const report = describePhoto(yellow, scores()).report
  for (const x of [NaN, -0.01, 1.01, '3', null])
    assert(!validReport({ ...report, marks: [{ ...report.marks[0], x }] }))
  assert(!validReport({ ...report, matches: [] }))
  assert(!validReport({ ...report, marks: report.marks.concat(report.marks) }))
  assert(!validReport({ ...report, matches: ['outside-the-catalogue'] }))
})
test('all 110 plant labels lead to care guidance for a baseline, a wet pot and a dry pot', () => {
  assert.equal(new Set(plantLabels).size, 110)
  for (const label of plantLabels) {
    const species = guideFor(label)
    assert(knownType(species), label)
    assert.notEqual(species, 'other')
    assert(sources[speciesById(species).source])
    for (const moisture of ['wet', 'dry', 'unsure']) {
      const plan = diagnose({
        ...emptyAnswers(),
        species,
        signs: moisture === 'unsure' ? [] : ['yellow'],
        moisture,
      })
      assert(plan.steps.length > 0, label)
      assert(plan.references.every(k => sources[k]))
      assert(plan.days > 0)
    }
  }
})
test('a baseline with no marks can be restored only with its photo and valid report', () => {
  const garden = emptyGarden()
  const entry = {
    id: 'one-entry',
    created: 1760000000000,
    date: '2026-12-08',
    note: '',
    actions: [],
    done: [],
    photo: 'data:image/jpeg;base64,/9j/2Q==',
    report: { version: 1, matches: [], marks: [] },
    answers: emptyAnswers(),
  }
  const plant = {
    id: 'one-plant',
    created: 1760000000000,
    name: 'Window',
    room: '',
    species: 'other',
    due: '',
    entries: [entry],
  }
  garden.plants = [plant]
  assert.deepEqual(parseBackup(JSON.stringify(garden)), garden)
  for (const key of ['photo', 'answers', 'report']) {
    plant.entries = [{ ...entry, [key]: undefined }]
    assert.throws(() => parseBackup(JSON.stringify(garden)))
  }
})
