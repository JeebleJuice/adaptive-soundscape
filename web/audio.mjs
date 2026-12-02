import { clamp, occurrenceMultiplier, timerWindow, toneDecibels } from './state.mjs'
import { between, equalPowerIn, equalPowerOut, recordingFor, textureSlice } from './textures.mjs'

const { sin, exp, PI } = Math
const tone = (hz, t) => sin(2 * PI * hz * t)
const within = (time, duration) => time >= 0 && time <= duration
const arch = (time, duration) => within(time, duration) ? sin(PI * time / duration) : 0
const drops = [.45, 1.15, 2.05, 2.82, 3.55]
const hills = (t, period) => (.5 + .5 * tone(1 / period, t)) ** 2
const pulse = (age, decay) => age >= 0 ? (1 - exp(-age * 130)) * exp(-age * decay) : 0

// Mirrors the envelopes, filters and loop lengths in the Android synthesizer.
const recipes = {
  RAIN: (t, white, smooth, slow, mid) => .78 * smooth + .18 * white + .5 * mid,
  DROPS: (t, white, smooth, slow, mid) => {
    let envelope = 0
    for (const hit of drops) envelope += pulse(t - hit, 38)
    return (smooth * 1.55 + mid + white * .16) * envelope
  },
  ROOM: (t, white, smooth, slow, mid) => slow * 1.6 + mid * .6,
  TRAFFIC: (t, white, smooth, slow, mid) => (slow * 2.8 + mid * .95) * (.2 + .85 * hills(t, 9.3)),
  THUNDER: (t, white, smooth, slow, mid) => {
    const envelope = pulse(t - .1, .92) + .65 * pulse(t - .72, 1.4) + .25 * pulse(t - 1.65, 1.7)
    return (slow * 6 + mid * 1.7) * envelope
  },
  CARRIAGE: (t, white, smooth) => smooth * .32 + tone(47, t) * .18 + tone(94, t) * .06,
  RAILS: (t, white, smooth) => {
    const phase = t * 2.15 % 1
    return smooth * .24 + .34 * (exp(-42 * phase) + .75 * exp(-42 * ((phase + .51) % 1))) - .12
  },
  WIND: (t, white, smooth, slow, mid) => (slow * 1.5 + mid * .8) * (.45 + .55 * hills(t, 11.7)),
  TUNNEL: (t, white, smooth) => arch(t - .5, 4) * (smooth * .45 + tone(63, t) * .18),
  PASSING_TRAIN: (t, white, smooth) => arch(t - .45, 4) * (smooth * .42 + tone(82 - (t - .45) * 7, t - .45) * .2),
  FIRE: (t, white, smooth, slow, mid) => {
    const age = t % .43
    const strength = .3 + .7 * hills(Math.floor(t / .43), 7.9)
    return slow * 1.9 + smooth * .14 + (smooth * .72 + mid * .85) * strength * pulse(age, 30)
  },
  CABIN_RAIN: (t, white, smooth, slow, mid) => smooth * .46 + mid * .95,
  CREAKS: t => arch(t - .6, 2.8) * tone(185 - 39 * (t - .6), t - .6) * .55,
  OWL: t => {
    const call = age => arch(age, .62) * tone(460 + 25 * sin(age * 8), age)
    return (call(t - .7) + call(t - 1.55)) * .42
  },
  SURF: (t, white, smooth, slow, mid) => (slow * 2.2 + mid * 1.2 + smooth * .2) * (.35 + .75 * hills(t, 7.2)),
  SHORE_WASH: (t, white, smooth, slow, mid) => (smooth * .65 + white * .12 + mid * .55) * (.25 + .85 * hills(t + 2, 5.9)),
  WAVE_BREAK: (t, white, smooth, slow, mid) => arch(t - .12, 3.8) * (slow * 2.2 + mid * 1.5 + smooth * .88 + white * .15),
  MURMUR: (t, white, smooth, slow, mid) => {
    const babble = .35 + .28 * hills(t, .61) + .23 * hills(t + .23, 1.13) + .17 * hills(t, 2.7)
    return (mid * 1.6 + slow * .9 + (smooth - mid) * .3) * babble
  },
  CERAMIC: (t, white, smooth) => {
    const first = t - .25
    const second = t - .63
    return (tone(1120, first) * .22 + tone(1710, first) * .09 + smooth * .6) * pulse(first, 34) +
      (tone(980, second) * .16 + smooth * .45) * pulse(second, 40)
  },
  STEAM: (t, white, smooth, slow, mid) => arch(t - .15, 3.65) * (white * .2 + smooth * .92 + mid * .52) * (.8 + .2 * hills(t, .37)),
  CREEK: (t, white, smooth, slow, mid) => (.24 * white + .75 * smooth + mid) * (.7 + .28 * hills(t, 3.7)),
  SHALLOWS: (t, white, smooth) => (.25 * white + .8 * smooth) * (.34 + .6 * hills(t, 1.8)),
  ROCK_SPLASH: (t, white, smooth) => (.36 * white + .92 * smooth) * pulse(t - .22, 3),
  NIGHT_INSECTS: (t, white, smooth) => .18 * smooth + tone(3700, t) * .075 * hills(t, .47) * hills(t, 4.1),
  FROG_CALLS: (t, white, smooth) => (tone(830, t) * .16 + .26 * smooth) * (pulse(t - .4, 6.5) + pulse(t - 1.4, 5)),
  LEAF_RUSTLE: (t, white, smooth, slow, mid) => (.12 * white + .65 * smooth + .6 * mid) * (.21 + .9 * hills(t, 6.4)),
  AVENUE: (t, white, smooth, slow, mid) => (slow * 2.8 + mid * .65) * (.44 + .65 * hills(t, 8.1)),
  PASSING_CAR: (t, white, smooth, slow, mid) => (slow * 2.7 + mid * 1.2 + .4 * smooth) * arch(t - .16, 3.9),
}

