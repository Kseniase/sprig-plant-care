import { plantLabels } from './labels.ts'

export type VisualSign = 'yellow' | 'brown' | 'spots'
export type Mark = {
  sign: VisualSign
  x: number
  y: number
  pattern: 'patch' | 'speckles' | 'edge' | 'broad'
}
export type PlantLabel = (typeof plantLabels)[number]
export type PhotoReport = {
  version: 1
  marks: Mark[]
  matches: PlantLabel[]
  guess?: PlantLabel
}
export type PictureIssue = 'dark' | 'bright' | 'blur' | 'small' | 'empty' | 'distant'
export type PictureResult = { ok: false; reason: PictureIssue } | { ok: true; report: PhotoReport }
export type Scores = { logits: Float32Array; scene: Float32Array; damage: Float32Array }
export const guideFor = (id?: string) =>
  (
    ({
      'monstera-deliciosa': 'monstera',
      'monstera-adansonii': 'monstera',
      'monstera-dubia': 'monstera',
      'pothos-golden': 'pothos',
      'snake-plant': 'snake',
      'sansevieria-cylindrica': 'snake',
      'zz-plant': 'zz',
      'peace-lily': 'peace',
      'spider-plant': 'spider',
      'rubber-plant': 'rubber',
      'fiddle-leaf-fig': 'fiddle',
      echeveria: 'echeveria',
      'aloe-vera': 'aloe',
      'jade-plant': 'jade',
      'bunny-ears-cactus': 'cactus',
      'golden-barrel-cactus': 'cactus',
      'boston-fern': 'fern',
      'prayer-plant-maranta': 'prayer',
      'orchid-phalaenopsis': 'orchid',
    }) as Record<string, string>
  )[id ?? ''] || (id && plantLabels.includes(id as PlantLabel) ? 'id-' + id : 'other')
const names: Record<string, string> = {
  'monstera-deliciosa': 'Monstera',
  'monstera-adansonii': 'Monstera',
  'monstera-dubia': 'Monstera',
  'pothos-golden': 'Golden pothos',
  'orchid-phalaenopsis': 'Moth orchid',
  'prayer-plant-maranta': 'Prayer plant',
  'zz-plant': 'ZZ plant',
  calathea: 'Calathea',
  'bromeliad-guzmania': 'Guzmania bromeliad',
  'bromeliad-aechmea': 'Aechmea bromeliad',
  'bromeliad-neoregelia': 'Neoregelia bromeliad',
  'anthurium-flamingo': 'Flamingo flower',
  'anthurium-andraeanum': 'Anthurium',
  'begonia-flowering': 'Flowering begonia',
  'air-plant-tillandsia': 'Air plant',
  'philodendron-heartleaf': 'Heartleaf philodendron',
  'chrysanthemum-pot': 'Chrysanthemum',
  'umbrella-tree-dwarf': 'Dwarf umbrella tree',
  'wandering-jew-purple': 'Purple heart',
  'birds-nest-fern': 'Bird’s nest fern',
  'rabbits-foot-fern': 'Rabbit’s foot fern',
  'pitcher-plant-nepenthes': 'Tropical pitcher plant',
  'ficus-ginseng': 'Ginseng ficus',
  'cast-iron-plant': 'Cast-iron plant',
  'sansevieria-cylindrica': 'Cylindrical snake plant',
  'fiddle-leaf-fig': 'Fiddle-leaf fig',
  'haworthia-zebra': 'Zebra haworthia',
  'chinese-evergreen-red': 'Red Chinese evergreen',
  'venus-flytrap': 'Venus flytrap',
  'alocasia-amazonica': 'Amazonian elephant ear',
  'lily-of-the-valley': 'Lily of the valley',
  'dracaena-fragrans': 'Corn plant',
  'dracaena-marginata': 'Dragon tree',
  'syngonium-podophyllum': 'Arrowhead plant',
  'tradescantia-zebrina': 'Inch plant',
  aglaonema: 'Chinese evergreen',
  'philodendron-selloum': 'Tree philodendron',
  'philodendron-erubescens': 'Blushing philodendron',
  'begonia-maculata': 'Polka dot begonia',
}
export function displayLabel(id?: string) {
  if (!id) return 'Houseplant'
  return names[id] || id.charAt(0).toUpperCase() + id.slice(1).replaceAll('-', ' ')
}
export function validReport(v: PhotoReport) {
  return (
    !!v &&
    v.version === 1 &&
    Array.isArray(v.matches) &&
    v.matches.length <= 3 &&
    new Set(v.matches).size === v.matches.length &&
    v.matches.every(x => plantLabels.includes(x)) &&
    (v.guess === undefined || v.matches.includes(v.guess)) &&
    Array.isArray(v.marks) &&
    v.marks.length <= 3 &&
    new Set(v.marks.map(m => m?.sign)).size === v.marks.length &&
    v.marks.every(
      m =>
        m &&
        ['yellow', 'brown', 'spots'].includes(m.sign) &&
        ['patch', 'speckles', 'edge', 'broad'].includes(m.pattern) &&
        [m.x, m.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1),
    )
  )
}

