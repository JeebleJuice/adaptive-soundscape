export const presets = [
  { label: 'Focus', seconds: 25 * 60 },
  { label: 'Relax', seconds: 45 * 60 },
  { label: 'Sleep', seconds: 60 * 60 },
  { label: 'Test fade', seconds: 10 },
]

export const clamp = (value, fallback = 0) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback

export function normalizeMix(candidate, scenes) {
  const scene = scenes.find(item => item.id === candidate?.sceneId) ?? scenes[0]
  return {
    sceneId: scene.id,
    master: clamp(candidate?.master, .8),
    layers: Object.fromEntries(scene.layers.map(layer => [layer.id, clamp(candidate?.layers?.[layer.id], layer.volume)])),
    tones: Object.fromEntries(scene.layers.map(layer => [layer.id, clamp(candidate?.tones?.[layer.id], .5)])),
    rates: Object.fromEntries(scene.layers.filter(layer => layer.intervalSeconds)
      .map(layer => [layer.id, clamp(candidate?.rates?.[layer.id], .5)])),
  }
}

export function occurrenceMultiplier(value = .5) {
  const level = clamp(value, .5)
  if (level === 0) return 0
  return level < .5 ? 5 ** (2 * level - 1) : 3 ** (2 * level - 1)
}

export function toneDecibels(value = .5) {
  return (clamp(value, .5) - .5) * 20
}

export function readState(storage, scenes) {
  let stored
  try {
    stored = JSON.parse(storage.getItem('adaptive-soundscape-v1'))
  } catch {
    // A blocked or corrupted storage entry falls back to defaults.
  }
  const favourites = Array.isArray(stored?.favourites) ? stored.favourites : []
  const ids = new Set()
  return {
    mix: normalizeMix(stored?.mix, scenes),
    favourites: favourites.filter(item => {
      if (typeof item?.id !== 'string' || !item.id || ids.has(item.id) || typeof item.name !== 'string' ||
          !item.name.trim() || !scenes.some(scene => scene.id === item.mix?.sceneId)) return false
      ids.add(item.id)
      return true
    }).slice(0, 20).map(item => ({
      id: item.id,
      name: item.name.trim().slice(0, 60),
      mix: normalizeMix(item.mix, scenes),
    })),
  }
}

export function timerWindow(now, seconds) {
  return { end: now + seconds, fadeFrom: now + Math.max(0, seconds - 30) }
}
