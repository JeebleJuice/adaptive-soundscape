import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { eventDelay, peakCeilingCurve, renderSound, sampleRate, scheduledDelay, SoundscapeAudio } from './audio.mjs'
import { normalizeMix, occurrenceMultiplier, readState, timerWindow, toneDecibels } from './state.mjs'
import { equalPowerIn, equalPowerOut, recordingFor, recordings, textureSlice } from './textures.mjs'
import { motionFrame } from './visuals.mjs'

import { browserScenes, mixPresets } from './scenes.mjs'

const shared = JSON.parse(await readFile(new URL('../app/src/main/resources/soundscape-scenes.json', import.meta.url)))
const scenes = browserScenes(shared)
const layers = [...new Map(scenes.flatMap(scene => scene.layers).map(layer => [layer.kind, layer])).values()]

test('every scene layer produces valid non-silent browser PCM', () => {
  for (const layer of layers) {
    const samples = renderSound(layer)
    let peak = 0
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
    assert.ok(peak > .01 && peak < 1, layer.kind)
    if (layer.intervalSeconds) {
      assert.equal(samples.length, sampleRate * 5)
      assert.ok(Math.abs(samples[0]) + Math.abs(samples.at(-1)) < .001, layer.kind)
    } else {
      assert.ok(samples.length >= sampleRate * 23, layer.kind)
      const front = samples.subarray(0, sampleRate / 10)
      let jump = 0
      for (let index = 1; index < front.length; index++) jump = Math.max(jump, Math.abs(front[index] - front[index - 1]))
      assert.ok(Math.abs(samples[0] - samples.at(-1)) <= jump * 2 + .0001, layer.kind)
    }
  }
})

test('sound generation is deterministic', () => {
  assert.deepEqual(renderSound(layers[0]), renderSound(layers[0]))
})

test('fire limits high-frequency changes and nearby thunder has energy early in the event', () => {
  const fire = renderSound(layers.find(layer => layer.kind === 'FIRE'))
  let energy = 0
  let adjacentDifference = 0
  for (let index = 1; index < fire.length; index++) {
    energy += fire[index] ** 2
    adjacentDifference += (fire[index] - fire[index - 1]) ** 2
  }
  assert.ok(Math.sqrt(adjacentDifference / energy) < .3)

  const thunder = renderSound(layers.find(layer => layer.kind === 'THUNDER'))
  const firstRumble = thunder.subarray(sampleRate / 5, sampleRate)
  const rms = Math.sqrt(firstRumble.reduce((sum, sample) => sum + sample * sample, 0) / firstRumble.length)
  assert.ok(rms > .06)

  const droplets = renderSound(layers.find(layer => layer.kind === 'DROPS'))
  assert.ok(droplets.subarray(0, sampleRate * .4).every(sample => sample === 0))
  assert.ok(droplets.subarray(sampleRate * .45, sampleRate * .55).some(sample => Math.abs(sample) > .08))
})

test('event delays stay between scene-defined bounds', () => {
  for (const { intervalSeconds } of layers) {
    if (!intervalSeconds) continue
    const [min, max] = intervalSeconds
    assert.equal(eventDelay(intervalSeconds, () => 0), min)
    assert.equal(eventDelay(intervalSeconds, () => .5), (min + max) / 2)
    assert.equal(eventDelay(intervalSeconds, () => 1), max)
  }
})

test('mix levels are constrained and invalid scene or channel data is dropped', () => {
  const mix = normalizeMix({ sceneId: 'RAINY_ROOM', master: 1.4, layers: { window_rain: -2, other: 1 } }, scenes)
  assert.equal(mix.master, 1)
  assert.equal(mix.layers.window_rain, 0)
  assert.equal(mix.layers.room_tone, .22)
  assert.equal(mix.layers.other, undefined)
  assert.equal(normalizeMix({ sceneId: 'missing' }, scenes).sceneId, scenes[0].id)
})

test('saved mixes survive a round trip and invalid storage is handled', () => {
  const mix = normalizeMix({ sceneId: 'NIGHT_TRAIN', master: 0 }, scenes)
  const favourite = { id: 'first', name: 'Quiet train', mix }
  const storage = value => ({ getItem: () => value })
  assert.deepEqual(readState(storage(JSON.stringify({ mix, favourites: [favourite, null, favourite] })), scenes), {
    mix, favourites: [favourite],
  })
  assert.deepEqual(readState(storage('{broken'), scenes), { mix: normalizeMix(null, scenes), favourites: [] })
  assert.deepEqual(readState({ getItem: () => { throw new Error('blocked') } }, scenes).favourites, [])
})

