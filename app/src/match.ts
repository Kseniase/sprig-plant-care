import { plantLabels, referenceCounts, referenceLabels } from './labels.ts'
import type { PlantLabel } from './botany.ts'
import type { PhotoReport, Scores } from './vision.ts'

type Prediction = Pick<PhotoReport, 'guess' | 'matches'>
const size = referenceLabels.length
const nRefs = referenceCounts.reduce((a, b) => a + b, 0)

export function softmax(input: Float32Array, start = 0, n = input.length, weight = 1) {
  let best = -Infinity
  for (let i = start; i < start + n; i++) best = Math.max(best, input[i])
  const out = new Float32Array(n)
  let sum = 0
  for (let i = 0; i < n; i++) {
    out[i] = Math.exp((input[i + start] - best) * weight)
    sum += out[i]
  }
  for (let i = 0; i < n; i++) out[i] /= sum
  return out
}

// Two pairs in the original label list describe the same botanical group.
// Pool the evidence so aliases never occupy two places in a short list.
function pool(input: Float32Array) {
  const out = new Float32Array(size)
  out.set(input)
  for (const [a, b] of [
    ['dieffenbachia', 'dumb-cane'],
    ['aglaonema', 'chinese-evergreen-red'],
  ] as const) {
    const source = referenceLabels.indexOf(b)
    out[referenceLabels.indexOf(a)] += out[source]
    out[source] = 0
  }
  return out
}
function order(scores: Float32Array) {
  return Array.from(scores.keys()).sort((a, b) => scores[b] - scores[a])
}
function best(scores: Float32Array) {
  return scores.indexOf(Math.max(...scores))
}
function mix(a: Float32Array, b: Float32Array) {
  return a.map((v, i) => 0.4 * v + 0.6 * b[i])
}
function neighbors(raw: Float32Array) {
  const votes = softmax(raw)
  let i = 0
  const grouped = new Float32Array(size)
  referenceCounts.forEach((count, k) => {
    for (let j = 0; j < count; j++) grouped[k] += votes[i++]
  })
  return pool(grouped)
}
function combine(head: Float32Array, nearby: Float32Array, rank: Float32Array, similarity: Float32Array) {
  const relative = pool(softmax(rank, 0, size, 24))
  const typical = pool(softmax(similarity, 0, size, 17))
  return head.map((p, i) => 0.44 * p + 0.56 * (0.58 * nearby[i] + 0.32 * relative[i] + 0.1 * typical[i]))
}
type Full = Scores & { ranking: Float32Array; similarity: Float32Array; neighbors: Float32Array }
function hasRefs(s: Scores): s is Full {
  if (!s.ranking && !s.similarity && !s.neighbors) return false
  if (
    s.ranking?.length !== size ||
    s.similarity?.length !== size ||
    s.neighbors?.length !== nRefs ||
    !s.ranking.every(Number.isFinite) ||
    !s.similarity.every(Number.isFinite) ||
    !s.neighbors.every(Number.isFinite)
  )
    throw new Error('Incomplete reference analysis')
  return true
}

// Scores are relative votes among a limited set of plants, not confidence
// percentages. A lead alone is insufficient to select the plant automatically.
export function matchPlant(full: Scores, crop?: Scores): Prediction {
  const a = pool(softmax(full.logits, 0, plantLabels.length))
  const b = crop ? pool(softmax(crop.logits, 0, plantLabels.length)) : a
  const head = mix(a, b)
  if (!crop || !hasRefs(full) || !hasRefs(crop)) {
    const [i, j, k] = order(head)
    return {
      matches: [i, j, k].filter(t => head[t] >= 0.095).map(t => referenceLabels[t]),
      guess: head[i] >= 0.42 && head[i] - head[j] >= 0.12 ? referenceLabels[i] : undefined,
    }
  }
  const base = combine(a, neighbors(full.neighbors), full.ranking, full.similarity)
  const detail = combine(b, neighbors(crop.neighbors), crop.ranking, crop.similarity)
  const combinedNeighbors = mix(full.neighbors, crop.neighbors)
  const nearby = neighbors(combinedNeighbors)
  const ranking = mix(full.ranking, crop.ranking)
  const similar = mix(full.similarity, crop.similarity)
  const votes = combine(head, nearby, ranking, similar)
  const [i, j, k] = order(votes)
  const both = best(base) === i && best(detail) === i
  const family = referenceCounts[i] > 0
  // Measure the absolute match too. A strong winner among 168 poor
  // candidates can otherwise give a convincing name to an unfamiliar leaf.
  const start = referenceCounts.slice(0, i).reduce((sum, n) => sum + n, 0)
  const closest = family
    ? (Math.max(...combinedNeighbors.subarray(start, start + referenceCounts[i])) +
        0.73 * Math.log(referenceCounts[i])) /
      18
    : 0
  const familiar =
    similar[i] > 0.53 ||
    closest > 0.61 ||
    ranking[i] > 0.3 ||
    (Math.max(...full.damage) < 0.8 && closest > 0.56 && similar[i] > 0.4)
  const rankSupports = best(ranking) === i
  const corroborated = family
    ? familiar &&
      best(nearby) === i &&
      (rankSupports || best(head) === i) &&
      (ranking[i] >= 0.2 || (nearby[i] >= 0.31 && rankSupports)) &&
      similar[i] > 0.29
    : i < plantLabels.length && a[i] > 0.7 && b[i] > 0.7
  // A close-up dominated by abnormal tissue has little information about
  // typical leaf shape. Offer comparisons and ask for the whole plant.
  const obscured = full.damage.filter(d => d > 0.7).length > full.damage.length / 3
  const added = i >= plantLabels.length
  const clear =
    !obscured && both && corroborated && votes[i] >= (added ? 0.26 : 0.29) && votes[i] - votes[j] >= 0.105
  const plausible = votes[i] >= 0.085 && (similar[i] > 0.21 || nearby[i] > 0.18 || head[i] > 0.3)
  const matches =
    plausible || clear ? [i, j, k].filter(n => votes[n] >= 0.014).map(n => referenceLabels[n]) : []
  return { matches, guess: clear ? referenceLabels[i] : undefined }
}

// The whole photo is better for habit and leaf arrangement. Keep every pin
// attached to the detailed photo that produced it. Never average coordinates
// between pictures of different parts of the plant.
export function compareViews(leaf: PhotoReport, whole: PhotoReport): PhotoReport {
  const lead = whole.guess ?? whole.matches[0]
  const other = leaf.guess ?? leaf.matches[0]
  const agree = !!lead && lead === other
  const different =
    !!lead &&
    !!other &&
    !agree &&
    (!!(whole.guess && leaf.guess) || (!whole.matches.includes(other) && !leaf.matches.includes(lead)))
  const ordered = new Set<PlantLabel>()
  for (const name of [lead, other, ...whole.matches, ...leaf.matches]) if (name) ordered.add(name)
  const guess = different ? undefined : (whole.guess ?? (agree || !lead ? leaf.guess : undefined))
  return {
    version: 1,
    marks: leaf.marks,
    matches: [...ordered].slice(0, 3),
    guess,
    pairing: different ? 'different' : agree ? 'agree' : lead ? 'whole' : 'detail',
  }
}
