import type { Species } from './garden.ts'
import { traits, type PlantLabel } from './botany.ts'

type Care = Pick<Species, 'water' | 'waterGroup' | 'light' | 'tip' | 'source' | 'interval'>
type Group = (typeof traits)[PlantLabel]['group']
const filtered = 'Give it bright, filtered daylight. Shade it from hot afternoon rays.'
const aroid: Care = {
  waterGroup: 'partial',
  interval: 4,
  source: 'aroids',
  water:
    'Let the surface of the mix dry a little. Check deeper near the pot rim before watering and let excess water drain away.',
  light: filtered,
  tip: 'Check the leaf joints and the underside of the newest leaf for sticky residue, fine webbing or moving specks.',
}
const even: Care = {
  waterGroup: 'even',
  interval: 3,
  source: 'water',
  water:
    'Check just below the surface. Keep the mix lightly moist and airy during growth. Empty the saucer after watering.',
  light: filtered,
  tip: 'Check the newest leaf for crisp margins. Avoid hot, dry air from a heater or cold drafts against the glass.',
}
const dry: Care = {
  waterGroup: 'through',
  interval: 7,
  source: 'desert',
  water:
    'Let the mix dry throughout. Check the bottom of the pot and make sure the base is firm before watering again.',
  light: 'Offer bright light. Introduce direct sun gradually and watch for pale, dry patches.',
  tip: 'Check the stem base before adding water. A soft base in wet mix needs a root check even when the surface looks dry.',
}
const tropical: Care = {
  ...aroid,
  source: 'water',
  water:
    'Feel the top layer of mix, then check deeper in the pot. Let the surface dry slightly between drinks and allow water to drain.',
  tip: 'Look at two leaves of different ages. A pattern present on both may be normal. Check for changes in texture and firmness.',
}
const care: Record<Group, Care> = {
  aroid,
  even,
  dry,
  desert: dry,
  tropical,
  specialist: tropical,
  woody: {
    ...tropical,
    interval: 5,
    source: 'environment',
    tip: 'A change in light, temperature or location can cause leaf drop. Check the newest buds before moving it again.',
  },
  palm: {
    ...even,
    interval: 4,
    waterGroup: 'partial',
    water:
      'Check below the surface. Water when the upper layer starts to dry while there is still a little moisture deeper down. Let it drain completely.',
    tip: 'Check each frond for fine webbing. A single aging lower frond is different from several browning fronds or a soft central spear.',
  },
  flowering: {
    ...even,
    interval: 3,
    tip: 'Compare foliage and spent blooms. A flower fading on its own is normal. Check leaf undersides and the base if the foliage changes too.',
  },
  herb: {
    ...even,
    interval: 2,
    source: 'light',
    light: 'Use a bright window and gradually introduce more direct light if growth is long and pale.',
    tip: 'Check moisture often in small pots. Look at the base and under the tender new leaves for pests.',
  },
  orchid: {
    ...tropical,
    waterGroup: 'bark',
    source: 'orchid',
    water:
      'Check inside the bark or moss. Moisture near the roots can outlast a dry surface. Let water drain and keep the crown dry. Check the growth cycle before watering a resting orchid.',
    tip: 'Look for plump, firm roots. Flower drop after blooming can be normal. Wrinkling with wet mix calls for a root check.',
  },
  holiday: {
    ...tropical,
    source: 'holiday',
    water:
      'Let the surface dry a little, then water the airy mix and let it drain. Avoid leaving the whole root ball dry for long during growth.',
    tip: 'Wrinkled segments can signal thirst or damaged roots. Check inside the mix before adding water.',
  },
  bulb: {
    ...tropical,
    source: 'overview',
    water:
      'Check the growth stage. Keep actively growing roots lightly moist, with an open drain. Reduce watering as leaves die back for dormancy.',
    tip: 'After flowering, leaves can fade as a bulb goes dormant. Leave firm green foliage in place. A soft bulb calls for inspection.',
  },
  bromeliad: {
    ...tropical,
    water:
      'Check the potting mix separately from the central cup. Keep the mix airy and freely draining. If your variety forms a water-holding cup, refresh the water regularly.',
    tip: 'After blooming, a mature rosette may slowly fade. Look for new plants emerging from the base.',
  },
}
export function careFor(label: PlantLabel): Care {
  const g = traits[label].group
  const result = care[g]
  switch (label) {
    case 'lavender':
    case 'rosemary':
    case 'mediterranean-olive':
      return {
        ...tropical,
        light:
          'Choose a bright location with plenty of direct sun. Increase exposure gradually and keep air moving around the foliage.',
        water:
          'Allow the upper layer to dry and check that the roots have good drainage. Avoid a persistently wet root ball.',
        tip: 'Check inside the canopy for dead growth. Shaded, crowded stems and wet roots deserve a closer look.',
      }
    case 'staghorn-fern':
      return {
        ...even,
        waterGroup: 'partial',
        water:
          'Check the moss near the roots. Allow it to approach dryness before soaking and draining the mount or pot.',
        tip: 'Flat shield fronds turn brown and papery as they mature. Leave them attached and check the upright forked fronds for new damage.',
      }
    case 'lucky-bamboo':
      return {
        ...tropical,
        source: 'dracaena',
        water:
          'For stems growing in water, keep the roots covered with fresh low-mineral water. For soil-grown plants, keep the mix lightly moist and drained.',
        tip: 'Check for soft yellow stems and slimy roots. A firm pale root is different from a collapsing one.',
      }
    case 'dracaena-fragrans':
    case 'dracaena-marginata':
    case 'lemon-lime-dracaena':
    case 'corn-palm':
      return {
        ...tropical,
        source: 'dracaena',
        interval: 5,
        water:
          'Let the top inch of mix dry and check below it before watering. Empty the outer pot after it drains.',
        tip: 'Brown tips can follow mineral buildup or hot, dry airflow. Check for a crust on the pot and consider low-mineral water.',
      }
    case 'dragon-cactus':
      return {
        ...result,
        light: 'Give it plenty of bright light and ease it into direct sun. Support the climbing stems.',
      }
    case 'bird-of-paradise':
    case 'giant-bird':
      return {
        ...result,
        light: 'Give it a very bright window. Introduce direct sun in stages.',
        tip: 'Long clean splits along the veins of a mature leaf are common. Check any new wet, spreading patch separately.',
      }
    case 'sago-palm':
      return {
        ...tropical,
        interval: 6,
        water:
          'Let the upper layer dry before watering and let the pot drain. Check that the crown is firm and stays clear of pooled water.',
      }
    case 'climbing-hoya':
    case 'hoya-carnosa':
    case 'peperomia-obtusifolia':
    case 'peperomia':
      return {
        ...tropical,
        interval: 5,
        water:
          'Let the upper part of the mix dry before watering. Check deeper near the pot rim because the thick leaves can store water.',
      }
    case 'african-violet':
      return {
        ...even,
        water:
          'Water the mix near the rim as the surface starts to dry. Use room-temperature water and keep it out of the crown.',
      }
    case 'lithops':
      return {
        ...dry,
        source: 'stones',
        water:
          'Check the leaf cycle first. While a new pair is using up the old pair, let the outer leaves dry up without extra water.',
        tip: 'Wrinkled old leaves can be part of normal replacement. Check that the new pair stays firm.',
      }
    case 'air-plant-tillandsia':
      return {
        ...tropical,
        source: 'airPlant',
        water:
          'Check for trapped water between leaves. After wetting, shake out excess water and let the plant dry with good air circulation.',
        tip: 'A soft or darkening base needs attention. Check that water drains from the center of the rosette.',
      }
    case 'sundew':
    case 'venus-flytrap':
    case 'pitcher-plant-nepenthes':
      return {
        ...even,
        interval: 2,
        source: 'carnivore',
        water:
          label === 'pitcher-plant-nepenthes'
            ? 'Use rainwater or distilled water. Keep the airy mix moist and let it drain freely.'
            : 'Use rainwater or distilled water in a low-mineral medium. Keep the roots of actively growing bog plants moist.',
        light:
          label === 'pitcher-plant-nepenthes'
            ? filtered
            : 'Provide strong light. Check the species and season before changing exposure or dormancy conditions.',
        tip: 'Check for healthy new traps or leaves. Older traps can die back as new ones form.',
      }
    default:
      return result
  }
}