export const sampleRate = 48000

export function renderSound(layer, options = {}) {
  const { kind, intervalSeconds } = layer
  if (!Object.hasOwn(recipes, kind)) throw new Error(`Unknown sound: ${kind}`)
  const ordinal = Object.keys(recipes).indexOf(kind)
  const duration = options.duration ?? (intervalSeconds ? 5 : 23 + ordinal * 2)
  const length = duration * sampleRate
  const overlap = intervalSeconds || options.duration ? 0 : sampleRate
  const pcm = new Float32Array(length + overlap)
  let seed = options.seed ?? ordinal * 7919 + 41
  const phase = options.seed === undefined ? 0 : (options.seed % 9001) / 173
  let smooth = 0
  let slow = 0
  let mid = 0
  const smoothMemory = .92 ** (22050 / sampleRate)
  const slowMemory = .997 ** (22050 / sampleRate)
  const midMemory = .977 ** (22050 / sampleRate)
  for (let index = 0; index < pcm.length; index++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const white = seed / 2147483648 - 1
    smooth = smooth * smoothMemory + white * (1 - smoothMemory)
    slow = slow * slowMemory + white * (1 - slowMemory)
    mid = mid * midMemory + white * (1 - midMemory)
    const t = index / sampleRate
    const edge = intervalSeconds ? clamp(t / .08) * clamp((duration - t) / .2) : 1
    // Preserve filter frequencies when moving from the old 22.05 kHz generator to 48 kHz.
    pcm[index] = recipes[kind](t + (intervalSeconds ? 0 : phase), white, smooth, slow, mid) * edge * .53
  }
  for (let index = 0; index < overlap; index++) {
    const blend = index / overlap
    pcm[index] = pcm[length + index] * (1 - blend) + pcm[index] * blend
  }
  return pcm.subarray(0, length)
}

export const eventDelay = ([min, max], random = Math.random) => min + (max - min) * random()
export const scheduledDelay = (interval, occurrence, random = Math.random) =>
  occurrence > 0 ? Math.max(2, eventDelay(interval, random) / occurrence) : Infinity