test('normal timers fade during the last 30 seconds and short tests fade immediately', () => {
  assert.deepEqual(timerWindow(100, 1500), { fadeFrom: 1570, end: 1600 })
  assert.deepEqual(timerWindow(100, 10), { fadeFrom: 100, end: 110 })
})

function fakeAudioContext() {
  const nodes = []
  const parameter = () => ({
    value: 1,
    setValueAtTime(value) { this.value = value },
    setTargetAtTime(value) { this.value = value },
    linearRampToValueAtTime(value) { this.value = value },
    setValueCurveAtTime() {},
    cancelAndHoldAtTime() {},
  })
  const context = {
    currentTime: 0,
    destination: {},
    createGain: () => ({ gain: parameter(), connect() {}, disconnect() {} }),
    createDynamicsCompressor: () => ({ threshold: parameter(), knee: parameter(), ratio: parameter(), attack: parameter(), release: parameter(), connect() {} }),
    createWaveShaper: () => ({ connect() {} }),
    createAnalyser: () => ({ connect() {}, disconnect() {} }),
    createBiquadFilter: () => ({ frequency: parameter(), Q: parameter(), gain: parameter(), connect() {}, disconnect() {} }),
    createStereoPanner: () => ({ pan: parameter(), connect() {}, disconnect() {} }),
    createBufferSource() {
      const node = {
        connect() {}, disconnect() {},
        start(time, offset, duration) { Object.assign(this, { started: time, offset, duration }) },
        stop() { this.stopped = true },
      }
      nodes.push(node)
      return node
    },
  }
  return { context, nodes }
}

function audioWithBuffers(context, scene, random) {
  const audio = new SoundscapeAudio(context, random)
  for (const layer of scene.layers) {
    const file = recordingFor(layer)?.file
    if (file) audio.buffers.set(file, { duration: file === 'thunder.ogg' ? 19 : 120 })
  }
  audio.liveBuffer = (definition, duration) => ({ duration })
  return audio
}

test('all eight scenes make every slider change its live level and allow textures to be isolated', () => {
  for (const scene of scenes) {
    const { context } = fakeAudioContext()
    const audio = audioWithBuffers(context, scene)
    const mix = normalizeMix({ sceneId: scene.id }, scenes)
    audio.play(scene, mix)
    try {
      for (const layer of audio.active.layers) {
        const id = layer.definition.id
        mix.layers[id] = 0
        audio.updateMix(mix)
        assert.equal(layer.channel.gain.value, 0, id)
        mix.layers[id] = 1
        audio.updateMix(mix)
        const maximum = .97 * (layer.recording?.gain ?? 1)
        assert.ok(Math.abs(layer.channel.gain.value - maximum) < .001, id)
        mix.layers[id] = .5
        audio.updateMix(mix)
        assert.ok(Math.abs(layer.channel.gain.value - maximum / 2) < .001, id)
        mix.layers[id] = 1
        audio.updateMix(mix)
        mix.tones[id] = 0
        audio.updateMix(mix)
        assert.equal(layer.tone.gain.value, -10, id)
        mix.tones[id] = 1
        audio.updateMix(mix)
        assert.equal(layer.tone.gain.value, 10, id)
      }
      const [first, second] = audio.active.layers
      audio.setSolo(first.definition.id)
      assert.ok(first.channel.gain.value > 0)
      assert.equal(second.channel.gain.value, 0)
      audio.setSolo(null)
      assert.ok(second.channel.gain.value > 0)
      mix.master = 0
      audio.updateMix(mix)
      assert.equal(audio.output.gain.value, 0)
      mix.master = 1
      audio.updateMix(mix)
      assert.equal(audio.output.gain.value, .65)
    } finally {
      audio.pause()
    }
  }
})

test('audition starts thunder immediately, ducks other layers, and resets after ending or muting', () => {
  const { context, nodes } = fakeAudioContext()
  const scene = scenes[0]
  const audio = audioWithBuffers(context, scene)
  const mix = normalizeMix({ sceneId: scene.id }, scenes)
  audio.play(scene, mix)
  try {
    const [rain] = audio.active.layers
    const thunder = audio.active.layers.find(layer => layer.definition.id === 'thunder')
    assert.ok(thunder.next >= 45)
    const rainLevel = rain.channel.gain.value
    audio.audition('thunder')
    const first = nodes.at(-1)
    assert.equal(first.started, .025)
    assert.equal(first.buffer, thunder.buffer)
    assert.ok(rain.channel.gain.value < rainLevel * .2)
    context.currentTime = 1
    audio.audition('thunder')
    assert.ok(first.stopped)
    const replacement = nodes.at(-1)
    first.onended()
    assert.equal(audio.active.audition.source, replacement)
    replacement.onended()
    assert.equal(audio.active.audition, null)
    assert.ok(rain.channel.gain.value > rainLevel * .9)
    audio.audition('thunder')
    mix.layers.thunder = 0
    audio.updateMix(mix)
    const count = nodes.length
    assert.ok(nodes.at(-1).stopped)
    audio.audition('thunder')
    assert.equal(nodes.length, count)
    assert.equal(audio.active.audition, null)
  } finally {
    audio.pause()
  }
})

