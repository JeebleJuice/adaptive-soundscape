import { SoundscapeAudio } from './audio.mjs'
import { normalizeMix, occurrenceMultiplier, presets, readState } from './state.mjs'
import { browserScenes, mixPresets } from './scenes.mjs'
import { createVisual } from './visuals.mjs'

const byId = id => document.getElementById(id)
const play = byId('play')
const save = byId('save')
const dialog = byId('save-dialog')
const cancel = byId('cancel')
const visual = createVisual(byId('visual'))

function message(value) {
  byId('status').textContent = value
  byId('status').hidden = !value
}

function button(label, onClick, className = '') {
  const node = document.createElement('button')
  node.type = 'button'
  node.textContent = label
  node.className = className
  node.addEventListener('click', onClick)
  return node
}

async function startApp() {
  const response = await fetch('/scenes.json')
  if (!response.ok) throw new Error('Could not load scenes.')
  const scenes = browserScenes(await response.json())
  const findScene = id => scenes.find(scene => scene.id === id)
  const state = readState({ getItem: key => window.localStorage.getItem(key) }, scenes)
  let audio
  let playing = false
  let loading = false
  let generation = 0
  let timerEnd = null
  let activePreset = null
  let soloLayer = null
  const presetButtons = new Map()
  const sceneButtons = new Map()
  const soloButtons = new Map()
  const mixPresetButtons = new Map()

  function persist() {
    try {
      window.localStorage.setItem('adaptive-soundscape-v1', JSON.stringify(state))
    } catch {
      message('Browser storage is unavailable. Mixes will last until this tab closes.')
    }
  }

  function updateVisual() {
    const scene = findScene(state.mix.sceneId)
    visual(scene.id, () => {
      const fade = timerEnd === null ? 1 : Math.max(0, Math.min(1,
        (timerEnd - audio.context.currentTime) / Math.min(30, activePreset.seconds)))
      return {
        mix: state.mix, solo: soloLayer, activity: playing ? audio.activity() : {}, fade,
      }
    }, playing)
  }

  function renderTransport() {
    play.textContent = loading ? 'Cancel' : playing ? 'Pause' : 'Play'
    byId('play-label').textContent = loading ? 'Loading sound' : playing ? 'Playing' : 'Paused'
    const seconds = timerEnd === null ? null : Math.max(0, Math.ceil(timerEnd - audio.context.currentTime))
    byId('countdown').textContent = seconds === null ? 'No timer set'
      : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} remaining`
    cancel.hidden = timerEnd === null
    for (const [preset, control] of presetButtons) control.setAttribute('aria-pressed', String(preset === activePreset))
  }

  function stopPlayback() {
    ++generation
    playing = false
    loading = false
    audio?.pause()
    setSolo(null)
    updateVisual()
    renderTransport()
  }

  function finishTimer() {
    timerEnd = null
    activePreset = null
    stopPlayback()
  }

  function cancelTimer() {
    timerEnd = null
    activePreset = null
    audio?.startTimer(0)
    renderTransport()
  }

  async function beginPlayback() {
    const request = ++generation
    const scene = findScene(state.mix.sceneId)
    try {
      audio ??= new SoundscapeAudio(new AudioContext())
      loading = audio.active?.id !== scene.id
      renderTransport()
      message('')
      await audio.context.resume()
      await audio.prepare(scene)
      if (request !== generation) return false
      if (timerEnd === null) audio.resetTimer()
      audio.play(scene, state.mix)
      audio.setSolo(soloLayer)
      playing = true
      loading = false
      updateVisual()
      renderTransport()
      return true
    } catch (error) {
      if (request === generation) {
        stopPlayback()
        message(`Audio could not start. ${error.message}`)
      }
      return false
    }
  }

  function setSolo(layerId) {
    soloLayer = layerId
    audio?.setSolo(layerId)
    for (const [id, control] of soloButtons) control.setAttribute('aria-pressed', String(id === layerId))
    const name = findScene(state.mix.sceneId).layers.find(layer => layer.id === layerId)?.name
    byId('solo-status').textContent = name ? `Hearing only: ${name}. The rest of the mix is muted.` : ''
    byId('solo-mode').hidden = !name
    updateVisual()
  }

  async function audition(layerId) {
    const sceneId = state.mix.sceneId
    if (!state.mix.layers[layerId]) return
    if (await beginPlayback() && state.mix.sceneId === sceneId) audio.audition(layerId)
  }

  function setting(labelText, kind, value, onChange, layer) {
    const wrapper = document.createElement('div')
    wrapper.className = 'setting'
    const label = document.createElement('label')
    label.textContent = labelText
    const slider = document.createElement('input')
    slider.id = `${kind}-${layer?.id ?? 'master'}`
    slider.type = 'range'
    slider.min = '0'
    slider.max = '100'
    slider.value = String(Math.round(value * 100))
    label.htmlFor = slider.id
    if (layer) slider.setAttribute('aria-label', `${layer.name} ${labelText.toLowerCase()}`)
    const level = document.createElement('output')
    level.setAttribute('for', slider.id)
    level.setAttribute('aria-hidden', 'true')
    const format = {
      volume: value => `${value}%`,
      tone: value => value === 50 ? 'Neutral' : `${Math.abs(value - 50) * 2}% ${value < 50 ? 'warmer' : 'brighter'}`,
      rate: value => value === 0 ? 'Off' : value === 50 ? 'Normal' : `${occurrenceMultiplier(value / 100).toFixed(1)}× normal`,
    }[kind]
    function showValue() {
      level.value = format(Number(slider.value))
      slider.setAttribute('aria-valuetext', level.value)
    }
    showValue()
    slider.addEventListener('input', () => {
      showValue()
      onChange(Number(slider.value) / 100)
      if (playing) audio.updateMix(state.mix)
      persist()
      updateVisual()
      updateMixPresets()
    })
    wrapper.append(label, level, slider)
    return { wrapper, slider }
  }

  function mixerControl(layer) {
    const { name, id: key } = layer
    const row = document.createElement('div')
    row.className = 'channel'
    const title = document.createElement('h3')
    title.textContent = name
    const controls = document.createElement('div')
    controls.className = 'channel-controls'
    const settings = document.createElement('div')
    settings.className = 'channel-settings'
    const volume = setting('Volume', 'volume', state.mix.layers[key], value => {
      state.mix.layers[key] = value
      if (layer.intervalSeconds) action.disabled = value === 0
    }, layer)
    const tone = setting('Tone', 'tone', state.mix.tones[key], value => { state.mix.tones[key] = value }, layer)
    tone.slider.setAttribute('aria-describedby', 'tone-help')
    settings.append(volume.wrapper, tone.wrapper)
    let action
    if (layer.intervalSeconds) {
      action = button('Hear now', () => void audition(key), 'layer-action')
      action.setAttribute('aria-label', `Hear ${name} now`)
      volume.slider.setAttribute('aria-describedby', 'event-help')
      action.disabled = state.mix.layers[key] === 0
      for (const slider of [volume.slider, tone.slider]) {
        slider.addEventListener('change', () => { if (playing && !soloLayer) void audition(key) })
      }
      const rate = setting('Occurrence', 'rate', state.mix.rates[key], value => { state.mix.rates[key] = value }, layer)
      rate.wrapper.classList.add('occurrence')
      rate.slider.setAttribute('aria-describedby', 'rate-help')
      settings.append(rate.wrapper)
    } else {
      action = button('Hear only', async () => {
        if (soloLayer === key) setSolo(null)
        else if (await beginPlayback() && Object.hasOwn(state.mix.layers, key)) setSolo(key)
      }, 'layer-action')
      action.setAttribute('aria-label', `Hear only ${name}`)
      action.setAttribute('aria-pressed', String(soloLayer === key))
      soloButtons.set(key, action)
    }
    controls.append(title, action)
    row.append(controls, settings)
    return row
  }

  function updateMixPresets() {
    for (const [preset, control] of mixPresetButtons) {
      const selected = ['layers', 'tones', 'rates'].every(key =>
        Object.entries(preset[key]).every(([id, value]) => state.mix[key][id] === value))
      control.setAttribute('aria-pressed', String(selected))
    }
  }

  function renderMixPresets(scene) {
    mixPresetButtons.clear()
    byId('mix-presets').replaceChildren(...mixPresets(scene).map(preset => {
      const control = button(preset.name, () => {
        setSolo(null)
        const { layers, tones, rates } = preset
        state.mix = normalizeMix({ ...state.mix, layers, tones, rates }, scenes)
        if (playing) audio.updateMix(state.mix)
        persist()
        renderChannels(scene)
        updateMixPresets()
        updateVisual()
      })
      mixPresetButtons.set(preset, control)
      return control
    }))
    updateMixPresets()
  }

  function renderChannels(scene) {
    soloButtons.clear()
    const master = setting('Master volume', 'volume', state.mix.master, value => { state.mix.master = value })
    master.wrapper.classList.add('master-setting')
    byId('channels').replaceChildren(master.wrapper, ...scene.layers.map(mixerControl))
  }

  function renderScene() {
    const scene = findScene(state.mix.sceneId)
    byId('scene-title').textContent = scene.title
    byId('scene-subtitle').textContent = scene.subtitle
    for (const [id, control] of sceneButtons) control.setAttribute('aria-pressed', String(id === scene.id))
    renderMixPresets(scene)
    renderChannels(scene)
    updateVisual()
  }

  function selectMix(mix) {
    setSolo(null)
    state.mix = normalizeMix(mix, scenes)
    renderScene()
    persist()
    void beginPlayback()
  }

  function renderFavourites() {
    byId('empty').hidden = state.favourites.length > 0
    byId('favourites').replaceChildren(...state.favourites.map(favourite => {
      const row = document.createElement('li')
      const load = button(favourite.name, () => selectMix(favourite.mix), 'favourite')
      const remove = button('Delete', () => {
        state.favourites = state.favourites.filter(item => item.id !== favourite.id)
        persist()
        renderFavourites()
        const nextControl = byId('favourites').querySelector('button') ?? save
        nextControl.focus()
      }, 'secondary')
      remove.setAttribute('aria-label', `Delete ${favourite.name}`)
      row.append(load, remove)
      return row
    }))
  }

  for (const scene of scenes) {
    const control = button(scene.title, () => selectMix(
      scene.id === state.mix.sceneId ? state.mix : { sceneId: scene.id, master: state.mix.master },
    ))
    sceneButtons.set(scene.id, control)
    byId('scenes').append(control)
  }

  for (const preset of presets) {
    const control = button(preset.label, async () => {
      if (!await beginPlayback()) return
      activePreset = preset
      timerEnd = audio.startTimer(preset.seconds)
      renderTransport()
    })
    const duration = document.createElement('small')
    duration.textContent = preset.seconds < 60 ? `${preset.seconds} sec` : `${preset.seconds / 60} min`
    control.append(duration)
    presetButtons.set(preset, control)
    byId('presets').append(control)
  }

  play.addEventListener('click', () => playing || loading ? stopPlayback() : void beginPlayback())
  byId('restore-mix').addEventListener('click', () => {
    const control = soloButtons.get(soloLayer)
    setSolo(null)
    control?.focus()
  })
  const view = byId('view')
  view.addEventListener('click', () => {
    const immersive = document.body.classList.toggle('immersive')
    byId('mixer').hidden = byId('extra-controls').hidden = immersive
    view.setAttribute('aria-expanded', String(!immersive))
    view.textContent = immersive ? 'Show mixer and timers' : 'Hide mixer and timers'
  })
  cancel.addEventListener('click', cancelTimer)
  save.addEventListener('click', () => {
    byId('mix-name').value = `${findScene(state.mix.sceneId).title} mix`
    dialog.showModal()
    byId('mix-name').select()
  })
  byId('dismiss').addEventListener('click', () => dialog.close())
  byId('mix-name').addEventListener('input', event => event.target.setCustomValidity(''))
  dialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault()
    const input = byId('mix-name')
    const name = input.value.trim()
    if (!name) {
      input.setCustomValidity('Enter a mix name.')
      input.reportValidity()
      return
    }
    const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), word => word.toString(16).padStart(8, '0')).join('')
    state.favourites.unshift({ id, name, mix: normalizeMix(state.mix, scenes) })
    state.favourites.length = Math.min(state.favourites.length, 20)
    persist()
    renderFavourites()
    dialog.close()
  })

  setInterval(() => {
    if (timerEnd === null) return
    if (audio.context.currentTime >= timerEnd) finishTimer()
    else renderTransport()
  }, 250)
  document.addEventListener('visibilitychange', updateVisual)
  renderScene()
  renderTransport()
  renderFavourites()
  play.disabled = save.disabled = false
}

startApp().catch(error => message(`The preview could not load. ${error.message}`))
