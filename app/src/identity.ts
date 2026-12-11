import type { Species } from './garden.ts'
import { plantLabels } from './labels.ts'
import { displayLabel, guideFor, type PlantLabel } from './vision.ts'

// A recognition label can be more specific than a care guide. Preserve the
// actual label even when a user gives their plant a nickname.
export const isSpecialist = (id: string) =>
  [
    'id-lithops',
    'id-air-plant-tillandsia',
    'id-sundew',
    'id-venus-flytrap',
    'id-pitcher-plant-nepenthes',
  ].includes(id)
function details(key: PlantLabel, base: Species): Species {
  const name = displayLabel(key)
  const p: Species = {
    ...base,
    id: guideFor(key),
    name,
    latin: 'General houseplant care',
    shape: 'A possible photo match. Check your plant’s label before changing its routine.',
    aliases: key.replaceAll('-', ' '),
  }
  if (
    [
      'agave',
      'aeonium',
      'haworthia',
      'haworthia-zebra',
      'gasteria',
      'kalanchoe',
      'kalanchoe-blossfeldiana',
      'euphorbia-trigona',
      'ponytail-palm',
      'aloe-vera',
      'yucca',
    ].includes(key)
  )
    return {
      ...p,
      waterGroup: 'through',
      interval: 7,
      source: 'desert',
      latin: 'Drought-tolerant plant',
      water:
        'Check all the way down the pot. Allow the mix to dry out and make sure excess water can drain away.',
      light:
        'Offer bright light. Ease it into stronger sun a little at a time and watch for pale, dry patches.',
      tip: 'A firm base matters more than the dryness of the surface. Check the roots if leaves soften while the mix is still wet.',
    }
  if (['dracaena-fragrans', 'dracaena-marginata'].includes(key))
    return {
      ...p,
      waterGroup: 'partial',
      interval: 5,
      source: 'dracaena',
      latin: key === 'dracaena-fragrans' ? 'Dracaena fragrans' : 'Dracaena marginata',
      water: 'Let the top inch of the potting mix dry before watering. Empty the outer pot after it drains.',
      light: 'Give it bright, indirect daylight, away from the heat of a sunny window.',
      tip: 'If the tips are browning, check for a salt crust and hot, dry airflow. Try rainwater or distilled water at the next watering.',
    }
  if (
    [
      'philodendron-erubescens',
      'philodendron-heartleaf',
      'philodendron-selloum',
      'anthurium-andraeanum',
      'anthurium-flamingo',
      'syngonium-podophyllum',
      'aglaonema',
      'chinese-evergreen-red',
      'dieffenbachia',
      'dumb-cane',
      'alocasia-amazonica',
    ].includes(key)
  )
    return {
      ...p,
      waterGroup: 'partial',
      source: 'aroids',
      latin: 'Tropical aroid',
      water:
        'Feel the top of the mix and lift the pot. Allow the surface to dry a little between drinks and drain excess water.',
      light: 'Give it filtered daylight. Shield it from the hottest direct afternoon sun.',
      tip: 'Check the backs of the leaves and the newest unfurling leaf for insects, sticky areas or pale speckling.',
    }
  if (
    [
      'calathea',
      'ctenanthe',
      'stromanthe',
      'maidenhair-fern',
      'birds-nest-fern',
      'button-fern',
      'rabbits-foot-fern',
    ].includes(key)
  )
    return {
      ...p,
      waterGroup: 'even',
      interval: 3,
      source: 'water',
      latin: 'Moisture-loving foliage',
      water:
        'Check just below the surface. Aim for light, even moisture with open drainage. Avoid letting the whole pot dry out.',
      light: 'Soft, indirect daylight suits the foliage. Move it away from hot, dry vents.',
      tip: 'Watch the edges of the newest leaf. Old brown tips stay brown even when conditions improve.',
    }
  if (['mistletoe-cactus', 'christmas-cactus'].includes(key))
    return {
      ...p,
      waterGroup: 'partial',
      source: 'holiday',
      latin: 'Forest cactus',
      water:
        'Let the surface dry a little, then water the mix and let excess drain. Avoid leaving the entire root ball dry for long.',
      light: 'Give it bright, indirect light, protected from strong midday sun.',
      tip: 'Wrinkled segments can signal either thirst or damaged roots. Check the potting mix before adding water.',
    }
  if (key === 'lithops')
    return {
      ...p,
      source: 'stones',
      latin: 'Living stones',
      interval: 7,
      water:
        'Check the leaf cycle first. As the new pair emerges and uses up the old pair, let the old leaves dry up without extra water.',
      light: 'Give it strong light and adjust exposure gradually if you move it.',
      tip: 'Wrinkled old leaves can be part of normal replacement. Check that the new pair stays firm.',
    }
  if (key === 'air-plant-tillandsia')
    return {
      ...p,
      source: 'airPlant',
      latin: 'Tillandsia',
      water:
        'Look between the leaves for trapped water. After wetting an air plant, shake off excess water and let it dry with air circulating around it.',
      light: 'Choose bright, filtered daylight with good air movement.',
      tip: 'A soft or darkening base needs attention. Keep water from collecting inside the rosette.',
    }
  if (['sundew', 'venus-flytrap', 'pitcher-plant-nepenthes'].includes(key))
    return {
      ...p,
      waterGroup: 'even',
      interval: 2,
      source: 'carnivore',
      latin: 'Carnivorous plant',
      water:
        key === 'pitcher-plant-nepenthes'
          ? 'Use rainwater or distilled water. Keep the airy mix moist and let it drain freely.'
          : 'Use rainwater or distilled water in a low-mineral growing medium. Check the needs of your particular species before letting the medium dry.',
      light:
        'Confirm the species and its light requirements. A tropical pitcher plant and a bog plant have different growing conditions.',
      tip: 'Check for healthy new traps or leaves. Individual older traps can brown and die as new ones form.',
    }
  return p
}
export function extraTypes(base: Species) {
  return plantLabels.filter(label => guideFor(label).startsWith('id-')).map(key => details(key, base))
}