const N = 320,
  count = N * N
export function qualityCheck(rgba: Uint8ClampedArray): PictureIssue | undefined {
  if (rgba.length !== count * 4) return 'small'
  let total = 0,
    squares = 0,
    edges = 0,
    clipped = 0
  const light = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const v = 0.26 * rgba[i * 4] + 0.61 * rgba[i * 4 + 1] + 0.13 * rgba[i * 4 + 2]
    light[i] = v
    total += v
    squares += v * v
    if (v > 249) clipped++
    if (i > N && i % N !== 0) edges += Math.abs(v - light[i - 1]) + Math.abs(v - light[i - N])
  }
  const mean = total / count
  if (mean < 24) return 'dark'
  if (mean > 242 || clipped / count > 0.89) return 'bright'
  if (squares / count - mean * mean < 36) return 'empty'
  if (edges / count < 1.55) return 'blur'
}
function softmax(input: Float32Array, start: number, n: number) {
  let best = -Infinity,
    sum = 0
  for (let i = start; i < start + n; i++) best = Math.max(best, input[i])
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    out[i] = Math.exp(input[i + start] - best)
    sum += out[i]
  }
  for (let i = 0; i < n; i++) out[i] /= sum
  return out
}
function suggest(logits: Float32Array) {
  const prob = softmax(logits, 0, plantLabels.length)
  const grouped = new Map<string, { name: PlantLabel; score: number; strongest: number }>()
  plantLabels.forEach((name, i) => {
    const key = displayLabel(name)
    const prev = grouped.get(key)
    grouped.set(key, {
      name: prev && prev.strongest > prob[i] ? prev.name : name,
      score: (prev?.score || 0) + prob[i],
      strongest: Math.max(prev?.strongest || 0, prob[i]),
    })
  })
  const list = Array.from(grouped.values()).sort((a, b) => b.score - a.score)
  const best = list[0]
  const matches = list
    .slice(0, 3)
    .filter(v => v.score >= 0.095)
    .map(v => v.name)
  const guess = best.score >= 0.42 && best.score - list[1].score >= 0.12 ? best.name : undefined
  return { matches, guess }
}
// Upsample the learned patch maps using pixel centers. The image is projected
// to a square for inference. Output coordinates are fractions of the original.
function gridAt(grid: Float32Array, x: number, y: number) {
  const gx = Math.min(15, Math.max(0, (x + 0.5) / 20 - 0.5))
  const gy = Math.min(15, Math.max(0, (y + 0.5) / 20 - 0.5))
  const left = gx | 0,
    top = gy | 0,
    right = Math.min(15, left + 1),
    bottom = Math.min(15, top + 1)
  const dx = gx - left,
    dy = gy - top
  return (
    (grid[16 * top + left] * (1 - dx) + grid[16 * top + right] * dx) * (1 - dy) +
    (grid[16 * bottom + left] * (1 - dx) + grid[16 * bottom + right] * dx) * dy
  )
}
const round = (n: number) => Math.round(n * 10000) / 10000
type BlobInfo = {
  area: number
  width: number
  height: number
  x: number
  y: number
  damage: number
  plant: number
  surround: number
  contrast: number
  center: number
  sat: number
  hue: number
  dark: number
  leafEdge: number
}
type Candidate = { mark: Mark; rank: number }
export function describePhoto(pixels: Uint8ClampedArray, scores: Scores): PictureResult {
  if (
    scores.logits.length !== 110 ||
    scores.scene.length !== 38400 ||
    scores.damage.length !== 256 ||
    !scores.logits.every(Number.isFinite) ||
    !scores.damage.every(Number.isFinite) ||
    !scores.scene.every(Number.isFinite)
  )
    throw new Error('Incomplete photo analysis')
  const types = suggest(scores.logits)
  const foliage = new Float32Array(256)
  let coverage = 0,
    inside = 0,
    core = 0,
    area = 0
  for (let i = 0; i < 256; i++) {
    const p = softmax(scores.scene, i * 150, 150)
    // ADE20K classes plant, tree and palm. Flowers, pots and vases are
    // deliberately excluded from the eligible leaf mask.
    const f = p[17] + p[4] + p[72]
    foliage[i] = f
    coverage += f
    const center = i % 16 >= 3 && i % 16 <= 12 && i >= 48 && i < 208
    if (f > 0.32) {
      area++
      if (center) inside++
    }
    if (p[17] > 0.2) core++
  }
  if (coverage < 7 || area < 8 || (!types.guess && core < 5)) return { ok: false, reason: 'empty' }
  if (area < 24 || inside < 8 || coverage < 18) return { ok: false, reason: 'distant' }
  const green = new Uint8Array(count),
    yellow = new Uint8Array(count),
    brown = new Uint8Array(count)
  const darkness = new Uint8Array(count),
    value = new Uint8Array(count),
    hue = new Float32Array(count)
  const saturation = new Float32Array(count),
    leaf = new Float32Array(count),
    risk = new Float32Array(count)
  let healthy = 0,
    eligible = 0,
    greenish = 0,
    lightGreen = 0
  for (let i = 0; i < count; i++) {
    const x = i % N,
      y = (i / N) | 0
    const p = (leaf[i] = gridAt(foliage, x, y)),
      d = (risk[i] = gridAt(scores.damage, x, y))
    const r = pixels[i * 4],
      g = pixels[i * 4 + 1],
      b = pixels[i * 4 + 2]
    const high = (value[i] = Math.max(r, g, b)),
      delta = high - Math.min(r, g, b)
    if (p < 0.15) continue
    if (p > 0.34) eligible++
    const s = (saturation[i] = delta / (high || 1))
    const h = (hue[i] = !delta
      ? 0
      : ((high === r ? (g - b) / delta : high === g ? 2 + (b - r) / delta : 4 + (r - g) / delta) * 60 + 360) %
        360)
    if ((h >= 67 && h < 172 && s >= 0.13 && g > 29) || (g > r + 4 && g > b + 3 && g > 35)) {
      green[i] = 1
      if (p > 0.34) {
        healthy++
        if (h < 83) lightGreen++
      }
    }
    if ((h >= 49 && h < 172 && s > 0.1 && high > 30) || (h >= 28 && h < 49 && s > 0.26 && high > 75))
      greenish++
    if (p < 0.22) continue
    if (h >= 37 && h <= 67 && high >= 112 && s >= 0.35 && d >= 0.17) yellow[i] = 1
    if (
      ((h >= 6 && h < 40 && s > 0.25 && high >= 43 && high <= 231) ||
        (h >= 18 && h <= 48 && s > 0.15 && high > 73 && high <= 205 && d > 0.5) ||
        (h > 40 && h < 57 && high < 112 && high > 37 && s > 0.24 && d > 0.4)) &&
      d > 0.15
    )
      brown[i] = 1
    if (d > 0.48 && p > 0.36 && high >= 12 && high < 100 && !green[i] && (h < 49 || h > 315 || s < 0.22))
      darkness[i] = 1
  }
  if (eligible < 5300 || (greenish < eligible * 0.06 && !(types.guess && core > 25)))
    return { ok: false, reason: 'empty' }
  const heading = types.guess || types.matches[0]
  const stripes = [
    'snake-plant',
    'sansevieria-cylindrica',
    'spider-plant',
    'dracaena-fragrans',
    'dracaena-marginata',
    'calathea',
    'prayer-plant-maranta',
    'croton',
  ].includes(heading)
  const queue = new Int32Array(count)
  function regions(mask: Uint8Array, minArea: number): BlobInfo[] {
    const seen = new Uint8Array(count)
    const regions: BlobInfo[] = []
    for (let root = 0; root < count; root++) {
      if (!mask[root] || seen[root]) continue
      let n = 1,
        q = 0,
        left = N,
        right = 0,
        top = N,
        bottom = 0,
        sx = 0,
        sy = 0,
        sr = 0,
        sp = 0,
        sv = 0,
        ss = 0,
        sh = 0
      queue[0] = root
      seen[root] = 1
      while (q < n) {
        const i = queue[q++],
          x = i % N,
          y = (i / N) | 0
        left = Math.min(x, left)
        right = Math.max(right, x)
        top = Math.min(y, top)
        bottom = Math.max(y, bottom)
        sx += x
        sy += y
        sr += risk[i]
        sp += leaf[i]
        sv += value[i]
        ss += saturation[i]
        sh += hue[i]
        for (let yy = Math.max(0, y - 1); yy <= Math.min(N - 1, y + 1); yy++) {
          for (let xx = Math.max(0, x - 1); xx <= Math.min(N - 1, x + 1); xx++) {
            const j = yy * N + xx
            if (!seen[j] && mask[j]) {
              seen[j] = 1
              queue[n++] = j
            }
          }
        }
      }
      if (n < minArea) continue
      const width = right - left + 1,
        height = bottom - top + 1,
        cx = sx / n,
        cy = sy / n
      // Keep the pin on an actual matching pixel, even on a curved margin.
      let pin = root,
        dist = Infinity
      for (let k = 0; k < n; k++) {
        const i = queue[k],
          dx = (i % N) - cx,
          dy = Math.floor(i / N) - cy
        const score = dx * dx + dy * dy + (1 - risk[i]) * 2
        if (score < dist) {
          dist = score
          pin = i
        }
      }
      const x = pin % N,
        y = (pin / N) | 0
      let total = 0,
        countGreen = 0,
        rim = 0,
        brightness = 0
      const radius = Math.max(4, Math.min(42, Math.round(Math.sqrt(n) * 0.86)))
      for (const size of [radius, radius + 6, Math.max(14, radius * 1.55)]) {
        for (let k = 0; k < 32; k++) {
          const t = k * (Math.PI / 16),
            xx = Math.round(x + Math.cos(t) * size),
            yy = Math.round(y + Math.sin(t) * size)
          if (xx < 0 || xx >= N || yy < 0 || yy >= N) continue
          const j = yy * N + xx
          if (mask[j]) continue
          total++
          brightness += value[j]
          if (leaf[j] < 0.29) rim++
          if (green[j] || (mask !== yellow && yellow[j])) countGreen++
        }
      }
      regions.push({
        area: n,
        width,
        height,
        x,
        y,
        damage: sr / n,
        plant: sp / n,
        sat: ss / n,
        hue: sh / n,
        dark: sv / n,
        center: 1 - Math.hypot(x / N - 0.5, y / N - 0.5),
        surround: countGreen / (total || 1),
        leafEdge: rim / (total || 1),
        contrast: brightness / (total || 1) - sv / n,
      })
    }
    return regions
  }
  const marks: Candidate[] = []
  function offer(sign: VisualSign, pattern: Mark['pattern'], b: BlobInfo, rank: number) {
    const candidate = { rank, mark: { sign, pattern, x: round((b.x + 0.5) / N), y: round((b.y + 0.5) / N) } }
    const index = marks.findIndex(v => v.mark.sign === sign)
    if (index < 0) marks.push(candidate)
    else if (marks[index].rank < rank) marks[index] = candidate
  }
  const gold = regions(yellow, Math.max(52, Math.floor(0.0022 * eligible)))
  for (const b of gold) {
    const fraction = b.area / eligible
    const block = b.area / (b.width * b.height)
    if (b.plant < 0.42 || b.hue < 40 || b.damage < 0.46 || b.sat < 0.41) continue
    if (stripes && (b.damage < 0.64 || fraction < 0.055 || block < 0.27)) continue
    if (heading === 'pothos-golden' && (b.damage < 0.62 || (b.hue > 55 && b.sat < 0.55))) continue
    if (b.hue > 61 && (b.damage < 0.62 || lightGreen > healthy * 0.65)) continue
    if (
      (fraction > 0.014 && block > 0.13 && (b.surround > 0.09 || b.damage > 0.7)) ||
      (fraction > 0.006 && b.damage > 0.77 && b.surround > 0.18 && b.sat > 0.47 && block > 0.18)
    ) {
      offer(
        'yellow',
        fraction > 0.09 ? 'broad' : 'patch',
        b,
        b.damage + Math.min(1, fraction * 5) + 0.22 * b.plant,
      )
    }
  }
  const spots: BlobInfo[] = []
  for (const b of [...regions(brown, 8), ...regions(darkness, 8)]) {
    const fraction = b.area / eligible
    // A dark blemish can lower the class score of its own patch, even
    // when a continuous ring of brighter foliage surrounds it.
    const inset =
      b.surround > 0.81 &&
      b.leafEdge < 0.075 &&
      b.area >= 165 &&
      b.contrast > 27 &&
      b.dark >= 52 &&
      b.plant > 0.29 &&
      b.damage > 0.57
    if ((!inset && b.plant < 0.38) || b.damage < 0.4 || b.surround < 0.13 || (b.hue > 90 && b.dark > 85))
      continue
    if (b.center < 0.46 && b.plant < 0.7) continue
    if (stripes && (b.damage < 0.73 || b.plant < 0.51 || b.leafEdge > 0.4)) continue
    if (b.hue >= 40 && (b.contrast < 12 || b.dark > 140) && b.sat > 0.62) continue
    if (b.hue > 39 && b.damage < 0.72 && b.contrast < 10) continue
    const density = b.area / (b.width * b.height)
    const ratio = Math.max(b.width, b.height) / Math.min(b.width, b.height)
    const enclosed = b.surround > 0.65 && b.leafEdge < 0.12
    const dark = b.dark < 82
    if (
      enclosed &&
      density > 0.26 &&
      ratio < 3.9 &&
      b.damage > 0.58 &&
      b.contrast > 14 &&
      (b.plant > 0.44 || inset) &&
      fraction < 0.075
    ) {
      spots.push(b)
      continue
    }
    if (b.dark < 50 || (b.surround > 0.88 && b.contrast < 0 && b.hue > 37)) continue
    if ((b.area < 125 && (b.damage < 0.82 || stripes)) || (b.area < 255 && b.damage < 0.7 && b.contrast < 0))
      continue
    if (
      b.area < 40 ||
      fraction < 0.00085 ||
      (dark && b.damage < 0.84) ||
      b.sat < 0.17 ||
      b.hue < 9 ||
      b.hue > 52
    )
      continue
    if (b.damage < 0.55 && (b.surround < 0.38 || b.plant < 0.52)) continue
    if (b.hue > 43 && b.damage < 0.74) continue
    if (b.surround < 0.21 && (b.damage < 0.71 || b.plant < 0.55)) continue
    if (
      (b.sat > 0.44 &&
        b.hue < 32 &&
        b.area > 380 &&
        b.plant > 0.57 &&
        b.damage > 0.51 &&
        b.surround > 0.37) ||
      (b.plant > 0.49 && b.damage > 0.6 && (b.surround > 0.25 || b.area > 180)) ||
      (b.plant > 0.39 && b.damage > 0.78 && b.surround > 0.22)
    ) {
      offer('brown', 'edge', b, b.damage + Math.min(0.65, fraction * 8) + 0.11 * b.center + 0.12 * b.surround)
    }
  }
  const compact = spots
    .filter(b => b.area >= 12 && b.contrast > 23 && b.damage > (stripes ? 0.84 : 0.72))
    .sort((a, b) => b.area - a.area)
    .filter((b, i, all) => all.slice(0, i).every(p => Math.hypot(b.x - p.x, b.y - p.y) > 7))
  const robust = spots.filter(
    b =>
      b.area > 55 &&
      (b.damage > 0.86 ||
        (b.area >= 125 && b.damage > 0.755) ||
        (b.area > 180 && b.damage > 0.625 && b.dark > 51)) &&
      b.contrast > 15,
  )
  if (robust.length || compact.length >= 3) {
    for (const b of robust.length ? robust : compact) {
      offer(
        'spots',
        compact.length >= 3 ? 'speckles' : 'patch',
        b,
        b.damage + Math.min(0.68, b.area / 1800) + 0.18 * b.center,
      )
    }
  }
  const result = marks
    .sort((a, b) => b.rank - a.rank)
    .map(v => v.mark)
    .filter((m, i, all) => all.slice(0, i).every(p => Math.hypot(m.x - p.x, m.y - p.y) > 0.062))
  return { ok: true, report: { version: 1, marks: result, ...types } }
}