// Keep ordinary ambience linear and round only the exceptional transients that
// get past the compressor's attack, such as a close wood pop.
export function peakCeilingCurve() {
  const knee = .62
  const width = .26
  return Float32Array.from({ length: 2049 }, (_, index) => {
    const sample = index / 1024 - 1
    const magnitude = Math.abs(sample)
    if (magnitude <= knee) return sample
    return Math.sign(sample) * (knee + width * Math.tanh((magnitude - knee) / width))
  })
}

export class SoundscapeAudio {
  constructor(context, random = Math.random) {
    this.context = context
    this.random = random
    this.output = context.createGain()
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.knee.value = 12
    limiter.ratio.value = 4
    limiter.attack.value = .015
    limiter.release.value = .4
    const ceiling = context.createWaveShaper()
    ceiling.curve = peakCeilingCurve()
    limiter.connect(ceiling)
    ceiling.connect(context.destination)
    this.destination = limiter
    this.output.connect(this.destination)
    this.buffers = new Map()
    this.loading = new Map()
    this.timer = null
  }

  async prepare(scene) {
    const files = new Set(scene.layers.map(layer => recordingFor(layer)?.file).filter(Boolean))
    await Promise.all([...files].map(file => {
      if (this.buffers.has(file)) return
      if (!this.loading.has(file)) {
        this.loading.set(file, fetch(`/sounds/${file}`).then(async response => {
          if (!response.ok) throw new Error(`Could not load ${file}.`)
          this.buffers.set(file, await this.context.decodeAudioData(await response.arrayBuffer()))
        }).finally(() => this.loading.delete(file)))
      }
      return this.loading.get(file)
    }))
    // Keep only the working set plus recently used recordings. Decoded stereo PCM is large.
    for (const file of this.buffers.keys()) {
      if (this.buffers.size <= 4) break
      if (!files.has(file)) this.buffers.delete(file)
    }
  }

  play(scene, mix) {
    if (this.active?.id === scene.id) {
      this.updateMix(mix)
      return
    }
    this.pause()
    const now = this.context.currentTime
    const gain = this.context.createGain()
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(1, now + 1.5)
    gain.connect(this.output)
    const sources = new Set()
    const layers = scene.layers.map(definition => {
      const recording = recordingFor(definition)
      const channel = this.context.createGain()
      const meter = this.context.createAnalyser()
      const tone = this.context.createBiquadFilter()
      tone.type = 'highshelf'
      tone.frequency.value = Math.max(250, Math.min(1750, (recording?.lowpass ?? 4600) * .32))
      tone.gain.value = toneDecibels(mix.tones?.[definition.id])
      tone.connect(channel)
      meter.fftSize = 1024
      channel.connect(meter)
      meter.connect(gain)
      let inlet = tone
      const filters = [tone]
      if (recording?.presence) {
        const filter = this.context.createBiquadFilter()
        filter.type = 'peaking'
        filter.frequency.value = recording.presence.frequency
        filter.gain.value = recording.presence.gain
        filter.Q.value = .8
        filter.connect(inlet)
        filters.push(filter)
        inlet = filter
      }
      for (const [type, frequency] of [['lowpass', recording?.lowpass], ['highpass', recording?.highpass ?? 25]]) {
        if (!frequency) continue
        const filter = this.context.createBiquadFilter()
        filter.type = type
        filter.frequency.value = frequency
        filter.Q.value = .65
        filter.connect(inlet)
        filters.push(filter)
        inlet = filter
      }
      const occurrence = occurrenceMultiplier(mix.rates?.[definition.id])
      return {
        definition, channel, inlet, meter, tone, filters, samples: new Float32Array(meter.fftSize),
        recording, buffer: this.buffers.get(recording?.file),
        level: mix.layers[definition.id],
        occurrence,
        next: definition.intervalSeconds ? now + scheduledDelay(definition.intervalSeconds, occurrence, this.random) : null,
        nextClip: now,
        driftFrom: .97, driftTo: between(.78, 1.12, this.random), driftStart: now, driftEnd: now + between(8, 24, this.random),
      }
    })
    this.active = { id: scene.id, gain, layers, sources }
    for (const layer of layers) if (layer.next === null) this.scheduleTexture(layer, now)
    this.updateMix(mix)
    this.scheduler = setInterval(() => this.tick(), 200)
  }

