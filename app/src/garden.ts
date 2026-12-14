import { extraTypes, decorateGuides } from './identity.ts'
import type { PlantLabel } from './botany.ts'
export const sources = {
  dracaena: [
    'Dracaena water and light needs',
    'NC State Extension',
    'https://plants.ces.ncsu.edu/plants/dracaena/',
  ],
  holiday: [
    'Caring for holiday cacti',
    'University of Minnesota Extension',
    'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/holiday-cacti',
  ],
  stones: [
    'Living stones',
    'University of Wisconsin Extension',
    'https://hort.extension.wisc.edu/articles/living-stones-lithops/',
  ],
  airPlant: [
    'Growing air plants',
    'University of Illinois Extension',
    'https://extension.illinois.edu/blogs/flowers-fruits-and-frass/2016-11-28-grow-and-decorate-air-plants-holiday-season',
  ],
  carnivore: ['Carnivorous plants', 'Penn State Extension', 'https://extension.psu.edu/carnivorous-plants'],
  overview: [
    'Diagnosing indoor plant problems',
    'University of Maryland Extension',
    'https://extension.umd.edu/resource/diagnose-indoor-plant-problems',
  ],
  water: [
    'Watering indoor plants',
    'University of Maryland Extension',
    'https://extension.umd.edu/resource/watering-indoor-plants',
  ],
  roots: [
    'Root rots of indoor plants',
    'University of Maryland Extension',
    'https://extension.umd.edu/resource/root-rots-indoor-plants',
  ],
  leaf: [
    'Leaf spots on indoor plants',
    'University of Maryland Extension',
    'https://extension.umd.edu/resource/fungal-leaf-spots-indoor-plants',
  ],
  environment: [
    'How growing conditions affect houseplants',
    'Iowa State University Extension',
    'https://yardandgarden.extension.iastate.edu/how-to/diagnosing-houseplant-problems-improper-environmental-conditions',
  ],
  tips: [
    'Brown leaf tips and edges',
    'Iowa State University Extension',
    'https://yardandgarden.extension.iastate.edu/faq/why-does-my-houseplant-have-brown-leaf-tips-and-edges',
  ],
  light: [
    'Lighting for houseplants',
    'University of Illinois Extension',
    'https://extension.illinois.edu/houseplants/lighting',
  ],
  mildew: [
    'Powdery mildew on indoor plants',
    'University of Maryland Extension',
    'https://extension.umd.edu/resource/powdery-mildew-indoor-plants',
  ],
  insects: [
    'Managing insects on indoor plants',
    'University of Minnesota Extension',
    'https://extension.umn.edu/garden-and-home/yard-and-garden/yard-and-garden-insects/insects-on-indoor-plants',
  ],
  aroids: [
    'All about aroids',
    'Iowa State University Extension',
    'https://yardandgarden.extension.iastate.edu/how-to/all-about-aroids',
  ],
  orchid: [
    'Caring for a moth orchid',
    'Iowa State University Extension',
    'https://yardandgarden.extension.iastate.edu/faq/what-proper-care-moth-orchid',
  ],
  fern: [
    'Boston fern',
    'University of Wisconsin Extension',
    'https://hort.extension.wisc.edu/articles/boston-fern-nephrolepis-exaltata-bostoniensis/',
  ],
  desert: [
    'Cacti and succulents',
    'University of Minnesota Extension',
    'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/cacti-and-succulents',
  ],
  fig: [
    'Indoor figs',
    'University of Illinois Extension',
    'https://extension.illinois.edu/houseplants/weeping-fig',
  ],
  snake: ['Snake plant', 'NC State Extension', 'https://plants.ces.ncsu.edu/plants/dracaena-trifasciata/'],
  pilea: [
    'Chinese money plant',
    'NC State Extension',
    'https://plants.ces.ncsu.edu/plants/pilea-peperomioides/',
  ],
  zz: ['ZZ plant', 'NC State Extension', 'https://plants.ces.ncsu.edu/plants/zamioculcas-zamiifolia/'],
  prayer: ['Prayer plant', 'NC State Extension', 'https://plants.ces.ncsu.edu/plants/maranta-leuconeura/'],
} as const
export type Source = keyof typeof sources
export type WaterGroup = 'general' | 'partial' | 'even' | 'through' | 'bark'
export interface Species {
  id: string
  name: string
  latin: string
  art: number
  waterGroup: WaterGroup
  interval: number
  shape: string
  water: string
  light: string
  tip: string
  source: Source
  aliases: string
  label?: PlantLabel
  botanicalSource?: string
}
function plant(
  id: string,
  name: string,
  latin: string,
  art: number,
  waterGroup: WaterGroup,
  interval: number,
  shape: string,
  water: string,
  light: string,
  tip: string,
  source: Source,
  aliases = '',
): Species {
  return { id, name, latin, art, waterGroup, interval, shape, water, light, tip, source, aliases }
}
export const unknown = plant(
  'other',
  'Other or unknown',
  'General houseplant care',
  -1,
  'general',
  4,
  'You can check a plant without its name.',
  'Check below the surface and lift the pot. If the mix is dry and the pot is light, check whether this is a moisture-loving plant or a succulent before watering.',
  'Start with bright, filtered daylight. Look out for bleaching on the window side or long, pale new growth.',
  'A label or a photo of the whole plant and a close-up of a leaf can help a garden center narrow down the species.',
  'overview',
)
export const plants: Species[] = [
  plant(
    'monstera',
    'Monstera',
    'Monstera deliciosa',
    0,
    'partial',
    5,
    'Large heart-shaped leaves with holes or deep splits.',
    'Let the top inch or two of mix dry. Check deeper in a large pot, then water thoroughly and drain.',
    'Bright, filtered daylight near a window. Keep tender leaves out of harsh afternoon sun.',
    'New leaves on young plants can be solid. If older vines have long gaps between leaves, give them more light and a support to climb.',
    'aroids',
    'swiss cheese split leaf',
  ),
  plant(
    'pothos',
    'Golden pothos',
    'Epipremnum aureum',
    1,
    'partial',
    5,
    'Trailing vines with heart-shaped leaves, often marbled with gold.',
    'Wait until the upper inch or two feels dry. Let water run out of the bottom, then empty the saucer.',
    'Medium to bright indirect light. The gold markings can fade in dim spots.',
    'Look along the vines. Longer gaps between new leaves can mean the plant needs a brighter spot.',
    'aroids',
    'devils ivy devil’s ivy money vine',
  ),
  plant(
    'snake',
    'Snake plant',
    'Dracaena trifasciata',
    2,
    'through',
    9,
    'Thick, upright sword-shaped leaves with stripes or pale edges.',
    'Allow the mix to dry all the way down. Check near the bottom, especially in winter.',
    'Bright indirect light or gentle sun works well. A darker spot slows growth and drying.',
    'Feel the base of the leaves. If any feel soft, check the roots and drainage before adding water.',
    'snake',
    'sansevieria mother in law tongue',
  ),
  plant(
    'zz',
    'ZZ plant',
    'Zamioculcas zamiifolia',
    3,
    'through',
    9,
    'Waxy, oval leaflets in neat pairs along arching stalks.',
    'Wait for the potting mix to dry completely. The thick underground stems store water.',
    'Bright, indirect light supports growth. Avoid direct afternoon sun on the glossy leaves.',
    'A long pause between new shoots is common. Check moisture first if several lower leaflets turn yellow.',
    'zz',
    'zanzibar gem zamioculcas',
  ),
  plant(
    'peace',
    'Peace lily',
    'Spathiphyllum',
    4,
    'even',
    3,
    'Soft, ribbed leaves and upright white flower-like spathes.',
    'Water when the surface starts to dry. Keep the root ball lightly moist and always let excess water drain.',
    'Moderate to bright filtered light. More indirect light can encourage flowers.',
    'Check the pot before reacting to a droop. Both saturated roots and very dry mix can make the whole plant wilt.',
    'aroids',
    'peace lilly',
  ),
  plant(
    'spider',
    'Spider plant',
    'Chlorophytum comosum',
    5,
    'partial',
    4,
    'Ribbon-like leaves that arch outward, often with little plants on runners.',
    'Let the surface dry a little between thorough waterings. Empty any water under the pot.',
    'Bright, indirect light keeps striped leaves vivid. Avoid strong midday sun.',
    'For repeated brown tips, check for fertilizer crust and try low-mineral water at the next watering.',
    'tips',
    'airplane ribbon',
  ),
  plant(
    'rubber',
    'Rubber plant',
    'Ficus elastica',
    6,
    'partial',
    5,
    'Thick, glossy oval leaves on an upright woody stem.',
    'Let the upper inch of potting mix dry slightly, then water and drain. Check deeper if the pot is large.',
    'Give it bright, filtered daylight in a steady spot away from cold glass.',
    'A sudden move or chilly draft can lead to leaf drop. Keep conditions steady while you watch new growth.',
    'fig',
    'rubber tree burgundy',
  ),
  plant(
    'fiddle',
    'Fiddle-leaf fig',
    'Ficus lyrata',
    7,
    'partial',
    5,
    'Oversized violin-shaped leaves with strong, pale veins.',
    'Check below the surface. Once the upper inch has dried a little, water evenly and let the pot drain.',
    'Place it near a bright window with filtered light. Introduce direct sun gradually.',
    'Keep it away from heating vents and avoid repeated moves. Photograph leaf spots so you can tell whether they are spreading.',
    'fig',
    'fiddle leaf fig flf',
  ),
  plant(
    'echeveria',
    'Echeveria',
    'Echeveria',
    8,
    'through',
    7,
    'A low, symmetrical rosette of thick, spoon-shaped leaves.',
    'Use quick-draining mix. Wait until it dries through, then water the mix and drain fully.',
    'A very bright window with some direct sun. Build up exposure slowly after a dim season.',
    'A tall, open rosette often means the plant is reaching for light. Watch the spacing of fresh leaves at the center.',
    'desert',
    'succulent rosette hens chicks',
  ),
  plant(
    'aloe',
    'Aloe vera',
    'Aloe vera',
    9,
    'through',
    7,
    'Fleshy, pointed spears with fine teeth along their margins.',
    'Let the entire pot dry between waterings. Water the mix around the base and drain completely.',
    'Choose a bright window. Acclimate it gradually to longer periods of direct sun.',
    'A firm leaf and a soft, translucent leaf tell different stories. Check drainage if the base feels mushy.',
    'desert',
    'succulent',
  ),
  plant(
    'jade',
    'Jade plant',
    'Crassula ovata',
    10,
    'through',
    7,
    'Fleshy oval leaves growing in pairs on woody branches.',
    'Let the mix dry through, especially during slow growth. Water thoroughly when dry and drain the pot.',
    'Very bright light with gradual exposure to direct sun.',
    'Long, weak shoots often point to low light. Check the window before adding fertilizer.',
    'desert',
    'succulent money tree',
  ),
  plant(
    'cactus',
    'Desert cactus',
    'Cactaceae',
    11,
    'through',
    10,
    'Round or upright fleshy stems with clusters of spines.',
    'Wait for the mix to dry completely. A resting cactus in a cool, dim winter spot needs much less water.',
    'Give it your brightest window. Introduce strong sun in stages after time indoors.',
    'A narrow, pale growing tip can signal low light. Forest cacti such as Christmas cactus have different care needs.',
    'desert',
    'cacti succulent barrel',
  ),
  plant(
    'fern',
    'Boston fern',
    'Nephrolepis exaltata',
    12,
    'even',
    2,
    'A fountain of long, feathery fronds with many little leaflets.',
    'Feel the surface frequently. Keep the mix evenly moist, with no water pooled beneath the pot.',
    'Bright, filtered daylight away from hot windows and heating vents.',
    'Crisp fronds often follow dry air or a dry root ball. Look for fresh, green fiddleheads in the center.',
    'fern',
    'sword fern',
  ),
  plant(
    'prayer',
    'Prayer plant',
    'Maranta leuconeura',
    13,
    'even',
    3,
    'Oval patterned leaves with contrasting veins that fold up at night.',
    'Keep the mix lightly moist during active growth. Let it dry a little more when growth slows.',
    'Bright, filtered light with shelter from direct sun and drafts.',
    'Check again in daylight before diagnosing curling. Healthy leaves often fold upward in the evening.',
    'prayer',
    'maranta red vein herringbone',
  ),
  plant(
    'orchid',
    'Moth orchid',
    'Phalaenopsis',
    14,
    'bark',
    4,
    'Thick leaves at the base, aerial roots and arching sprays of blooms.',
    'Feel inside the bark or moss. Water as it approaches dryness, then drain completely. Moss holds water longer than bark.',
    'Bright indirect light, often near an east-facing window. Filter intense direct sun.',
    'Use airy orchid mix. Water around the roots and keep water out of the crown where the leaves meet.',
    'orchid',
    'phalaenopsis phal',
  ),
  plant(
    'pilea',
    'Chinese money plant',
    'Pilea peperomioides',
    15,
    'partial',
    4,
    'Round, flat coin-shaped leaves on thin central stalks.',
    'Keep the mix slightly moist with good drainage. Allow just the surface to dry a little between checks.',
    'Bright, indirect daylight away from cold drafts and heaters.',
    'Rotate the pot occasionally for even growth. A long, bare stem with small new leaves can signal a need for more light.',
    'pilea',
    'pancake ufo coin plant',
  ),
]
decorateGuides(plants)
export const photoTypes = extraTypes()
export const searchableTypes = [...plants, ...photoTypes]
const directory = new Map([...searchableTypes, unknown].map(p => [p.id, p]))
export const knownType = (id: string) => directory.has(id)
export const speciesById = (id: string) => directory.get(id) ?? unknown
const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
function relevance(p: Species, term: string) {
  const name = normalize(p.name),
    latin = normalize(p.latin)
  if (name === term || latin === term) return 0
  if (name.startsWith(term) || latin.startsWith(term)) return 1
  if (name.includes(term) || latin.includes(term)) return 2
  const aliases = normalize(p.aliases)
  if (aliases.includes(term)) return 3
  const desc = name + ' ' + latin + ' ' + aliases + ' ' + normalize(p.shape)
  if (term.split(' ').every(w => desc.includes(w))) return 4
  return 5
}
export const matchPlant = (p: Species, search: string) => relevance(p, normalize(search)) < 5
export function searchPlants(query: string, all = false) {
  const q = normalize(query)
  if (!q) return all ? [...plants, ...[...photoTypes].sort((a, b) => a.name.localeCompare(b.name))] : plants
  return searchableTypes
    .map(p => ({ p, score: relevance(p, q) }))
    .filter(v => v.score < 5)
    .sort((a, b) => a.score - b.score)
    .map(v => v.p)
}
export const signs = [
  { id: 'yellow', name: 'Yellow leaves', art: 0, detail: 'Leaves are losing their green color.' },
  { id: 'brown', name: 'Brown tips', art: 1, detail: 'Edges or tips turn dry and crisp.' },
  { id: 'droop', name: 'Drooping', art: 2, detail: 'Leaves hang limp, even in daylight.' },
  { id: 'spots', name: 'Leaf spots', art: 3, detail: 'Patches or dots appear on the leaf.' },
  { id: 'curl', name: 'Curling', art: 4, detail: 'The sides of the leaves roll inward.' },
  { id: 'pests', name: 'Pests', art: 5, detail: 'Bugs, webbing, bumps or sticky residue.' },
  { id: 'drop', name: 'Leaf drop', art: 6, detail: 'Leaves fall off more often than usual.' },
  { id: 'soft', name: 'Soft stems', art: 7, detail: 'The base or roots feel soft or mushy.' },
  { id: 'slow', name: 'Slow growth', art: 8, detail: 'Few new leaves or long, thin stems.' },
] as const
export type Sign = (typeof signs)[number]['id']
export const signName = (id: Sign) => signs.find(s => s.id === id)!.name
export const moisture = [
  ['dry', 'Dry and light', 'The mix feels dry below the surface.'],
  ['damp', 'Slightly damp', 'Cool and a little moist, with no standing water.'],
  ['wet', 'Wet and heavy', 'The mix is soggy or stays wet for days.'],
  ['unsure', 'I’m not sure', 'Show me what to check first.'],
] as const
export const lighting = [
  ['bright', 'Bright, indirect', 'A well-lit spot with soft shadows.'],
  ['direct', 'Direct sun', 'Strong rays fall on the leaves.'],
  ['low', 'Low light', 'Little daylight or far from a window.'],
  ['unsure', 'I’m not sure', 'The light changes through the day.'],
] as const
export const drainage = [
  ['yes', 'Yes'],
  ['no', 'No'],
  ['unsure', 'Not sure'],
] as const
export const clues = [
  ['webs', 'Fine webs and pale specks'],
  ['cotton', 'White, cottony tufts'],
  ['bumps', 'Raised bumps on stems'],
  ['flies', 'Tiny flies near the soil'],
  ['silver', 'Silver streaks and tiny insects'],
  ['sticky', 'Sticky leaves'],
  ['spread', 'Wet or spreading spots'],
  ['bleach', 'Pale patches facing the sun'],
  ['aged', 'Only one or two old leaves'],
  ['move', 'Recently moved or repotted'],
  ['salt', 'White crust on the pot'],
  ['draft', 'Heater or draft nearby'],
  ['many', 'Several leaves are changing'],
  ['young', 'New leaves are pale between green veins'],
  ['crisp', 'Tips or margins feel crisp'],
  ['stable', 'A dry patch that hasn’t grown'],
  ['recent', 'Just watered, then drained'],
  ['persistent', 'Mix stays wet for days'],
  ['shrivel', 'Leaves are wrinkled or losing firmness'],
  ['after', 'Still wilting after watering'],
  ['powder', 'A new white, powdery coating'],
] as const
export type Clue = (typeof clues)[number][0]
export type Answers = {
  species: string
  signs: Sign[]
  moisture: (typeof moisture)[number][0]
  light: (typeof lighting)[number][0]
  drain: (typeof drainage)[number][0]
  clues: Clue[]
  // Marks can be shown and saved without treating them as confirmed symptoms.
  unconfirmed?: Sign[]
  markClues?: Partial<Record<'yellow' | 'brown' | 'spots', Clue>>
}
export const emptyAnswers = (): Answers => ({
  species: 'other',
  signs: [],
  moisture: 'unsure',
  light: 'unsure',
  drain: 'unsure',
  clues: [],
})
export const guides = [
  {
    id: 'water',
    title: 'Should I water today?',
    subtitle: 'A two-minute soil check',
    art: 1,
    source: 'water',
    tips: [
      [
        'Feel below the surface',
        'Press a finger an inch or two into the mix near the edge. In a deeper pot, slide a clean wooden stick down the side. Moist mix clings to it. Lift the pot to learn its weight.',
      ],
      [
        'Check the plant type',
        'A Boston fern likes even moisture. A desert cactus needs the mix to dry all the way down. For an orchid, check inside the bark or moss.',
      ],
      [
        'When it’s time',
        'Take the inner pot to the sink. Water the mix slowly and evenly until a little runs out. Let it drain and empty the saucer. If the water races down the sides, try several slow passes.',
      ],
      [
        'If the mix is still wet',
        'Leave the watering can aside and empty the outer pot. Check for a drainage hole. If a wet plant is limp or the base feels soft, inspect the roots today.',
      ],
    ],
  },
  {
    id: 'light',
    title: 'Find the right window',
    subtitle: 'Read shadows and new growth',
    art: 7,
    source: 'light',
    tips: [
      [
        'Look at the leaves at midday',
        'Hard shadows and a beam of sunlight hitting the leaves mean direct light. A bright spot with soft shadows gives filtered light.',
      ],
      [
        'Look for a pattern',
        'Dry, pale patches on the window side after a move can point to scorch. Long spaces between small new leaves often point to too little light.',
      ],
      [
        'Change one thing',
        'Filter harsh sun with a sheer curtain or move a dim plant closer to the window in stages. Judge the change by healthy new growth.',
      ],
    ],
  },
  {
    id: 'pests',
    title: 'Look for hidden pests',
    subtitle: 'Where to look and what to do',
    art: 5,
    source: 'insects',
    tips: [
      [
        'Start underneath',
        'Move the plant away from nearby pots. Use a bright light to check the backs of leaves, joints and new shoots. Tap a leaf over white paper and watch for moving dots.',
      ],
      [
        'Match the clues',
        'Fine webbing with pale stippling suggests spider mites. Cottony clusters often mean mealybugs. Fixed, raised bumps can be scale. Silver streaks with tiny slender insects suggest thrips.',
      ],
      [
        'Clean and recheck',
        'Gently lift off visible insects. Wipe sturdy leaves with a separate damp cloth if they have no spreading spots. Inspect neighboring plants and look again in a few days.',
      ],
      [
        'If flies rise from the soil',
        'Check for standing water. Let the surface dry as much as the plant tolerates. A yellow sticky card near the mix can help you track adult gnats.',
      ],
    ],
  },
  {
    id: 'roots',
    title: 'Check the roots',
    subtitle: 'When a wet plant starts wilting',
    art: 3,
    source: 'roots',
    tips: [
      [
        'Look at the base first',
        'If the mix stays soggy and the plant wilts, empty pooled water and pause watering. A soft stem base is a reason to inspect the roots right away.',
      ],
      [
        'Check texture',
        'Support the plant at the base and ease the root ball out. Firm roots are encouraging. Soft, collapsing roots with a slipping outer layer point to decay. Color alone can mislead.',
      ],
      [
        'Give healthy roots air',
        'If firm roots remain, trim only the mushy material with clean scissors. Use a clean pot with holes, sized for the remaining roots, and fresh mix suited to this plant. Orchids need an airy orchid mix.',
      ],
      [
        'When to get a second look',
        'If the entire base is soft or no firm roots remain, keep the pot separate and show photos to a local plant clinic or garden center before repotting.',
      ],
    ],
  },
] as const
