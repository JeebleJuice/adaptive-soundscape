export const extraScenes = [
  {
    id: 'CREEKSIDE', title: 'Creekside', subtitle: 'Water threading through moss and stone',
    layers: [
      { id: 'creek', name: 'Running creek', kind: 'CREEK', volume: .72 },
      { id: 'shallows', name: 'Shallow ripples', kind: 'SHALLOWS', volume: .38 },
      { id: 'leaves', name: 'Wind in the leaves', kind: 'WIND', volume: .28 },
      { id: 'rock_splash', name: 'Splashes on stones', kind: 'ROCK_SPLASH', volume: .31, intervalSeconds: [12, 31] },
      { id: 'creek_owl', name: 'Distant owl', kind: 'OWL', volume: .17, intervalSeconds: [50, 92] },
    ],
  },
  {
    id: 'SUMMER_NIGHT', title: 'Summer night', subtitle: 'Tree frogs and insects beyond the porch',
    layers: [
      { id: 'insects', name: 'Night insects', kind: 'NIGHT_INSECTS', volume: .64 },
      { id: 'night_air', name: 'Warm breeze', kind: 'WIND', volume: .32 },
      { id: 'field_rustle', name: 'Grasses and leaves', kind: 'LEAF_RUSTLE', volume: .28 },
      { id: 'frogs', name: 'Tree frog calls', kind: 'FROG_CALLS', volume: .38, intervalSeconds: [16, 36] },
      { id: 'porch_owl', name: 'Distant owl', kind: 'OWL', volume: .19, intervalSeconds: [50, 105] },
    ],
  },
  {
    id: 'CITY_AT_DUSK', title: 'City at dusk', subtitle: 'Wet streets, passing headlights and distant voices',
    layers: [
      { id: 'avenue', name: 'Wet avenue', kind: 'AVENUE', volume: .65 },
      { id: 'city_rain', name: 'Rain at the curb', kind: 'RAIN', volume: .33 },
      { id: 'sidewalk', name: 'Distant voices', kind: 'MURMUR', volume: .23 },
      { id: 'passing_car', name: 'Passing cars', kind: 'PASSING_CAR', volume: .36, intervalSeconds: [11, 26] },
      { id: 'curb_drops', name: 'Drops from the awning', kind: 'DROPS', volume: .28, intervalSeconds: [9, 23] },
    ],
  },
]

// Browser recording choices keep the Android catalog and saved layer IDs intact.
const roomRecordings = {
  RAINY_ROOM: {
    window_rain: { recordingKind: 'INDOOR_RAIN', volume: .84 },
    room_tone: { recordingKind: 'ROOM_IN_RAIN', volume: .22 },
    distant_traffic: { recordingKind: 'SHELTERED_TRAFFIC', volume: .10 },
    window_drops: { recordingKind: 'PANE_TAPS', volume: .39, intervalSeconds: [18, 44] },
    thunder: { volume: .25 },
  },
  FOREST_CABIN: {
    fire: { recordingKind: 'HEARTH', name: 'Fire crackle', volume: .82 },
    roof_rain: { volume: .23 },
    forest_wind: { volume: .16 },
    timber_creaks: { recordingKind: 'PINE_POP', name: 'Settling logs', volume: .35, intervalSeconds: [20, 54] },
    distant_owl: { volume: .16 },
  },
}

export function browserScenes(sharedScenes) {
  return [...sharedScenes.map(scene => {
    if (!roomRecordings[scene.id]) return scene
    return { ...scene, layers: scene.layers.map(layer => ({ ...layer, ...roomRecordings[scene.id][layer.id] })) }
  }), ...extraScenes]
}