  liveBuffer(definition, duration) {
    const pcm = renderSound(definition, { duration, seed: Math.floor(this.random() * 0x100000000) })
    const buffer = this.context.createBuffer(1, pcm.length, sampleRate)
    buffer.copyToChannel(pcm, 0)
    return buffer
  }

  scheduleTexture(layer, time) {
    const initial = layer.lastOffset === undefined
    const buffer = layer.buffer ?? this.liveBuffer(layer.definition, between(13, 19, this.random))
    const slice = layer.buffer ? textureSlice(buffer.duration, layer.lastOffset, this.random)
      : { offset: 0, duration: buffer.duration, overlap: 3 }
    layer.lastOffset = slice.offset
    const fadeIn = initial ? .6 : Math.min(layer.incomingFade, slice.duration / 4)
    this.startSource(layer, time, buffer, slice.offset, slice.duration, fadeIn, slice.overlap)
    layer.incomingFade = slice.overlap
    layer.nextClip = time + slice.duration - slice.overlap
  }

  startSource(layer, time, buffer, offset, duration, fadeIn, fadeOut) {
    const session = this.active
    const { sources } = session
    const source = this.context.createBufferSource()
    const envelope = this.context.createGain()
    const pan = this.context.createStereoPanner()
    source.buffer = buffer
    const width = layer.recording?.width ?? .47
    pan.pan.value = between(-width, width, this.random)
    envelope.gain.setValueCurveAtTime(equalPowerIn, time, fadeIn)
    envelope.gain.setValueCurveAtTime(equalPowerOut, time + duration - fadeOut, fadeOut)
    source.connect(envelope)
    envelope.connect(pan)
    pan.connect(layer.inlet)
    sources.add(source)
    source.onended = () => {
      sources.delete(source)
      source.disconnect()
      envelope.disconnect()
      pan.disconnect()
      if (layer.source === source) layer.source = null
      if (session.audition?.source === source) {
        session.audition = null
        if (this.active === session) this.refreshLevels()
      }
    }
    source.start(time, offset, duration)
    return source
  }

  fireEvent(layer, time) {
    layer.source?.stop()
    const buffer = layer.buffer ?? this.liveBuffer(layer.definition, 5)
    const duration = Math.min(buffer.duration, layer.recording?.duration ?? 5)
    const offsets = layer.recording?.offsets
    let offset = layer.recording?.offset
    if (offsets?.length) {
      const alternatives = offsets.filter(option => option !== layer.previousEventOffset)
      const pool = alternatives.length ? alternatives : offsets
      offset = pool[Math.floor(this.random() * pool.length)]
      layer.previousEventOffset = offset
    }
    offset = layer.buffer ? Math.min(buffer.duration - duration,
      offset ?? between(0, buffer.duration - duration, this.random)) : 0
    layer.source = this.startSource(layer, time, buffer, offset, duration, .065, Math.min(1.2, duration / 4))
    layer.sourceStart = time
    return layer.source
  }

  audition(layerId) {
    const session = this.active
    const layer = session?.layers.find(item => item.definition.id === layerId)
    if (!layer?.definition.intervalSeconds || layer.level === 0) return
    if (session.audition?.layerId !== layerId) session.audition?.source.stop()
    const now = this.context.currentTime
    session.audition = { layerId, source: this.fireEvent(layer, now + .025) }
    layer.next = now + scheduledDelay(layer.definition.intervalSeconds, layer.occurrence, this.random)
    this.refreshLevels()
  }

  setSolo(layerId) {
    if (!this.active) return
    this.active.solo = layerId
    this.refreshLevels()
  }

  tick() {
    if (!this.active) return
    const now = this.context.currentTime
    for (const layer of this.active.layers) {
      if (layer.next === null && layer.nextClip <= now + 8) {
        this.scheduleTexture(layer, Math.max(now, layer.nextClip))
      }
      if (layer.next !== null && layer.next <= now + .25) {
        if (!layer.source && layer.level > 0 && layer.next >= now - 1) this.fireEvent(layer, Math.max(now, layer.next))
        layer.next = now + scheduledDelay(layer.definition.intervalSeconds, layer.occurrence, this.random)
      }
    }
    this.refreshLevels(.14)
  }

