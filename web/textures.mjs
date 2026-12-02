export const recordings = {
  RAIN: { file: 'window-rain.ogg', gain: 1.65, lowpass: 5700, width: .3 },
  CABIN_RAIN: { file: 'window-rain.ogg', gain: 1.35, lowpass: 1100, width: .22 },
  FIRE: { file: 'fireplace.mp3', gain: .95, lowpass: 3600, width: .27 },
  CARRIAGE: { file: 'train.mp3', gain: 1.25, lowpass: 680, width: .15 },
  RAILS: { file: 'train.mp3', gain: 1.15, highpass: 160, lowpass: 3000, width: .4 },
  SURF: { file: 'shore.ogg', gain: .85, lowpass: 1950, width: .25 },
  SHORE_WASH: { file: 'shore.ogg', gain: 1.05, highpass: 410, lowpass: 5200, width: .4 },
  WAVE_BREAK: { file: 'shore.ogg', gain: 1.15, duration: 7, width: .3 },
  MURMUR: { file: 'cafe.ogg', gain: 1.05, lowpass: 3200, width: .25 },
  THUNDER: { file: 'thunder.ogg', gain: 1.3, lowpass: 1050, duration: 9, offset: 2.45, width: .35 },
  CREEK: { file: 'creek.ogg', gain: 1.05, lowpass: 4200, width: .25 },
  SHALLOWS: { file: 'creek.ogg', gain: .85, highpass: 800, lowpass: 6200, width: .4 },
  ROCK_SPLASH: { file: 'creek.ogg', gain: 1.12, highpass: 500, duration: 3, width: .45 },
  NIGHT_INSECTS: { file: 'summer-night.mp3', gain: .85, lowpass: 5600, width: .27 },
  FROG_CALLS: { file: 'summer-night.mp3', gain: 1.2, highpass: 500, lowpass: 2600, duration: 5, width: .4 },
  AVENUE: { file: 'city.mp3', gain: .92, lowpass: 1850, width: .27 },
  PASSING_CAR: { file: 'city.mp3', gain: 1.24, lowpass: 3000, duration: 5, width: .5 },
  INDOOR_RAIN: { file: 'indoor-rain.mp3', gain: 6.0, highpass: 105, lowpass: 6400, width: .12 },
  ROOM_IN_RAIN: { file: 'rain-room-tone.mp3', gain: 5.5, highpass: 65, lowpass: 920, width: .13 },
  SHELTERED_TRAFFIC: { file: 'city.mp3', gain: .63, highpass: 65, lowpass: 550, width: .13 },
  PANE_TAPS: {
    file: 'window-taps.mp3', gain: 5.1, highpass: 420, lowpass: 5400, width: .25,
    duration: 1.15, offsets: [7.6, 12.1, 18.86, 29.23, 35.6, 45.1, 60.72],
  },
  HEARTH: {
    file: 'stereo-campfire.mp3', gain: 2, highpass: 85, lowpass: 7000, width: .16,
    presence: { frequency: 1900, gain: 3.5 },
  },
  PINE_POP: {
    file: 'pine-fire.mp3', gain: 2, highpass: 270, lowpass: 6800, width: .19,
    duration: 1.15, offsets: [.48, 13.35, 19.72, 24.23, 29.72, 37.1],
  },
}

export const recordingFor = layer => recordings[layer.recordingKind ?? layer.kind]

export const between = (min, max, random) => min + (max - min) * random()

export function textureSlice(bufferDuration, previous, random = Math.random) {
  const duration = Math.min(bufferDuration, between(22, 38, random))
  const limit = Math.max(0, bufferDuration - duration - .1)
  let offset = between(0, limit, random)
  if (previous !== undefined && limit > 0) {
    // Sample only from the part of the recording away from the previous entry point.
    const gap = Math.min(15, limit * .35)
    const left = Math.max(0, Math.min(limit, previous - gap))
    const right = Math.min(limit, previous + gap)
    const pick = between(0, left + limit - right, random)
    offset = pick < left ? pick : right + pick - left
  }
  return { offset, duration, overlap: Math.min(5.5, duration / 4) }
}

export const equalPowerIn = Float32Array.from({ length: 64 }, (_, i) => Math.sin(i / 63 * Math.PI / 2))
export const equalPowerOut = equalPowerIn.slice().reverse()
