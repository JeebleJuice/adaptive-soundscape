const W = 800
const H = 510
const mod = (value, divisor) => (value % divisor + divisor) % divisor
const bounded = value => Math.max(0, Math.min(1, value))

export function motionFrame({ mix, solo, activity = {}, fade = 1, travel = {} }) {
  const master = bounded(mix.master * fade)
  return {
    layer: id => solo && solo !== id ? 0 : master * (mix.layers[id] ?? 0),
    signal: id => master * bounded(activity[id] ?? 0),
    distance: id => travel[id] ?? 0,
  }
}

function sky(ctx, top, bottom) {
  const gradient = ctx.createLinearGradient(0, 0, 0, H)
  gradient.addColorStop(0, top)
  gradient.addColorStop(1, bottom)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, W, H)
}

function glow(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, '#0000')
  ctx.fillStyle = gradient
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function rain(ctx, time, { layer, signal }) {
  const intensity = layer('window_rain')
  const droplets = layer('window_drops')
  const traffic = layer('distant_traffic')
  sky(ctx, '#345456', '#12242a')
  glow(ctx, 567, 203, 210, `rgba(223,166,107,${.23 + layer('room_tone') * .45})`)
  for (let index = 0; index < 15; index++) {
    const x = index * 69 % W
    const height = 85 + index * 41 % 180
    ctx.fillStyle = index % 2 ? '#193033' : '#1d393b'
    ctx.fillRect(x, H - height, 65, height)
    for (let y = H - height + 20; y < H - 30; y += 34) {
      ctx.fillStyle = index % 3 ? '#b8b78c50' : '#f2be7770'
      ctx.fillRect(x + 12, y, 12, 8)
    }
  }
  ctx.strokeStyle = `rgba(196,229,231,${.48 * intensity})`
  ctx.lineWidth = 1.2
  ctx.beginPath()
  for (let index = 0; index < 170 * intensity; index++) {
    const x = index * 147 % W
    const y = mod(index * 47 + time * (40 + index % 5 * 17), H + 45) - 40
    ctx.moveTo(x, y)
    ctx.lineTo(x - 7, y + 22 + index % 13)
  }
  ctx.stroke()
  ctx.fillStyle = `rgba(203,227,233,${droplets * .27 + signal('window_drops') * .32})`
  ctx.beginPath()
  for (let index = 0; index < 52 * droplets; index++) {
    const x = index * 149 % W
    const y = mod(index * 61 + time * (5 + index % 7), H)
    ctx.moveTo(x + 2.5, y)
    ctx.ellipse(x, y, 2.5, 3.5, .2, 0, Math.PI * 2)
  }
  ctx.fill()
  if (traffic > 0) {
    const x = mod(time * 44, W + 140) - 70
    glow(ctx, x, 323, 73, `rgba(252,199,132,${traffic * .65})`)
  }
  ctx.fillStyle = `rgba(177,208,248,${signal('thunder') * .24})`
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#0d191cf1'
  ctx.fillRect(W * .46, 0, 13, H)
  ctx.fillRect(0, 0, W, 10)
  ctx.fillRect(0, 336, W, 10)
}

function train(ctx, time, { layer, signal, distance }) {
  const rails = distance('rails')
  const air = distance('night_wind')
  sky(ctx, '#182647', '#111923')
  glow(ctx, 555, 140, 180, `rgba(90,128,175,${.20 + layer('carriage') * .35})`)
  ctx.fillStyle = '#c7d7df'
  ctx.beginPath()
  ctx.arc(612, 109, 15, 0, Math.PI * 2)
  ctx.fill()
  for (let band = 0; band < 3; band++) {
    ctx.fillStyle = ['#24374a', '#172936', '#12212a'][band]
    ctx.beginPath()
    ctx.moveTo(0, H)
    for (let x = 0; x <= W; x += 10) {
      ctx.lineTo(x, 230 + band * 48 + 23 * Math.sin((x + rails * (34 + band * 31)) / (100 - band * 18)))
    }
    ctx.lineTo(W, H)
    ctx.fill()
  }
  for (let index = 0; index < 12; index++) {
    const x = mod(index * 137 - 85 * rails - 20 * air, W + 100) - 50
    const y = 260 + index * 53 % 91
    glow(ctx, x, y, 17, '#f2ae686c')
    ctx.fillStyle = '#e6bb83'
    ctx.fillRect(x, y, 4 + index % 4, 2)
  }
  glow(ctx, W * .31, H * .56, 170, `rgba(237,178,109,${signal('passing_train') * .45})`)
  ctx.fillStyle = `rgba(4,9,16,${signal('tunnels') * .6})`
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = '#0a131d'
  ctx.lineWidth = 16
  ctx.beginPath()
  ctx.roundRect(9, 12, W - 18, 398, 55)
  ctx.stroke()
}

