import { clues, type Answers, type Clue, type Sign } from './garden.ts'
import type { Mark, VisualSign } from './vision.ts'

export const markOptions: Record<VisualSign, Clue[]> = {
  yellow: ['aged', 'many', 'young'],
  brown: ['crisp', 'stable', 'spread', 'bleach'],
  spots: ['powder', 'spread', 'stable', 'bleach'],
}
export const groups: Clue[][] = [
  ['aged', 'many', 'young'],
  ['crisp', 'stable', 'spread', 'bleach', 'powder'],
  ['recent', 'persistent'],
]
export function setClue(clues: Clue[], key: Clue, yes = !clues.includes(key)) {
  const family = groups.find(group => group.includes(key)) ?? [key]
  return yes ? [...clues.filter(k => !family.includes(k)), key] : clues.filter(k => k !== key)
}
export const insectClues: Clue[] = ['webs', 'cotton', 'bumps', 'silver', 'flies', 'sticky']
export function relevantClues(a: Answers) {
  return clues.filter(([key]) => {
    switch (key) {
      case 'recent':
        return a.moisture === 'wet' && a.drain !== 'no'
      case 'shrivel':
        return a.moisture === 'dry'
      case 'persistent':
        return a.moisture === 'wet'
      case 'after':
        return a.moisture !== 'dry' && a.signs.includes('droop')
      case 'many':
      case 'aged':
        return a.signs.some(s => s === 'yellow' || s === 'drop')
      case 'young':
        return a.signs.includes('yellow')
      case 'crisp':
        return a.signs.includes('brown')
      case 'spread':
      case 'stable':
        return a.signs.some(s => s === 'brown' || s === 'spots')
      default:
        return true
    }
  })
}
export function amend(a: Answers, part: Partial<Answers>): Answers {
  const next = { ...a, ...part }
  if (next.unconfirmed) next.unconfirmed = next.unconfirmed.filter(k => next.signs.includes(k))
  if (part.signs || part.moisture || part.drain || part.unconfirmed) {
    const observed = confirmed(next)
    const patch = observed.includes('spots') || observed.includes('brown')
    next.clues = next.clues.filter(k => {
      if (k === 'recent' && next.drain === 'no') return false
      if (k === 'shrivel') return next.moisture === 'dry'
      if (['recent', 'persistent'].includes(k)) return next.moisture === 'wet'
      if (insectClues.includes(k) && a.signs.includes('pests') && !next.signs.includes('pests')) return false
      if (k === 'after') return next.moisture !== 'dry' && next.signs.includes('droop')
      if (k === 'young') return observed.includes('yellow')
      if (['aged', 'many'].includes(k)) return observed.some(s => s === 'yellow' || s === 'drop')
      if (k === 'crisp') return observed.includes('brown')
      if (k === 'powder' && a.signs.includes('spots') && !next.signs.includes('spots')) return false
      if (k === 'stable' || k === 'spread') return patch
      if (k === 'bleach' && a.signs.some(s => s === 'yellow' || s === 'brown' || s === 'spots'))
        return patch || observed.includes('yellow')
      return true
    })
  }
  if (next.markClues) {
    const before = Object.values(a.markClues ?? {})
    const decisions = { ...next.markClues }
    for (const sign of Object.keys(decisions) as VisualSign[]) {
      if (!confirmed(next).includes(sign) || !next.clues.includes(decisions[sign]!)) delete decisions[sign]
    }
    const remaining = Object.values(decisions)
    next.clues = next.clues.filter(key => !before.includes(key) || remaining.includes(key))
    next.markClues = decisions
  }
  return next
}
export const confirmed = (a: Answers) => a.signs.filter(k => !a.unconfirmed?.includes(k))
export const toggleSign = (a: Answers, key: Sign) =>
  a.unconfirmed?.includes(key)
    ? amend(a, { unconfirmed: a.unconfirmed.filter(s => s !== key) })
    : amend(a, { signs: a.signs.includes(key) ? a.signs.filter(s => s !== key) : [...a.signs, key] })
export function reviewMark(a: Answers, sign: VisualSign, decision: Clue | 'ignore') {
  const out = amend(a, {
    signs: decision === 'ignore' ? a.signs.filter(k => k !== sign) : [...new Set([...a.signs, sign])],
    unconfirmed: (a.unconfirmed ?? []).filter(k => k !== sign),
  })
  if (decision !== 'ignore') {
    // A crisp edge on one leaf and a spreading spot on another can coexist.
    // Replacing one answer must not erase evidence attached to a different pin.
    out.markClues = { ...out.markClues, [sign]: decision }
    out.clues = [...new Set([...setClue(out.clues, decision, true), ...Object.values(out.markClues)])]
  }
  return out
}
export function startMarks(a: Answers, marks: Mark[], prior: Mark[] = []): Answers {
  // Preserve observations the person supplied separately, even on a new close-up.
  const keep = a.signs.filter(s => !a.unconfirmed?.includes(s))
  const pending = marks
    .map(m => m.sign)
    .filter(k => !keep.includes(k) && !(prior.some(m => m.sign === k) && !a.signs.includes(k)))
  return amend(a, { signs: [...keep, ...pending], unconfirmed: pending })
}