test('recorded excerpts advance with overlapping handoffs and do not loop by source', () => {
  const { context, nodes } = fakeAudioContext()
  const scene = scenes[0]
  const audio = audioWithBuffers(context, scene, () => .5)
  audio.play(scene, normalizeMix({ sceneId: scene.id }, scenes))
  try {
    const [rain] = audio.active.layers
    const first = nodes[0]
    const handoff = rain.nextClip
    assert.ok(handoff > 0 && handoff < first.duration)
    assert.equal(first.loop, undefined)
    context.currentTime = handoff - 1
    const index = nodes.length
    audio.tick()
    const second = nodes[index]
    assert.equal(second.started, handoff)
    assert.notEqual(first.offset, second.offset)
    assert.ok(second.offset + second.duration <= 120)
  } finally {
    audio.pause()
  }
})

test('a long sequence of excerpts has varied durations, distant entry points and bounded fades', () => {
  let seed = 41
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
  const durations = new Set()
  let previous
  for (let index = 0; index < 800; index++) {
    const { offset, duration, overlap } = textureSlice(60, previous, random)
    assert.ok(offset >= 0 && offset + duration <= 60)
    assert.ok(overlap > 0 && overlap <= duration / 4)
    if (previous !== undefined) assert.ok(Math.abs(offset - previous) > 5)
    durations.add(duration)
    previous = offset
  }
  assert.ok(durations.size > 700)
  for (let index = 0; index < equalPowerIn.length; index++) {
    assert.ok(Math.abs(equalPowerIn[index] ** 2 + equalPowerOut[index] ** 2 - 1) < .0001)
  }
})

test('scene visuals read independent layer levels, isolation, live events and the timer fade', () => {
  const mix = { master: .8, layers: { fire: .25, roof_rain: .75 } }
  const frame = motionFrame({ mix, solo: 'fire', activity: { distant_owl: .5 }, fade: .5 })
  assert.equal(frame.layer('fire'), .1)
  assert.equal(frame.layer('roof_rain'), 0)
  assert.equal(frame.signal('distant_owl'), .2)
  assert.equal(frame.signal('timber_creaks'), 0)
  assert.ok(motionFrame({ mix }).layer('roof_rain') > motionFrame({ mix }).layer('fire'))
})

test('every configured recording is checked in with data and a licensed source credit', async () => {
  const credits = await readFile(new URL('./sound-credits.html', import.meta.url), 'utf8')
  const files = new Set(Object.values(recordings).map(recording => recording.file))
  assert.equal(files.size, 14)
  assert.match(credits, /Cori Samuel|Glaneur de sons/)
  for (const file of files) {
    const data = await readFile(new URL(`./sounds/${file}`, import.meta.url))
    assert.ok(data.length > 10_000, file)
    if (file.endsWith('.ogg')) assert.equal(data.subarray(0, 4).toString(), 'OggS', file)
  }
})

test('rain and cabin browser layers select new recordings while retaining the stored mixer IDs', () => {
  const expected = {
    RAINY_ROOM: { window_rain: 'indoor-rain.mp3', window_drops: 'window-taps.mp3', room_tone: 'rain-room-tone.mp3' },
    FOREST_CABIN: { fire: 'stereo-campfire.mp3', timber_creaks: 'pine-fire.mp3' },
  }
  for (const [id, files] of Object.entries(expected)) {
    const scene = scenes.find(scene => scene.id === id)
    assert.deepEqual(scene.layers.map(layer => layer.id), shared.find(scene => scene.id === id).layers.map(layer => layer.id))
    for (const [layerId, file] of Object.entries(files)) {
      const layer = scene.layers.find(layer => layer.id === layerId)
      assert.equal(recordingFor(layer).file, file)
    }
  }
  const cabin = scenes.find(scene => scene.id === 'FOREST_CABIN')
  const mix = normalizeMix({ sceneId: cabin.id }, scenes)
  assert.ok(mix.layers.fire > 3 * mix.layers.roof_rain)
})