function cabin(ctx, time, { layer, signal }) {
  const fire = layer('fire')
  const wind = layer('forest_wind')
  const rain = layer('roof_rain')
  sky(ctx, '#233b30', '#111e18')
  glow(ctx, 400, 295, 300, `rgba(227,133,73,${fire * .38})`)
  for (let index = 0; index < 21; index++) {
    const x = index * 137 % W
    const y = 45 + index * 67 % 190
    ctx.fillStyle = index % 2 ? '#1a2a22' : '#15251f'
    for (let branch = 0; branch < 3; branch++) {
      const top = y + branch * 39
      ctx.beginPath()
      ctx.moveTo(x, top)
      const sway = Math.sin(time * .57 + index) * wind * 14
      ctx.lineTo(x + 48 + branch * 9 + sway, top + 130)
      ctx.lineTo(x - 48 - branch * 9 + sway, top + 130)
      ctx.fill()
    }
  }
  ctx.strokeStyle = `rgba(154,183,181,${rain * .26})`
  ctx.beginPath()
  for (let index = 0; index < rain * 82; index++) {
    const x = index * 137 % W
    const y = mod(index * 61 + time * 120, H)
    ctx.moveTo(x, y)
    ctx.lineTo(x + 5, y + 15)
  }
  ctx.stroke()
  glow(ctx, 408, 348, 175, `rgba(249,163,88,${fire * .48 + signal('fire') * .3})`)
  for (let index = 0; index < 58 * fire; index++) {
    const age = mod(index * 23 + time * (23 + index % 5 * 5), 200)
    const x = 406 + Math.sin(index * 23 + time * .6) * (16 + age * (.24 + wind * .3))
    ctx.fillStyle = `rgba(255,182,100,${(1 - age / 200) * (.31 + fire * .62)})`
    ctx.beginPath()
    ctx.arc(x, 365 - age, 1.2 + index % 3 * .65, 0, Math.PI * 2)
    ctx.fill()
  }
  glow(ctx, 147, 177, 80, `rgba(186,207,213,${signal('distant_owl') * .16})`)
  ctx.fillStyle = `rgba(36,23,17,${.5 + signal('timber_creaks') * .35})`
  ctx.fillRect(0, 0, 13, H)
  ctx.fillRect(W - 13, 0, 13, H)
}

function ocean(ctx, time, { layer, signal, distance }) {
  const surf = layer('rolling_surf')
  const wash = layer('shore_wash')
  const movement = 1.1 * distance('rolling_surf') + .5 * distance('sea_breeze')
  sky(ctx, '#202e4f', '#102b37')
  glow(ctx, 584, 132, 135, '#aecde46c')
  ctx.fillStyle = '#e1e9ed'
  ctx.beginPath()
  ctx.arc(584, 132, 25, 0, Math.PI * 2)
  ctx.fill()
  for (let wave = 0; wave < 9; wave++) {
    ctx.fillStyle = wave % 2 ? '#173744' : '#1c3d4a'
    ctx.strokeStyle = `rgba(166,210,223,${.14 + wave * .03 * wash + signal('breaking_wave') * .35})`
    ctx.beginPath()
    for (let x = 0; x <= W; x += 8) {
      const angle = x / 81 + wave - movement
      ctx.lineTo(x, 239 + wave * 29 + Math.sin(angle) * (4 + wave + surf * 16))
    }
    ctx.stroke()
    ctx.lineTo(W, H)
    ctx.lineTo(0, H)
    ctx.fill()
  }
  ctx.fillStyle = `rgba(167,198,239,${signal('ocean_thunder') * .22})`
  ctx.fillRect(0, 0, W, H)
}