  updateMix(mix) {
    const now = this.context.currentTime
    this.output.gain.setTargetAtTime(mix.master * .65, now, .025)
    if (this.active?.id !== mix.sceneId) return
    for (const layer of this.active.layers) {
      layer.level = mix.layers[layer.definition.id]
      layer.tone.gain.setTargetAtTime(toneDecibels(mix.tones?.[layer.definition.id]), now, .035)
      const occurrence = occurrenceMultiplier(mix.rates?.[layer.definition.id])
      if (layer.definition.intervalSeconds && occurrence !== layer.occurrence) {
        const remaining = Math.max(0, layer.next - now)
        if (occurrence === 0 && layer.source && layer.sourceStart > now && this.active.audition?.source !== layer.source) {
          layer.source.stop()
        }
        layer.next = now + (occurrence === 0 || !Number.isFinite(remaining)
          ? scheduledDelay(layer.definition.intervalSeconds, occurrence, this.random)
          : Math.max(2, remaining * layer.occurrence / occurrence))
        layer.occurrence = occurrence
      }
      if (layer.level === 0 && this.active.audition?.layerId === layer.definition.id) {
        this.active.audition.source.stop()
        this.active.audition = null
      }
    }
    this.refreshLevels()
  }

  refreshLevels(smoothing = .025) {
    const { audition, solo, layers } = this.active
    const now = this.context.currentTime
    for (const layer of layers) {
      const id = layer.definition.id
      const balance = audition ? (audition.layerId === id ? 1 : .16) : solo && solo !== id ? 0 : 1
      if (now >= layer.driftEnd) {
        layer.driftFrom = layer.driftTo
        layer.driftTo = between(.78, 1.12, this.random)
        layer.driftStart = now
        layer.driftEnd = now + between(8, 24, this.random)
      }
      const progress = clamp((now - layer.driftStart) / (layer.driftEnd - layer.driftStart))
      const drift = layer.driftFrom + (layer.driftTo - layer.driftFrom) * progress ** 2 * (3 - 2 * progress)
      layer.channel.gain.setTargetAtTime(layer.level * balance * drift * (layer.recording?.gain ?? 1), now, smoothing)
    }
  }

  activity() {
    const result = {}
    for (const layer of this.active?.layers ?? []) {
      layer.meter.getFloatTimeDomainData(layer.samples)
      let energy = 0
      for (const sample of layer.samples) energy += sample * sample
      result[layer.definition.id] = clamp(Math.sqrt(energy / layer.samples.length) * 8)
    }
    return result
  }

  startTimer(seconds) {
    if (!this.timer) {
      this.timer = this.context.createGain()
      this.output.disconnect()
      this.output.connect(this.timer)
      this.timer.connect(this.destination)
    }
    const now = this.context.currentTime
    const { end, fadeFrom } = timerWindow(now, seconds)
    const gain = this.timer.gain
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(1, now)
    if (seconds > 0) {
      gain.setValueAtTime(1, fadeFrom)
      gain.linearRampToValueAtTime(0, end)
    }
    return end
  }

  resetTimer() {
    if (this.timer) this.startTimer(0)
  }

  pause() {
    clearInterval(this.scheduler)
    if (!this.active) return
    const { gain, sources, layers } = this.active
    this.active = null
    const now = this.context.currentTime
    if (gain.gain.cancelAndHoldAtTime) gain.gain.cancelAndHoldAtTime(now)
    else {
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(gain.gain.value, now)
    }
    gain.gain.linearRampToValueAtTime(0, now + .42)
    for (const source of sources) source.stop(now + .43)
    setTimeout(() => {
      for (const layer of layers) {
        layer.filters.forEach(filter => filter.disconnect())
        layer.channel.disconnect()
        layer.meter.disconnect()
      }
      gain.disconnect()
    }, 500)
  }
}
