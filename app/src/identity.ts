import type { Species } from './garden.ts'
import { catalog, traits, type PlantLabel } from './botany.ts'
import { careFor } from './care.ts'
import { guideFor } from './vision.ts'

export function isSpecialist(id: string) {
  return [
    'id-lithops',
    'id-air-plant-tillandsia',
    'id-sundew',
    'id-venus-flytrap',
    'id-pitcher-plant-nepenthes',
  ].includes(id)
}
export function identification(label: PlantLabel) {
  const { name, latin, shape, aliases, source: botanicalSource } = traits[label]
  return { label, name, latin, shape, aliases: aliases + ' ' + label.replaceAll('-', ' '), botanicalSource }
}
export function extraTypes(): Species[] {
  return catalog
    .filter(k => guideFor(k).startsWith('id-'))
    .map(key => ({
      id: guideFor(key),
      art: -1,
      ...identification(key),
      ...careFor(key),
    }))
}
export function decorateGuides(plants: Species[]) {
  for (const plant of plants) {
    const key = catalog.find(label => guideFor(label) === plant.id)
    if (!key) continue
    const fact = identification(key)
    plant.aliases += ' ' + fact.aliases
    plant.botanicalSource = fact.botanicalSource
    plant.label = key
    plant.shape = fact.shape
  }
}