function cafe(ctx, time, { layer, signal }) {
  const rain = layer('cafe_rain')
  sky(ctx, '#654536', '#241d1c')
  ctx.fillStyle = '#293339'
  ctx.fillRect(46, 52, 275, 265)
  ctx.strokeStyle = '#20191a'
  ctx.lineWidth = 8
  ctx.strokeRect(46, 52, 275, 265)
  ctx.fillStyle = '#20191a'
  ctx.fillRect(178, 52, 8, 265)
  for (let index = 0; index < 90 * rain; index++) {
    const x = 52 + index * 43 % 261
    const y = 59 + mod(index * 47 + time * 73, 240)
    ctx.strokeStyle = '#a7c6ce72'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x - 4, y + 14)
    ctx.stroke()
  }
  glow(ctx, 54 + mod(time * 35, 241), 220, 48, `rgba(239,154,89,${layer('street') * .42})`)
  for (const x of [404, 598, 737]) {
    glow(ctx, x, 149, 140, `rgba(255,182,111,${.28 + layer('conversation') * .25 + signal('conversation') * .06})`)
    ctx.fillStyle = '#2c201c'
    ctx.fillRect(x - 2, 0, 4, 106)
    ctx.fillStyle = '#edb785'
    ctx.beginPath()
    ctx.ellipse(x, 116, 36, 11, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#987158'
  ctx.fillRect(335, 334, 445, 18)
  ctx.fillStyle = '#e2c8a8'
  ctx.beginPath()
  ctx.roundRect(501, 299, 48, 33, 8)
  ctx.fill()
  glow(ctx, 541, 325, 78, `rgba(238,193,142,${signal('cups') * .28})`)
  for (let index = 0; index < 4 + 22 * signal('espresso'); index++) {
    const age = mod(index * 11 + time * 26, 115)
    glow(ctx, 524 + Math.sin(age / 18 + time) * 13, 298 - age, 9 + age / 11,
      `rgba(239,212,172,${(1 - age / 115) * (.06 + signal('espresso') * .35)})`)
  }
}

function creekside(ctx, time, { layer, signal, distance }) {
  sky(ctx, '#48634e', '#142928')
  glow(ctx, 600, 86, 280, '#f4e3a343')
  for (let bank = 0; bank < 9; bank++) {
    const height = 87 + bank * 34
    const sway = Math.sin(time * .65 + bank) * layer('leaves') * 24
    ctx.fillStyle = bank % 2 ? '#2b4d3e' : '#244638'
    ctx.beginPath()
    ctx.moveTo(0, height - 19)
    ctx.bezierCurveTo(215, height - 50 + sway, 217, height + 42, 0, height + 42)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(W, height)
    ctx.bezierCurveTo(540, height - 50, 582, height + 39 + sway, W, height + 44)
    ctx.fill()
  }
  const speed = 65 * distance('creek') + 35 * distance('shallows')
  ctx.lineWidth = 1.4
  for (let index = 0; index < 43; index++) {
    const y = 110 + mod(index * 47 + speed, 412)
    const span = 15 + y / 9
    const x = 440 - y / 6 + (index * 67 % 340 - 170) * y / 500
    ctx.strokeStyle = `rgba(182,222,210,${.03 + layer('shallows') * .48 + signal('rock_splash') * .3})`
    ctx.beginPath()
    ctx.ellipse(x, y, span, 2 + y / 100, -.17, 0, Math.PI)
    ctx.stroke()
  }
  glow(ctx, 128, 132, 65, `rgba(191,211,183,${signal('creek_owl') * .32})`)
}

function summerNight(ctx, time, { layer, signal }) {
  sky(ctx, '#293451', '#101e21')
  glow(ctx, 543, 127, 210, '#6782a643')
  for (let index = 0; index < 40; index++) {
    ctx.fillStyle = '#dfe9c481'
    ctx.fillRect(index * 137 % W, 21 + index * 41 % 185, 1 + index % 2, 1 + index % 2)
  }
  ctx.fillStyle = '#172d28'
  ctx.fillRect(0, 327, W, H - 327)
  for (let index = 0; index < 88; index++) {
    const x = index * 151 % W
    const height = 50 + index * 67 % 205
    const bend = Math.sin(time * .8 + index * .7) * (layer('night_air') * 8 + layer('field_rustle') * 22)
    ctx.strokeStyle = index % 2 ? '#304638' : '#22372d'
    ctx.beginPath()
    ctx.moveTo(x, H)
    ctx.quadraticCurveTo(x + bend * .5, H - height / 2, x + bend, H - height)
    ctx.stroke()
  }
  const life = layer('insects')
  for (let index = 0; index < 30 * life; index++) {
    const x = index * 137 % W + Math.sin(time * .32 + index) * 41
    const y = 220 + index * 43 % 245 + Math.sin(time * .55 + index) * 13
    const light = (.5 + .5 * Math.sin(time * (.7 + index * .029) + index)) ** 4
    glow(ctx, x, y, 13, `rgba(222,224,142,${light * .73})`)
  }
  glow(ctx, 634, 396, 123, `rgba(144,188,140,${signal('frogs') * .42})`)
  glow(ctx, 172, 142, 64, `rgba(164,191,224,${signal('porch_owl') * .26})`)
}

function cityAtDusk(ctx, time, { layer, signal, distance }) {
  sky(ctx, '#655263', '#2a3046')
  glow(ctx, 453, 221, 280, '#f8aa8a6b')
  for (let index = 0; index < 15; index++) {
    const x = index * 56
    const y = 111 + index * 67 % 185
    ctx.fillStyle = index % 2 ? '#293044' : '#32364a'
    ctx.fillRect(x, y, 52, H - y)
    ctx.fillStyle = `rgba(244,190,126,${.11 + layer('sidewalk') * .46})`
    for (let floor = y + 15; floor < 360; floor += 22) {
      ctx.fillRect(x + 11, floor, 7, 9)
      if (floor % 3) ctx.fillRect(x + 30, floor, 7, 9)
    }
  }
  ctx.fillStyle = '#182431'
  ctx.fillRect(0, 368, W, H - 368)
  for (let index = 0; index < 7; index++) {
    const x = mod(index * 157 - distance('avenue') * (92 + index * 4), W + 140) - 70
    glow(ctx, x, 395 + index % 3 * 18, 60, `rgba(242,179,117,${.15 + layer('avenue') * .45 + signal('passing_car') * .38})`)
  }
  const rain = layer('city_rain')
  ctx.strokeStyle = `rgba(184,206,228,${rain * .42 + signal('curb_drops') * .26})`
  ctx.beginPath()
  for (let index = 0; index < rain * 110; index++) {
    const x = index * 173 % W
    const y = mod(index * 47 + time * (92 + index % 7), H)
    ctx.moveTo(x, y)
    ctx.lineTo(x - 6, y + 22)
  }
  ctx.stroke()
}

export function createVisual(canvas) {
  const ctx = canvas.getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const scenes = {
    RAINY_ROOM: rain, NIGHT_TRAIN: train, FOREST_CABIN: cabin, OCEAN_AT_NIGHT: ocean, CAFE: cafe,
    CREEKSIDE: creekside, SUMMER_NIGHT: summerNight, CITY_AT_DUSK: cityAtDusk,
  }
  let frame = null
  let last = 0
  let time = 0
  let current
  let eased = {}
  let travel = {}
  const canAnimate = () => current?.playing && !reduced.matches && !document.hidden

  function paint(dt = 0) {
    if (!ctx || !current) return
    const state = current.state()
    const settings = motionFrame(state)
    if (!current.playing) eased = {}
    if (dt) {
      for (const id of Object.keys(state.mix.layers)) {
        const previous = eased[id] ?? 0
        eased[id] = previous + ((state.activity[id] ?? 0) - previous) * (1 - Math.exp(-dt / .22))
        travel[id] = (travel[id] ?? 0) + dt * settings.layer(id)
      }
    }
    scenes[current.id](ctx, time, motionFrame({ ...state, activity: eased, travel }))
  }

  function animate(now) {
    frame = null
    if (!canAnimate()) return
    if (now - last >= 30) {
      const dt = Math.min(.075, (now - last) / 1000)
      time += dt
      last = now
      paint(dt)
    }
    frame = requestAnimationFrame(animate)
  }

  function syncMotion() {
    if (canAnimate() && frame === null) {
      last = performance.now()
      frame = requestAnimationFrame(animate)
    } else if (!canAnimate() && frame !== null) {
      cancelAnimationFrame(frame)
      frame = null
    }
  }

  reduced.addEventListener('change', () => { paint(); syncMotion() })
  return (id, state, playing) => {
    if (!scenes[id]) return
    if (current?.id !== id) {
      time = 0
      eased = {}
      travel = {}
    }
    current = { id, state, playing }
    paint()
    syncMotion()
  }
}
