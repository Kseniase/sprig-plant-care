import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog, traits } from '../src/botany.ts'
import { referenceCounts, referenceLabels, plantLabels } from '../src/labels.ts'
import { matchPlant, compareViews } from '../src/match.ts'
import {
  emptyAnswers,
  searchPlants,
  speciesById,
  knownType,
  sources,
  searchableTypes,
} from '../src/garden.ts'
import { startMarks, reviewMark, toggleSign, confirmed, setClue, amend } from '../src/evidence.ts'
import { guideFor, validReport } from '../src/vision.ts'
import { diagnose } from '../src/diagnose.ts'
import { emptyGarden, parseBackup } from '../src/store.ts'

const yellow = { sign: 'yellow', pattern: 'broad', x: 0.36, y: 0.73 }
const blemish = { sign: 'spots', pattern: 'pale', x: 0.55, y: 0.2 }
const picture = (id, marks = [], alternate = []) => ({
  version: 1,
  marks,
  guess: id,
  matches: [id, ...alternate],
})
const solve = (signs, moisture, clues = [], species = 'monstera') =>
  diagnose({ ...emptyAnswers(), species, signs, moisture, clues })
const keys = plan => plan.steps.map(x => x.key)

test('the fitted columns, source table and plant care directory agree', () => {
  assert.deepEqual(catalog, referenceLabels)
  assert.deepEqual(referenceLabels.slice(0, 110), plantLabels)
  assert.deepEqual(
    JSON.parse(readFileSync(new URL('../scripts/reference-labels.json', import.meta.url))),
    catalog,
  )
  assert.equal(referenceCounts.filter(n => n > 0).length, 155)
  const total = referenceCounts.reduce((n, t) => n + t, 0)
  const records = readFileSync(new URL('../public/licenses/references.csv', import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .slice(1)
  assert.equal(records.length, total)
  const index = JSON.parse(readFileSync(new URL('../specimens/index.json', import.meta.url)))
  let offset = 0
  for (const [i, label] of referenceLabels.entries()) {
    const n = referenceCounts[i]
    const rows = records.slice(offset, offset + n)
    assert(rows.every(s => s.startsWith(label + ',')))
    if (index[label]) assert(rows.some(r => r.includes(',' + index[label] + ',CC0,')))
    offset += n
    const id = guideFor(label),
      guide = speciesById(id)
    assert.notEqual(id, 'other')
    assert(knownType(id))
    assert.equal(guide.label, label)
    assert(guide.shape.length >= 24, label)
    assert(guide.botanicalSource.startsWith('https://'))
    assert(sources[guide.source])
    assert(traits[label].latin)
  }
  assert.equal(Object.keys(index).length, 153)
})
test('search ranks exact names, botanical synonyms and different Monstera species', () => {
  assert.equal(searchPlants('monstera deliciosa')[0].id, 'monstera')
  assert.equal(searchPlants('Monstera adansonii')[0].label, 'monstera-adansonii')
  assert.equal(searchPlants('Dracaena trifasciata')[0].id, 'snake')
  assert.equal(searchPlants('Pilea peperomioides')[0].id, 'pilea')
  assert.equal(searchPlants('Scindapsus pictus')[0].label, 'satin-pothos')
  assert(searchPlants('heart-shaped').length > 1)
  assert.notEqual(guideFor('monstera-deliciosa'), guideFor('monstera-adansonii'))
  assert.notEqual(guideFor('snake-plant'), guideFor('sansevieria-cylindrica'))
  assert.deepEqual(searchPlants('unknown-mystery-zzz'), [])
})

function scoresFor(name) {
  const index = referenceLabels.indexOf(name)
  const s = {
    logits: new Float32Array(110),
    ranking: new Float32Array(catalog.length),
    similarity: new Float32Array(catalog.length),
    neighbors: new Float32Array(referenceCounts.reduce((a, b) => a + b, 0)),
    scene: new Float32Array(256 * 150),
    damage: new Float32Array(256),
  }
  if (index < 110) s.logits[index] = 10
  s.ranking[index] = 0.45
  s.similarity[index] = 0.81
  s.neighbors[referenceCounts.slice(0, index).reduce((a, b) => a + b, 0)] = 13
  return s
}
test('independent views must support an automatic suggestion', () => {
  const fern = scoresFor('boston-fern'),
    aloe = scoresFor('aloe-vera'),
    pilea = scoresFor('pilea-coin')
  assert.equal(matchPlant(fern, fern).guess, 'boston-fern')
  assert.equal(matchPlant(pilea, pilea).guess, 'pilea-coin')
  const disagreement = matchPlant(fern, aloe)
  assert.equal(disagreement.guess, undefined)
  assert(disagreement.matches.includes('boston-fern') && disagreement.matches.includes('aloe-vera'))
  const damaged = { ...fern, damage: new Float32Array(256).fill(0.93) }
  assert.equal(matchPlant(damaged, damaged).guess, undefined)
  const invalid = { ...aloe, neighbors: new Float32Array(10) }
  assert.throws(() => matchPlant(invalid, fern), /Incomplete/)
  const old = { logits: fern.logits, scene: fern.scene, damage: fern.damage }
  assert.equal(matchPlant(old, old).guess, 'boston-fern')
})
test('two camera photos keep pins on the detailed view and surface conflicting names', () => {
  const leaf = picture('pothos-golden', [yellow], ['pilea-coin'])
  const whole = picture('pilea-coin', [blemish], ['pothos-golden'])
  const out = compareViews(leaf, whole)
  assert(validReport(out))
  assert.deepEqual(out.marks, [yellow])
  assert.equal(out.guess, undefined)
  assert.equal(out.pairing, 'different')
  assert.deepEqual(out.matches, ['pilea-coin', 'pothos-golden'])
  const agree = compareViews(leaf, picture('pothos-golden'))
  assert.equal(agree.pairing, 'agree')
  assert.equal(agree.guess, 'pothos-golden')
  assert(!validReport({ ...agree, pairing: 'broken' }))
})
test('an auto marker, a familiar pattern, an old leaf and new yellowing get different advice', () => {
  const raw = startMarks(emptyAnswers(), [yellow])
  assert.deepEqual(confirmed(raw), [])
  assert.equal(diagnose(raw).key, 'verify')
  assert.equal(diagnose(amend(raw, { moisture: 'dry' })).key, 'verify')
  const ignored = reviewMark(raw, 'yellow', 'ignore')
  assert.equal(diagnose(ignored).key, 'baseline')
  assert.deepEqual(startMarks(ignored, [yellow], [yellow]).signs, [])
  const aging = reviewMark(raw, 'yellow', 'aged')
  assert.equal(diagnose(aging).key, 'aging')
  assert.equal(diagnose(reviewMark(aging, 'yellow', 'young')).key, 'veins')
  const several = reviewMark(aging, 'yellow', 'many')
  assert.deepEqual(several.clues, ['many'])
  assert.equal(diagnose({ ...several, moisture: 'wet' }).key, 'wet')
  assert.deepEqual(reviewMark(several, 'yellow', 'ignore').clues, [])
  assert.deepEqual(startMarks(toggleSign(raw, 'droop'), [blemish]).signs, ['droop', 'spots'])
})
test('moisture history, how a patch feels, and pest evidence change the next step', () => {
  assert.equal(solve(['yellow'], 'wet', ['recent']).key, 'draining')
  assert.equal(solve(['yellow'], 'wet', ['persistent']).key, 'wet')
  assert.equal(solve(['droop'], 'damp', ['after']).key, 'root-check')
  assert.equal(solve(['brown'], 'damp', ['crisp']).key, 'tips')
  assert.equal(solve(['brown'], 'damp', ['stable']).key, 'stable-patch')
  assert.equal(solve(['spots'], 'dry', ['spread']).key, 'spread')
  assert.equal(solve(['spots'], 'damp', ['bleach']).key, 'sun')
  const coating = reviewMark(startMarks(emptyAnswers(), [blemish]), 'spots', 'powder')
  assert.equal(diagnose(coating).key, 'mildew')
  assert.equal(diagnose(reviewMark(coating, 'spots', 'ignore')).key, 'baseline')
  assert.match(solve(['pests'], 'unsure', ['bumps', 'sticky']).title, /scale/)
  assert.match(solve(['pests'], 'unsure', ['cotton', 'sticky']).title, /mealybugs/)
  assert.match(solve(['pests'], 'unsure', ['silver']).title, /Thrips/)
  assert.match(solve(['pests'], 'unsure', ['webs']).title, /Spider mites/)
  assert.equal(solve(['pests'], 'unsure', ['sticky'], 'id-sundew').urgent, false)
  assert(!keys(solve(['soft'], 'dry', ['shrivel'])).includes('water'))
  assert.deepEqual(setClue(['aged', 'stable', 'after'], 'young'), ['stable', 'after', 'young'])
  const wet = { ...emptyAnswers(), moisture: 'wet', clues: ['persistent', 'after'], signs: ['droop'] }
  assert.deepEqual(amend(wet, { moisture: 'dry' }).clues, [])
})
test('every profile has a usable wet and dry plan, including unusual watering needs', () => {
  for (const plant of searchableTypes) {
    for (const soil of ['dry', 'damp', 'wet', 'unsure']) {
      for (const signs of [[], ['yellow'], ['brown'], ['droop'], ['pests'], ['soft']]) {
        const plan = solve(signs, soil, [], plant.id)
        assert(plan.title && plan.why && plan.watch && plan.steps.length >= 2, plant.id)
        assert.equal(new Set(keys(plan)).size, plan.steps.length, plant.id)
        assert(
          plan.references.every(k => sources[k]),
          plant.id,
        )
        if (soil !== 'dry' || signs.includes('soft')) assert(!keys(plan).includes('water'), plant.id)
        if (signs.includes('soft')) assert(plan.urgent, plant.id)
      }
    }
  }
})
test('the journal round-trips two pictures and unconfirmed marks alongside old entries', () => {
  const jpeg = 'data:image/jpeg;base64,/9j/2Q=='
  const garden = emptyGarden()
  const entry = {
    id: 'entry-001',
    created: 1,
    date: '2026-12-12',
    note: '',
    actions: [],
    done: [],
    photo: jpeg,
    contextPhoto: jpeg,
    answers: startMarks(emptyAnswers(), [yellow]),
    report: compareViews(picture('pilea-coin', [yellow]), picture('pilea-coin')),
  }
  const old = {
    ...entry,
    id: 'entry-002',
    answers: { ...emptyAnswers(), signs: ['yellow'] },
    report: picture('monstera-deliciosa', [yellow]),
  }
  delete old.contextPhoto
  garden.plants = [
    { id: 'plant-001', created: 1, name: 'Desk', species: 'other', room: '', due: '', entries: [entry, old] },
  ]
  assert.deepEqual(parseBackup(JSON.stringify(garden)), garden)
  entry.contextPhoto = 'https://example.invalid/photo'
  assert.throws(() => parseBackup(JSON.stringify(garden)))
  entry.contextPhoto = jpeg
  entry.answers.unconfirmed = ['spots']
  assert.throws(() => parseBackup(JSON.stringify(garden)))
})

test('fresh watering, persistent wilt and changes on several leaves get distinct checks', () => {
  const fresh = solve(['droop'], 'wet', ['recent'])
  assert.equal(fresh.key, 'draining')
  assert.equal(fresh.urgent, false)
  assert.equal(solve(['droop'], 'wet', ['recent', 'after']).key, 'root-check')
  assert.equal(solve(['droop'], 'wet', ['persistent', 'after']).key, 'wet')
  assert.equal(solve(['yellow'], 'damp', ['many']).key, 'multiple')
  assert.equal(solve(['yellow'], 'damp', ['many', 'webs']).key, 'pests')
  const dry = amend({ ...emptyAnswers(), moisture: 'dry', clues: ['shrivel'] }, { moisture: 'damp' })
  assert.deepEqual(dry.clues, [])
  const spots = reviewMark(
    startMarks(emptyAnswers(), [blemish, { ...blemish, sign: 'brown' }]),
    'spots',
    'spread',
  )
  const ignored = reviewMark(spots, 'spots', 'ignore')
  assert.equal(diagnose(ignored).key, 'verify')
  const mixed = solve(['pests', 'spots'], 'damp', ['cotton', 'powder'])
  assert(!mixed.steps.some(s => s.detail.includes('damp cloth')))
})

test('two distinct pins keep their own answers when edited or dismissed', () => {
  const both = startMarks(emptyAnswers(), [blemish, { ...blemish, sign: 'brown' }])
  const first = reviewMark(both, 'brown', 'crisp')
  const second = reviewMark(first, 'spots', 'spread')
  assert.deepEqual(second.markClues, { brown: 'crisp', spots: 'spread' })
  assert.equal(diagnose(second).key, 'spread')
  assert.deepEqual(reviewMark(second, 'spots', 'ignore').clues, ['crisp'])
  assert.equal(diagnose(reviewMark(second, 'spots', 'ignore')).key, 'tips')
  const changed = reviewMark(second, 'spots', 'powder')
  assert.deepEqual([...changed.clues].sort(), ['crisp', 'powder'])
  assert.equal(diagnose(changed).key, 'mildew')
  const shared = reviewMark(second, 'brown', 'spread')
  assert.deepEqual(reviewMark(shared, 'spots', 'ignore').clues, ['spread'])
  assert.deepEqual(amend(changed, { clues: ['crisp'] }).markClues, { brown: 'crisp' })
  const ignored = reviewMark(first, 'spots', 'ignore')
  assert.deepEqual(startMarks(ignored, [blemish]).unconfirmed, ['spots'])
})