test('manual auditions vary the actual window taps and pine pops even with a fixed random source', () => {
  for (const [sceneId, layerId] of [['RAINY_ROOM', 'window_drops'], ['FOREST_CABIN', 'timber_creaks']]) {
    const scene = scenes.find(scene => scene.id === sceneId)
    const { context, nodes } = fakeAudioContext()
    const audio = audioWithBuffers(context, scene, () => .5)
    audio.play(scene, normalizeMix({ sceneId }, scenes))
    try {
      const layer = audio.active.layers.find(layer => layer.definition.id === layerId)
      audio.audition(layerId)
      const first = nodes.at(-1)
      context.currentTime = 2
      audio.audition(layerId)
      const second = nodes.at(-1)
      assert.equal(first.buffer, layer.buffer)
      assert.equal(second.buffer, layer.buffer)
      assert.notEqual(first.offset, second.offset)
      assert.equal(second.duration, layer.recording.duration)
      assert.ok(layer.recording.offsets.includes(first.offset) && layer.recording.offsets.includes(second.offset))
    } finally { audio.pause() }
  }
})

test('the output ceiling preserves normal levels and keeps exceptional peaks below full scale', () => {
  const curve = peakCeilingCurve()
  assert.equal(curve[1024], 0)
  assert.equal(curve[512], -.5)
  assert.equal(curve[1536], .5)
  assert.ok(curve.at(-1) > .8 && curve.at(-1) < .9)
  assert.equal(curve[0], -curve.at(-1))
  for (let index = 1; index < curve.length; index++) assert.ok(curve[index] >= curve[index - 1])
})

test('each of the eight scenes has three complete and different mix presets', () => {
  assert.equal(new Set(scenes.map(scene => scene.id)).size, 8)
  for (const scene of scenes) {
    const choices = mixPresets(scene)
    assert.equal(new Set(choices.map(choice => choice.name)).size, 3, scene.id)
    for (const key of ['layers', 'tones', 'rates']) {
      assert.equal(new Set(choices.map(choice => JSON.stringify(choice[key]))).size, 3, scene.id)
      for (const choice of choices) {
        const mix = normalizeMix({ sceneId: scene.id, ...choice }, scenes)
        assert.deepEqual(mix[key], choice[key])
      }
    }
  }
})

test('older mixes keep volume and new mixes persist their tone and occurrence', () => {
  const legacy = { sceneId: 'RAINY_ROOM', master: .39, layers: { thunder: .23 } }
  const { mix, favourites } = readState({ getItem: () => JSON.stringify({
    mix: legacy, favourites: [{ id: 'legacy', name: 'Old mix', mix: legacy }],
  }) }, scenes)
  assert.equal(mix.master, .39)
  assert.equal(mix.layers.thunder, .23)
  assert.equal(mix.tones.thunder, .5)
  assert.equal(mix.rates.thunder, .5)
  assert.equal(mix.rates.window_rain, undefined)
  assert.deepEqual(favourites[0].mix, mix)
  const adjusted = normalizeMix({ ...mix, tones: { thunder: .8 }, rates: { thunder: 0 } }, scenes)
  const reloaded = readState({ getItem: () => JSON.stringify({ mix: adjusted, favourites: [{ id: 'tuned', name: 'Tuned', mix: adjusted }] }) }, scenes)
  assert.deepEqual(reloaded.favourites[0].mix, adjusted)
  assert.deepEqual(reloaded.mix, adjusted)
})

test('event frequency rescales the pending wait and off still allows a manual audition', () => {
  assert.equal(toneDecibels(.5), 0)
  assert.equal(occurrenceMultiplier(.5), 1)
  assert.equal(occurrenceMultiplier(1), 3)
  assert.equal(scheduledDelay([6, 9], 3, () => 0), 2)
  const { context, nodes } = fakeAudioContext()
  const scene = scenes[0]
  const audio = audioWithBuffers(context, scene, () => 0)
  const mix = normalizeMix({ sceneId: scene.id }, scenes)
  audio.play(scene, mix)
  try {
    const thunder = audio.active.layers.find(layer => layer.definition.id === 'thunder')
    assert.equal(thunder.next, 45)
    context.currentTime = 15
    mix.rates.thunder = 1
    audio.updateMix(mix)
    assert.equal(thunder.next, 25)
    mix.rates.thunder = 0
    audio.updateMix(mix)
    assert.equal(thunder.next, Infinity)
    const before = nodes.length
    audio.audition('thunder')
    assert.equal(nodes.length, before + 1)
    assert.equal(thunder.next, Infinity)
  } finally { audio.pause() }
})