// Each pair is [volume, tone]. Each row follows the layer order in the scene catalog.
const rows = {
  RAINY_ROOM: [
    ['Quiet drizzle', [[.55,.40],[.38,.36],[.08,.32],[.18,.43],[.06,.35]], [.26,.12]],
    ['Window seat', [[.84,.53],[.22,.45],[.10,.4],[.39,.54],[.25,.44]], [.5,.48]],
    ['Rolling storm', [[.97,.59],[.28,.43],[.12,.35],[.54,.59],[.68,.54]], [.74,.78]],
  ],
  NIGHT_TRAIN: [
    ['Sleeper car', [[.62,.31],[.26,.29],[.17,.34],[.15,.31],[.12,.32]], [.28,.21]],
    ['Window seat', [[.45,.49],[.68,.56],[.37,.59],[.28,.44],[.36,.52]], [.49,.52]],
    ['Through the hills', [[.58,.43],[.76,.66],[.48,.54],[.58,.38],[.27,.62]], [.76,.48]],
  ],
  FOREST_CABIN: [
    ['Banked embers', [[.59,.41],[.09,.32],[.12,.33],[.21,.38],[.08,.38]], [.29,.22]],
    ['By the hearth', [[.91,.56],[.21,.42],[.14,.37],[.43,.54],[.17,.49]], [.61,.43]],
    ['Rain on the roof', [[.58,.48],[.74,.57],[.47,.48],[.32,.46],[.16,.44]], [.47,.35]],
  ],
  OCEAN_AT_NIGHT: [
    ['Still beach', [[.4,.32],[.32,.42],[.15,.36],[.14,.34],[.04,.3]], [.29,.13]],
    ['Waterline', [[.66,.47],[.69,.67],[.29,.49],[.5,.57],[.14,.4]], [.61,.33]],
    ['Rising tide', [[.87,.55],[.55,.62],[.63,.61],[.74,.65],[.38,.48]], [.82,.61]],
  ],
  CAFE: [
    ['Quiet corner', [[.39,.29],[.14,.35],[.44,.39],[.14,.32],[.1,.32]], [.26,.19]],
    ['Morning coffee', [[.65,.53],[.31,.48],[.26,.44],[.47,.56],[.47,.52]], [.57,.49]],
    ['Lunch rush', [[.85,.64],[.51,.56],[.18,.39],[.66,.66],[.63,.63]], [.79,.73]],
  ],
  CREEKSIDE: [
    ['Mossy bend', [[.48,.34],[.24,.39],[.24,.3],[.18,.4],[.12,.38]], [.28,.29]],
    ['Water over stones', [[.76,.54],[.61,.64],[.3,.46],[.49,.62],[.18,.5]], [.6,.4]],
    ['After the rain', [[.9,.53],[.75,.71],[.46,.57],[.64,.66],[.12,.41]], [.82,.28]],
  ],
  SUMMER_NIGHT: [
    ['Late porch', [[.42,.3],[.31,.35],[.18,.34],[.18,.37],[.08,.38]], [.25,.22]],
    ['Garden after dark', [[.67,.51],[.3,.44],[.38,.56],[.41,.54],[.22,.48]], [.53,.43]],
    ['Pond chorus', [[.74,.59],[.16,.36],[.28,.48],[.71,.66],[.32,.57]], [.82,.58]],
  ],
  CITY_AT_DUSK: [
    ['Behind the glass', [[.45,.29],[.42,.37],[.13,.31],[.12,.31],[.17,.39]], [.27,.38]],
    ['Street corner', [[.69,.53],[.31,.5],[.32,.44],[.4,.5],[.34,.56]], [.57,.54]],
    ['Evening commute', [[.84,.65],[.32,.56],[.46,.53],[.67,.64],[.37,.63]], [.83,.64]],
  ],
}

export function mixPresets(scene) {
  const eventLayers = scene.layers.filter(layer => layer.intervalSeconds)
  return (rows[scene.id] ?? []).map(([name, levels, rates]) => ({
    name,
    layers: Object.fromEntries(scene.layers.map((layer, index) => [layer.id, levels[index][0]])),
    tones: Object.fromEntries(scene.layers.map((layer, index) => [layer.id, levels[index][1]])),
    rates: Object.fromEntries(eventLayers.map((layer, index) => [layer.id, rates[index]])),
  }))
}
