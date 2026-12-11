import { isSpecialist } from './identity.ts'
import { speciesById, type Answers, type Source, type Clue, type Sign } from './garden.ts'

export type Action = { key: string; title: string; detail: string }
export type Finding = {
  key: string
  title: string
  why: string
  watch: string
  days: number
  urgent: boolean
  steps: Action[]
  references: Source[]
  related: { title: string; why: string }[]
}
type Cause = {
  key: string
  title: string
  why: string
  watch: string
  days: number
  source: Source
  priority: number
  steps: Action[]
}
const act = (key: string, title: string, detail: string): Action => ({ key, title, detail })

export function diagnose(a: Answers): Finding {
  const p = speciesById(a.species)
  const has = (s: Sign) => a.signs.includes(s)
  const clue = (s: Clue) => a.clues.includes(s)
  const through = p.waterGroup === 'through',
    bark = p.waterGroup === 'bark',
    even = p.waterGroup === 'even'
  const wet = a.moisture === 'wet',
    dry = a.moisture === 'dry',
    unknown = a.moisture === 'unsure'
  const direct = a.light === 'direct',
    dim = a.light === 'low'
  const sunLover = ['jade', 'echeveria', 'aloe', 'cactus'].includes(p.id)
  const soft = has('soft'),
    leafRisk = clue('spread')
  const insect = ['webs', 'cotton', 'bumps', 'silver', 'sticky'].some(k => clue(k as Clue))
  const pests = insect || (has('pests') && !clue('flies'))
  const noHole = a.drain === 'no'
  const risks: Cause[] = []
  function add(
    key: string,
    priority: number,
    title: string,
    why: string,
    watch: string,
    days: number,
    source: Source,
    ...steps: Action[]
  ) {
    risks.push({ key, priority, title, why, watch, days, source, steps })
  }
  const separate = act(
    'isolate',
    'Give it some space',
    'Move it away from other plants today. Check nearby pots for similar signs and keep tools separate.',
  )
  const drain = act(
    'drain',
    'Empty the saucer',
    'Lift the inner pot out of any decorative cover. Tip away pooled water and make sure the drainage holes are open.',
  )
  const holes = act(
    'holes',
    'Give water a way out',
    'Check for a removable nursery pot. If the roots sit in a sealed pot, use a pot with drainage holes before the next watering.',
  )
  const media = bark
    ? 'a fresh, airy orchid mix'
    : through
      ? 'a fresh, quick-draining mix suited to this plant'
      : 'fresh, well-draining potting mix'
  const inspect = act(
    'inspect',
    'Feel the roots',
    'Support the base and slide the root ball out gently. Look for roots that collapse or feel mushy. Firm roots can be healthy even if they are dark.',
  )
  const replant = act(
    'replant',
    'Keep the firm roots',
    'If you find decay and healthy roots remain, trim only mushy parts with clean scissors. Repot in ' +
      media +
      ' in a clean pot with holes. If the whole base is soft, ask a plant clinic to assess it first.',
  )
  const measure = act(
    'measure',
    bark ? 'Feel inside the orchid mix' : 'Check below the surface',
    bark
      ? 'Reach inside the bark or moss near the edge. Damp moss can hold water even when the top looks dry. Check several spots before watering.'
      : through
        ? 'Slide a clean wooden stick down the side toward the bottom. If damp mix sticks to it, wait. This plant stores water and needs a full dry-down.'
        : even
          ? 'Touch the top of the mix, then feel just below it. This plant likes light, even moisture. If the pot is heavy and wet, empty any pooled water.'
          : 'Feel the mix an inch or two down near the edge and lift the pot. Dry mix and a light pot point to thirst. Cool, damp mix means you can wait.',
  )
  const wetPause = act(
    'pause',
    'Pause watering',
    'Let air return to the root zone. ' +
      (bark
        ? 'Check inside the moss or bark before adding water again.'
        : through
          ? 'Wait for the mix to dry through before the next watering.'
          : even
            ? 'Check daily as the mix returns to light, even moisture. Keep the root ball from drying out completely.'
            : 'Check below the surface again before watering.'),
  )
  const water = act(
    'water',
    through ? 'Water only if dry throughout' : bark ? 'Rehydrate the orchid mix' : 'Water slowly, then drain',
    (a.drain !== 'yes' ? 'Confirm the inner pot has drainage holes first. ' : '') +
      (bark
        ? 'Run room-temperature water through the bark or moss. Keep the center of the leaves dry and allow all excess to drain.'
        : through
          ? 'If the full pot is dry, the base is firm and the plant is actively growing, wet the mix evenly and drain completely. A resting desert cactus may need longer.'
          : 'If the pot is light and the mix has dried, pour slowly across the mix until water runs out. Use several passes if it runs down the sides. Empty the saucer.'),
  )
  if (isSpecialist(p.id) && !soft && !pests && !leafRisk) {
    return {
      key: 'specialist',
      title: 'Check the needs of this plant',
      urgent: false,
      days: Math.min(4, p.interval),
      why: p.tip,
      watch: 'Compare the newest growth with today’s photo. Watch for spreading marks or a soft base.',
      steps: [
        act('specific', 'Check moisture', p.water),
        act('light', 'Check light and airflow', p.light),
        act(
          'look',
          'Inspect the damaged area',
          'Look at both sides of the affected leaf and check whether the mark is getting larger.',
        ),
      ],
      references: [p.source, 'overview'],
      related: [],
    }
  }
  if (!a.signs.length && !a.clues.length && !wet && !dry && !noHole && !dim) {
    return {
      key: 'baseline',
      title: 'Watch the next leaf',
      urgent: false,
      days: Math.min(5, p.interval),
      why: 'This photo gives you a starting point. If the plant is wilting, curling or losing leaves, add that change to narrow down the cause.',
      steps: [
        a.moisture === 'damp' ? act('damp', 'Hold off on watering', p.water) : measure,
        act(
          'back',
          'Check the undersides',
          'Look along the veins and new growth for moving specks, fine webbing or sticky patches.',
        ),
        act('light', 'Check its light', p.light),
      ],
      watch:
        'Compare the same leaves in similar light. Look for new discoloration, drooping or a change in the newest growth.',
      references: [...new Set<Source>(['overview', 'water', p.source])],
      related: [],
    }
  }
  if (soft) {
    add(
      'root',
      110,
      'Possible root or stem rot',
      'Soft tissue at the base can mean the plant is losing roots. A texture check will tell you more than a leaf color.',
      'Look for a firm base and no new soft areas. If softness spreads or the plant collapses, take photos to a local plant clinic today.',
      1,
      'roots',
      act(
        'hold',
        'Stop watering and separate it',
        'Move the pot away from other plants. Empty standing water and check the base today, even if the surface looks dry.',
      ),
      inspect,
      replant,
    )
  } else if (wet) {
    add(
      'wet',
      has('droop') || has('drop') || has('yellow') || noHole ? 88 : 70,
      'Roots may be staying too wet',
      (has('droop') ? 'A plant can wilt in wet soil. ' : '') +
        'When the mix stays saturated, roots have trouble getting oxygen. Check drainage and root firmness before adding water.',
      'The pot should gradually feel lighter. If it stays heavy, the plant wilts further or the base softens, inspect the roots right away.',
      1,
      'water',
      wetPause,
      drain,
      ...(noHole ? [holes] : []),
      ...(has('droop')
        ? [
            act(
              'wetinspect',
              'Check for damaged roots',
              'If the plant keeps wilting in wet mix, slide it out gently today. If any roots feel soft and collapse easily, choose “Soft stems” in a new checkup.',
            ),
          ]
        : []),
    )
  }
  if (leafRisk) {
    add(
      'spread',
      96,
      'Spreading leaf damage',
      'Wet or expanding patches can be a sign of a leaf spot problem. Several causes look alike, so first limit spread.',
      'Mark the edge of a spot in a photo. If more leaves develop spots or a patch grows, bring photos to a plant clinic.',
      2,
      'leaf',
      separate,
      act(
        'dryLeaves',
        'Keep the leaves dry',
        'Water only the potting mix when it needs it. Stop misting, leave air space between pots and remove fallen leaves.',
      ),
      act(
        'leafLog',
        'Photograph the spots',
        'Take a close-up in daylight. Compare the same leaf at the next check-in to see whether the edges have moved.',
      ),
    )
  }
  if (pests) {
    const matches = [
      [
        'webs',
        'Spider mites may be present',
        'Fine webbing with pale specks often points to spider mites. Tap a leaf over white paper and watch for moving dots.',
      ],
      [
        'cotton',
        'Possible mealybugs',
        'Cottony white clusters in leaf joints often point to mealybugs. Look closely where new leaves join the stem.',
      ],
      [
        'bumps',
        'Possible scale insects',
        'Fixed, raised bumps along stems or leaf veins are a common sign of scale insects. Look for sticky residue below them.',
      ],
      [
        'silver',
        'Thrips may be present',
        'Silver scarring and tiny, slender moving insects fit thrips damage. Check folded leaves and fresh shoots.',
      ],
      [
        'sticky',
        'Look for sap-feeding insects',
        'Sticky residue can be left by aphids, mealybugs or scale. Look under leaves and along stems.',
      ],
    ] as const
    const hits = matches.filter(([key]) => clue(key))
    const main = hits[0]
    add(
      'pests',
      95,
      hits.length > 1 ? 'Check for several pests' : (main?.[1] ?? 'A possible pest problem'),
      hits.length
        ? hits.map(x => x[2]).join(' ')
        : 'Insects and fine webbing can be hard to see on top of a leaf. The undersides and tender shoots are the best places to check.',
      'Check the same leaf and nearby pots for moving dots, fresh residue or new webbing. Keep the plant separate while you still see pests.',
      3,
      'insects',
      separate,
      act(
        'scout',
        'Inspect the undersides',
        'Use bright light. Check the veins and stems, then tap a leaf over white paper to spot tiny moving insects.',
      ),
      act(
        'clean',
        'Remove visible pests',
        leafRisk
          ? 'Gently lift off visible insects without wetting spotted leaves. Clean your hands and tools before checking other plants.'
          : 'Gently lift away visible insects. On sturdy, smooth leaves, wipe both sides with a fresh damp cloth. Recheck new growth in a few days.',
      ),
    )
  }
  if (clue('flies')) {
    add(
      'flies',
      66,
      'Possible fungus gnats',
      'Small flies lifting off the mix often mean fungus gnats. They favor damp mix and rarely explain sudden collapse on their own.',
      'Look for fewer flies around the pot. If wilting continues, inspect the roots as well.',
      3,
      'insects',
      act(
        'gnats',
        'Check for fungus gnats',
        'Clear fallen leaves and let the surface dry as much as this plant tolerates. A yellow sticky card near the mix can help you monitor adult gnats.',
      ),
    )
  }
  if (dry && !soft) {
    const thirsty = has('droop') || has('curl') || has('brown') || has('drop')
    add(
      'dry',
      thirsty ? (through ? 74 : 85) : 50,
      through ? 'Check for dehydration' : thirsty ? 'Likely water stress' : 'The mix may be too dry',
      through
        ? 'This plant stores water. A dry surface is normal, so check the bottom of the pot and the firmness of the leaves before watering.'
        : bark
          ? 'Dry orchid mix can leave the thick leaves limp. Check inside the pot, since moss holds moisture much longer than bark.'
          : 'Dry mix and a light pot suggest the roots may be short of water.' +
            (has('droop') ? ' Leaves lose firmness when they can’t replace the water they lose.' : ''),
      through
        ? 'Watch for firmer growth. If the base softens, inspect the roots before watering again.'
        : 'Look for firmer leaves. If the mix is now damp but the plant still wilts, check the roots instead of watering again.',
      through ? 3 : 1,
      'water',
      ...(noHole ? [holes] : []),
      ...(through || bark ? [measure] : []),
      water,
    )
  }
  if (noHole && !soft && !wet && !dry) {
    add(
      'drain',
      76,
      'Water may be trapped',
      'A pot without an outlet can hold water below a dry-looking surface.',
      'Check that water can leave freely and the base stays firm.',
      2,
      'water',
      holes,
      measure,
    )
  }
  const sun = clue('bleach') || (direct && !sunLover && (has('spots') || has('brown') || has('curl')))
  if (sun && !leafRisk) {
    add(
      'sun',
      clue('bleach') ? 89 : 73,
      'Possible sun scorch',
      'Pale, dry damage facing the window can appear after intense sun, especially after a change of location.',
      'Old patches will remain. Check whether new leaves stay evenly colored and the damaged areas stop expanding.',
      4,
      'environment',
      act(
        'shade',
        'Soften the strongest sun',
        'Use a sheer curtain or pull the plant back from harsh afternoon rays. Keep the spot bright. Introduce stronger light in small steps.',
      ),
    )
  }
  if (dim && !sun) {
    add(
      'dim',
      has('slow') ? 83 : has('yellow') || has('drop') ? 63 : 34,
      'It may need more light',
      'Dim light slows growth and the mix dries more slowly. Long gaps between small, pale new leaves are a useful clue.',
      'Look for shorter gaps between new leaves over the next few weeks. Check the mix as light changes.',
      7,
      'light',
      act(
        'light',
        'Move closer to daylight',
        sunLover
          ? 'Move toward a bright window in stages. Start with softer morning sun before adding stronger direct light.'
          : 'Choose a brighter window with filtered daylight. Move closer in stages to avoid scorching tender leaves.',
      ),
    )
  }
  if (has('brown') || clue('salt')) {
    add(
      'tips',
      clue('salt') ? 78 : 44,
      clue('salt') ? 'Possible mineral buildup' : 'Dry or stressed leaf tips',
      clue('salt')
        ? 'A crust on the pot alongside damaged foliage can signal a buildup of minerals or fertilizer salts.'
        : 'Uneven moisture, hot dry air and dissolved minerals can all damage leaf tips.' +
            (['prayer', 'spider', 'id-dracaena-fragrans', 'id-dracaena-marginata'].includes(p.id)
              ? ' This plant can be especially sensitive to minerals in water.'
              : ''),
      'Brown tissue stays brown. Watch whether the next leaf opens with a clean edge.',
      5,
      'tips',
      act(
        'tips',
        'Check for heat and mineral crust',
        'Move the plant out of hot airflow. Pause extra fertilizer if there is a crust on the pot. Try low-mineral water when the plant is next ready to drink.',
      ),
    )
  }
  if (has('spots') && !sun && !leafRisk) {
    add(
      'spots',
      59,
      'Check the pattern of the spots',
      'The location and speed of change help distinguish physical damage from a spreading leaf problem.',
      'Compare with a photo in two days. If spots spread or turn wet, separate the pot and choose “Wet or spreading spots” in a new checkup.',
      2,
      'leaf',
      act(
        'mark',
        'Compare the same leaf',
        'Photograph the marks in daylight. Keep leaves dry and give the plant space. Look for new patches on neighboring leaves.',
      ),
    )
  }
  if (clue('aged') && (has('yellow') || has('drop')) && !has('droop')) {
    add(
      'aging',
      67,
      'It may be normal leaf aging',
      'If only one or two of the oldest leaves are fading while new growth looks healthy, the plant may be shedding old foliage.',
      'Look for healthy new growth. If yellowing starts higher on the plant, reassess the moisture and light.',
      6,
      'overview',
      act(
        'aging',
        'Compare old and new leaves',
        'Check whether the change is confined to the lowest leaves. Remove a leaf once it is fully spent and easy to release.',
      ),
    )
  }
  if (clue('move') || clue('draft') || has('drop')) {
    add(
      'change',
      clue('move') || clue('draft') ? 72 : 38,
      'Stress from a change in conditions',
      'Sudden changes in light, root disturbance or a draft can trigger leaf drop and curling.',
      'Check whether leaf loss slows and new buds stay firm. Reassess if fresh leaves begin to fall.',
      4,
      'environment',
      act(
        'stable',
        'Keep its spot steady',
        'Choose a spot away from radiators, vents and cold glass. Avoid repeated moves or more repotting while it settles, unless drainage or decay needs attention.',
      ),
    )
  }
  if (has('slow') && !dim) {
    add(
      'growth',
      40,
      'A pause in growth',
      'Shorter days or slower seasonal growth can reduce the number of new leaves. Check the newest shoot and the spacing between leaves.',
      'Look for a new bud or a leaf opening over the coming weeks. Compare a photo taken from the same angle.',
      7,
      'environment',
      act(
        'growth',
        'Check the light at midday',
        p.light + ' Hold off on extra fertilizer while growth is slow.',
      ),
    )
  }
  if (unknown && !soft) {
    add(
      'unknown',
      has('droop') || has('yellow') || has('curl') ? 80 : 36,
      'Check moisture first',
      'Too much and too little water can look very similar above the soil. Feeling the mix will help decide between them.',
      'Repeat the checkup as soon as you know whether the mix is dry, damp or wet.',
      1,
      'water',
      measure,
    )
  }
  if (has('curl') && p.id === 'prayer') {
    add(
      'fold',
      58,
      'Check again in daylight',
      'Prayer plant leaves fold upward naturally in the evening. Persistent daytime curling is a better clue to stress.',
      'Check the leaves in the middle of the day. If they remain rolled, check moisture, light and pests.',
      1,
      'prayer',
      act(
        'fold',
        'Compare morning and evening',
        'Look at the same leaf in daylight. Move it away from a hot vent and check the back of curled leaves for insects.',
      ),
    )
  }
  if (!risks.length || ((has('yellow') || has('curl') || has('droop')) && !unknown && !wet && !dry)) {
    const yellow = has('yellow')
    add(
      'review',
      30,
      yellow
        ? 'Check which leaves changed'
        : has('curl')
          ? 'Check the curled leaves'
          : 'Look beyond watering',
      yellow
        ? 'Where yellowing starts matters. A single older leaf can fade naturally. Several new yellow leaves call for a closer look at roots and pests.'
        : 'The mix is slightly damp. Heat, a draft or insects can stress the leaves even when moisture looks right.',
      'Look for a firm stem and healthy new leaves. If symptoms spread, repeat the checkup with new observations.',
      2,
      'overview',
      act(
        'review',
        'Inspect the newest growth',
        'Check under leaves for moving dots, webbing and sticky residue. Feel the base for softness and note whether older or newer leaves changed first.',
      ),
      act(
        'air',
        'Check for hot or cold drafts',
        'Move leaves clear of heating vents and cold window glass. Keep the plant in steady light while you observe it.',
      ),
    )
  }
  risks.sort((l, r) => r.priority - l.priority)
  const primary = risks[0]
  const steps: Action[] = []
  const push = (step: Action) => {
    if (!steps.some(s => s.key === step.key) && !(soft && step.key === 'isolate')) steps.push(step)
  }
  for (const risk of risks) {
    if (risk.priority < 45 && risk !== primary && risks.length > 2 && risk.key !== 'tips') continue
    for (const step of risk.steps) push(step)
  }
  if ((unknown || noHole) && !soft && !wet && !dry) push(measure)
  if (a.moisture === 'damp' && !soft && !noHole)
    push(
      act(
        'damp',
        'Wait before watering',
        p.waterGroup === 'general'
          ? 'The mix still holds moisture. Check it again below the surface and make sure the pot can drain.'
          : p.water,
      ),
    )
  if (steps.length === 1)
    push(
      act(
        'observe',
        has('yellow') ? 'Check which leaves are fading' : 'Track the same leaves',
        has('yellow')
          ? 'If just one older leaf is fading, watch the new growth. If several are yellowing, check that the pot drains and look under leaves for pests.'
          : 'Use a photo taken in daylight to compare the same leaves at your next check-in.',
      ),
    )
  const related = risks
    .slice(1)
    .filter(r => r.priority >= 50 && r.key !== 'aging' && r.key !== 'unknown' && r.key !== 'drain')
    .slice(0, 2)
    .map(({ title, why }) => ({ title, why }))
  const references = [...new Set([primary.source, ...risks.map(r => r.source), p.source])].slice(0, 5)
  const reminder = risks
    .filter(r => r.days < primary.days && r.priority >= 45)
    .sort((x, y) => x.days - y.days)[0]
  return {
    key: primary.key,
    title: primary.title,
    why: primary.why,
    watch: reminder ? reminder.watch + ' ' + primary.watch : primary.watch,
    days: reminder?.days ?? primary.days,
    urgent: soft || leafRisk || pests || (wet && has('droop')),
    steps,
    references,
    related,
  }
}
