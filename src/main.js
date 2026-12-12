import { tutorial } from './lesson.js'
import {
  createGame,
  duration,
  weather,
  capacity,
  fireRadius,
  rules,
  rainIn,
  exposure,
  wardThreshold,
} from './game.js'
import { makeWorld, clamp, reach } from './world.js'
import { createView } from './view.js'
import { audio } from './audio.js'

const $ = (id) => document.getElementById(id)
const nav = document.querySelector('nav'),
  modal = $('modal'),
  canvas = document.querySelector('canvas')
const phone = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1 || innerWidth < 660
let touch = phone
$('fill').parentElement.style.setProperty('--ward', wardThreshold + '%')
const sound = audio()
const guide = tutorial(sound)
const fileKey = 'until.the.fire.dies.v1'
let save = null,
  reduce = !!matchMedia('(prefers-reduced-motion: reduce)').matches
try {
  const loaded = JSON.parse(localStorage.getItem(fileKey))
  if (loaded?.state?.p && loaded.state.day >= 0 && loaded.state.day < 7 && !loaded.state.ended)
    save = loaded
  if (localStorage.fireReduced) reduce = localStorage.fireReduced === 'true'
} catch {}
let sim,
  mode = 'loading',
  panel = '',
  prior = '',
  draw,
  now = 0,
  tick = 0,
  elapsed = 0,
  toastEnd = 0,
  autostamp = 0,
  lastLock = 0,
  dirty = true
const idle = createGame(makeWorld(82173))
let held = new Set(),
  lookId = null,
  stickId = null,
  prevX = 0,
  prevY = 0,
  direction = { x: 0, y: 0 }
const show = (id, v) => ($(id).hidden = !v)
const set = (id, s) => {
  if ($(id).textContent !== s) $(id).textContent = s
}
function toast(str, duration = 2.45) {
  set('toast', str)
  toastEnd = now + duration
}
function checkpoint() {
  if (!sim || sim.g.ended || sim === idle) return
  save = { seed: sim.world.seed, state: JSON.parse(JSON.stringify(sim.g)) }
  try {
    localStorage.setItem(fileKey, JSON.stringify(save))
  } catch {}
  autostamp = sim.g.age
}
function emit(kind, payload) {
  if (kind === 'lesson') {
    guide.change(sim, payload, reduce)
    lastState = ''
    if (!payload) toastEnd = 0
    return
  }
  if (kind === 'warning' && !sim.g.lesson) guide.warn()
  if (kind === 'note') {
    toast(payload)
    return
  }
  if (kind === 'transition') {
    checkpoint()
    dirty = true
    return
  }
  sound.event(kind, payload)
}
function syncAudio() {
  const s = sound.enabled()
  $('sound').setAttribute('aria-label', s ? 'Mute sound' : 'Enable sound')
  $('sound')
    .querySelector('use')
    .setAttribute('href', s ? '#audio' : '#quiet')
}
function lock() {
  if (touch || !canvas.requestPointerLock || document.pointerLockElement === canvas) return
  try {
    canvas.requestPointerLock()?.catch(() => {})
  } catch {}
}
function clearInput() {
  held.clear()
  stickId = lookId = null
  direction.x = direction.y = 0
  $('stick').firstElementChild.style.transform = ''
}
function unlock() {
  if (document.pointerLockElement) document.exitPointerLock()
  clearInput()
}
function setMode(m) {
  mode = m
  show('menu', m === 'title')
  show('hud', m === 'playing')
  nav.hidden = m !== 'title' && m !== 'playing'
  show('pauseGame', m === 'playing')
  show('full', m === 'title' && !!document.fullscreenEnabled)
  if (m !== 'playing') {
    unlock()
    guide.silence()
  }
  if (m === 'title') {
    $('begin').querySelector('span').textContent = save ? 'Continue' : 'Enter the woods'
    $('tag').textContent = save
      ? 'Return to ' + (save.state.dark ? 'night ' : 'day ') + (save.state.day + 1) + ' of seven.'
      : 'Survive seven nights in the woods.'
    show('new', !!save)
    sim = idle
  }
  dirty = true
}
function play(resume = false) {
  if (panel) modal.close()
  panel = ''
  sound.start()
  const data = resume ? save : null
  const seed = data ? data.seed : crypto.getRandomValues(new Uint32Array(1))[0]
  sim = createGame(makeWorld(seed), emit, data?.state)
  sim.g.hurt = 0
  if (!data && !guide.done()) sim.beginGuide()
  else if (sim.g.lesson) guide.change(sim, sim.g.lesson, reduce, true)
  autostamp = sim.g.age
  clearInput()
  setMode('playing')
  if (!sim.g.lesson)
    toast(resume ? 'The forest remembers.' : 'Find wood · follow the amber sparks', 3.4)
  checkpoint()
  lock()
}
function resume() {
  panel = ''
  modal.close()
  setMode('playing')
  sound.start()
  lock()
}
function home() {
  panel = ''
  modal.close()
  setMode('title')
}
const btn = (key, title, style = '') =>
  '<button data-action="' + key + '" class="' + style + '">' + title + '</button>'
function open(which) {
  if (mode === 'playing') checkpoint()
  const { g } = sim
  let title, content
  const controls = touch
    ? 'Drag the left stick to walk. Push to its edge to run. Swipe on the right to look around.'
    : 'Move with W, A, S and D. Use the mouse or drag to look around. Arrow keys also turn and walk. Hold Shift to run.'
  const trigger = touch ? 'Tap' : 'Press'
  switch (which) {
    case 'guide':
      prior = panel === 'pause' ? 'pause' : 'title'
      title = 'Field guide'
      content =
        '<div class="guide"><p><b>Survive until the seventh dawn.</b> If the fire dies or you lose all three hearts, the run ends.</p><p>' +
        controls +
        '</p><p><b>Gather.</b> Walk through glowing bundles to collect wood. Lanterns mark old camps with supplies that restore health. Ordinary bundles return every other dawn.</p><p><b>Return.</b> Follow the flame arrow home. ' +
        trigger +
        ' ' +
        (touch ? 'Feed fire' : 'E') +
        ' to add one log. ' +
        trigger +
        ' ' +
        (touch ? 'Camp' : 'C') +
        ' to build upgrades or wait for dusk.</p><p><b>Beat the rain.</b> Before the second night, spend two wood at camp on a rain shelter. Rain shrinks the circle and puts the fire out. A roof lasts the entire run.</p><p><b>Keep the flames high.</b> Creatures fear the light. At ' +
        wardThreshold +
        '% or higher, a dry fire stops them from draining heat. If embers stream toward a creature, add a log to drive it back or ' +
        trigger.toLowerCase() +
        ' ' +
        (touch ? 'Flash' : 'Space') +
        ' to flash your lantern. You can also flash away from camp to escape. The lantern recharges in 18 seconds.</p><p>Progress saves on this device. Includes sudden sounds and lightning.</p></div>' +
        btn('close', 'Back', 'primary')
      break
    case 'pause':
      title = 'Paused'
      content =
        '<p>' +
        (g.dark ? 'Night ' : 'Day ') +
        (g.day + 1) +
        ' of 7 · ' +
        weather[g.day] +
        '</p>' +
        btn('resume', 'Resume', 'primary') +
        btn('guide', 'Field guide') +
        (g.lesson ? btn('dismiss', 'Skip tutorial') : '') +
        btn('options', 'Settings') +
        btn('leave', 'Save and exit')
      break
    case 'options':
      title = 'Settings'
      content =
        '<p>Reduced motion removes camera bob, impact shake and lightning flashes.</p>' +
        btn('motion', 'Reduced motion · ' + (reduce ? 'On' : 'Off'), 'option') +
        btn('audio', 'Sound · ' + (sound.enabled() ? 'On' : 'Off'), 'option') +
        btn('narrator', 'Guide voice · ' + (guide.enabled() ? 'On' : 'Off'), 'option') +
        btn('pause', 'Back', 'primary')
      break
    case 'camp':
      title = 'Camp'
      content = '<p>' + g.wood + ' wood · Fire at ' + Math.max(1, Math.floor(g.fire)) + '%</p>'
      if (!g.built[3] && Number.isFinite(rainIn(g)))
        content +=
          '<p class="forecast">' +
          (rainIn(g) > 0
            ? 'Rain in ' + Math.ceil(rainIn(g)) + 's. Build a shelter before dusk.'
            : 'Rain is putting the fire out. Build a shelter now.') +
          '</p>'
      content += '<div class="upgrades">'
      for (let i of [3, 0, 1, 2]) {
        const r = rules[i]
        const status = g.built[i] ? 'Built' : r.cost + ' wood'
        content +=
          '<button data-action="upgrade' +
          i +
          '" class="option" ' +
          (g.built[i] || g.wood < r.cost ? 'disabled' : '') +
          '><span>' +
          r.name +
          '<small>' +
          r.detail +
          '</small></span><span>' +
          status +
          '</span></button>'
      }
      content += '</div><div class="campButtons">'
      if (!g.dark) content += btn('skip', 'Wait for dusk', 'primary')
      content += btn('resume', 'Return to camp', g.dark ? 'primary' : '') + '</div>'
      break
    case 'replace':
      title = 'New forest?'
      content =
        '<p>Starting a new run replaces your saved camp.</p>' +
        btn('start', 'Start again', 'primary') +
        btn('title', 'Keep my save')
      break
    case 'end':
      const won = g.ended === 'won'
      title = won ? 'Daybreak' : g.ended === 'caught' ? 'Taken by the dark' : 'The fire died'
      content =
        '<p>' +
        (won
          ? 'Sunlight finds you alive. Seven nights survived.'
          : g.ended === 'caught'
            ? 'Flash the lantern before they strike.'
            : exposure(g) > 0
              ? 'Rain soaked the fire. Build a rain shelter at camp with two wood before the storm.'
              : 'Gather wood before dusk. One log restores 29% fire.') +
        '</p><p>' +
        (won ? '7' : g.day) +
        ' nights survived · ' +
        g.total +
        ' wood gathered</p>' +
        btn('start', won ? 'Enter another forest' : 'Try again', 'primary') +
        btn('title', 'Title screen')
      break
  }
  panel = which
  setMode('dialog')
  modal.innerHTML =
    (which === 'end'
      ? ''
      : '<button class="close" data-action="close" aria-label="Close"><svg><use href="#close"/></svg></button>') +
    '<h2 id="heading">' +
    title +
    '</h2>' +
    content
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function closePanel() {
  if (panel === 'guide') return prior === 'pause' ? open('pause') : home()
  if (panel === 'options') return open('pause')
  if (panel === 'replace' || panel === 'end') return home()
  resume()
}
modal.addEventListener('cancel', (e) => {
  e.preventDefault()
  closePanel()
})
modal.onclick = (e) => {
  const key = e.target.closest('button')?.dataset.action
  if (!key) return
  if (key.startsWith('upgrade')) {
    sim.build(+key.slice(-1))
    checkpoint()
    open('camp')
    return
  }
  switch (key) {
    case 'leave':
      checkpoint()
      home()
      break
    case 'title':
      home()
      break
    case 'close':
      closePanel()
      break
    case 'start':
      play()
      break
    case 'resume':
      resume()
      break
    case 'dismiss':
      sim.skipGuide()
      checkpoint()
      resume()
      break
    case 'narrator':
      guide.toggle()
      open('options')
      break
    case 'motion':
      reduce = !reduce
      try {
        localStorage.fireReduced = reduce
      } catch {}
      open('options')
      break
    case 'audio':
      sound.toggle()
      syncAudio()
      open('options')
      break
    case 'skip':
      sim.dusk()
      resume()
      break
    default:
      open(key)
  }
}
function action(key) {
  if (mode !== 'playing') return
  if (key === 'camp') {
    if (reach(sim.g.p) <= 3.35) open('camp')
    else toast('Return to the fire to build')
  } else if (key === 'light') sim.flare()
  else if (key === 'feed') sim.feed()
  else if (key === 'pause') open('pause')
}
$('dismiss').onclick = () => {
  sim.skipGuide()
  checkpoint()
}
$('begin').onclick = () => play(!!save)
$('how').onclick = () => open('guide')
$('new').onclick = () => open('replace')
$('sound').onclick = () => {
  sound.toggle()
  syncAudio()
}
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {}
}
$('pauseGame').onclick = () => action('pause')
for (const id of ['light', 'feed', 'manage'])
  $(id).onclick = () => action(id === 'manage' ? 'camp' : id)
function drag(x, y) {
  if (x || y) guide.interrupt()
  const p = sim.g.p,
    scale = touch ? 2.75 / Math.max(390, Math.min(740, innerHeight)) : 0.00248
  p.yaw += x * scale
  p.pitch = clamp(p.pitch - y * scale, -1.29, 1.21)
}
canvas.onpointerdown = (e) => {
  if (mode !== 'playing') return
  sound.start()
  if (e.pointerType === 'touch') {
    touch = true
    document.body.classList.add('touch')
  }
  if (!touch && e.button === 0) lock()
  if (lookId === null) {
    lookId = e.pointerId
    prevX = e.clientX
    prevY = e.clientY
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {}
  }
}
document.addEventListener('pointermove', (e) => {
  if (mode !== 'playing') return
  if (document.pointerLockElement === canvas) {
    drag(e.movementX, e.movementY)
    return
  }
  if (lookId === e.pointerId) {
    drag(e.clientX - prevX, e.clientY - prevY)
    prevX = e.clientX
    prevY = e.clientY
  }
})
const stick = $('stick')
function moveStick(e) {
  if (e.pointerId !== stickId) return
  let r = stick.getBoundingClientRect(),
    x = (e.clientX - r.x) / r.width - 0.5,
    y = (e.clientY - r.y) / r.height - 0.5
  let l = Math.hypot(x, y),
    q = Math.max(l, 0.423)
  direction.x = Math.abs(x) < 0.032 ? 0 : x / q
  direction.y = y / q
  stick.firstElementChild.style.transform =
    'translate(' + direction.x * 56 + '%,' + direction.y * 56 + '%)'
}
stick.onpointerdown = (e) => {
  e.preventDefault()
  stickId = e.pointerId
  stick.setPointerCapture(stickId)
  moveStick(e)
}
stick.onpointermove = moveStick
function release(e) {
  if (lookId === e.pointerId) lookId = null
  if (e.pointerId === stickId) {
    direction.x = direction.y = 0
    stickId = null
    stick.firstElementChild.style.transform = ''
  }
}
for (let k of ['pointerup', 'pointercancel', 'lostpointercapture'])
  document.addEventListener(k, release)
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) lastLock = performance.now()
  else if (mode === 'playing' && lastLock) {
    lastLock = 0
    open('pause')
  }
})
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.altKey || e.ctrlKey) return
  if (mode === 'dialog') return
  const k = e.code
  if (mode !== 'playing') return
  if (['Tab', 'Enter'].includes(k)) return
  e.preventDefault()
  held.add(k)
  if (e.repeat) return
  if (k === 'Escape' || k === 'KeyP') action('pause')
  if (k === 'Space' || k === 'KeyF') action('light')
  if (k === 'KeyE') action('feed')
  if (k === 'KeyC') action('camp')
  if (k === 'KeyG' && sim.g.lesson) {
    sim.skipGuide()
    checkpoint()
  }
  if (k === 'KeyM') {
    sound.toggle()
    syncAudio()
  }
})
window.addEventListener('keyup', (e) => held.delete(e.code))
function onBlur() {
  if (mode === 'playing') open('pause')
  clearInput()
}
window.addEventListener('blur', onBlur)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) onBlur()
})
window.addEventListener('pagehide', checkpoint)
window.addEventListener('resize', () => (dirty = true))
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  onBlur()
})
canvas.addEventListener('webglcontextrestored', () => (dirty = true))
const key = (k) => +held.has(k)
function input() {
  const x = key('KeyD') - key('KeyA') + direction.x,
    z = key('KeyW') + key('ArrowUp') - key('KeyS') - key('ArrowDown') - direction.y
  return {
    x,
    z,
    turn: key('ArrowRight') - key('ArrowLeft'),
    run: key('ShiftLeft') || key('ShiftRight') || Math.hypot(direction.x, direction.y) > 0.94,
  }
}
let lastState = ''
function hud() {
  const { g } = sim,
    d = reach(g.p),
    camp = d <= 3.35,
    cd = Math.ceil(g.cool)
  const forecast = rainIn(g)
  const exposed = !g.built[3] && Number.isFinite(forecast)
  const raining = exposed && forecast <= 0
  set('night', (g.dark ? 'Night ' : 'Day ') + (g.day + 1) + ' of 7')
  set(
    'clock',
    g.lesson && g.lesson < 4
      ? 'Before nightfall'
      : exposed && !raining
        ? 'Rain in ' + Math.ceil(forecast) + 's'
        : (g.dark ? 'Dawn' : 'Dusk') + ' in ' + Math.max(0, Math.ceil(duration(g) - g.elapsed)) + 's',
  )
  set('count', g.wood + ' / ' + capacity(g))
  set('amount', Math.max(1, Math.floor(g.fire)) + '%')
  $('fill').style.width = g.fire + '%'
  $('flamestat').style.color = g.fire < 25 || raining ? '#ff9774' : ''
  show('stamina', g.breath < 0.99)
  $('stamina').firstChild.style.width = 100 * g.breath + '%'
  const wood = g.lesson === 2
  show('home', wood || !camp)
  if (wood || !camp) {
    const goal = wood ? sim.world.logs[0] : { x: 0, z: 0 }
    const x = goal.x - g.p.x,
      z = g.p.z - goal.z
    set('range', Math.ceil(Math.hypot(x, z)) + ' m')
    $('bearing').style.transform = 'rotate(' + (Math.atan2(x, z) - g.p.yaw) + 'rad)'
  }
  guide.present(sim, touch)
  let warning = ''
  if (g.siphon > 0) {
    const fuel = camp && g.wood > 0
    const add = touch ? 'Tap Feed fire' : 'Press E'
    if (d > fireRadius(g) + 4) warning = 'Return to stop the drain'
    else if (cd) warning = fuel ? add + ' to stop the drain' : 'Fire draining · Flash in ' + cd + 's'
    else if (fuel)
      warning = touch
        ? 'Feed fire or Flash to stop the drain'
        : 'Stop the drain · E to feed or Space to flash'
    else warning = touch ? 'Tap Flash to stop the drain' : 'Press Space to stop the drain'
  } else if (exposed && (raining || now >= toastEnd)) {
    const cost = rules[3].cost
    const instruction =
      g.wood < cost
        ? 'Gather ' + (cost - g.wood) + (g.wood ? ' more' : '') + ' wood for shelter'
        : !camp
          ? 'Return to camp to build a shelter'
          : touch
            ? 'Tap Camp to build a shelter'
            : 'Press C to build a shelter'
    warning = (raining ? 'Rain is putting the fire out. ' : '') + instruction
  }
  show('drain', !!warning && !g.lesson)
  set('drain', warning)
  $('toast').style.opacity = now < toastEnd && !warning && !g.lesson ? '1' : '0'
  const state = [g.health, camp, cd, touch, g.age < 12, g.age < 9].join('/')
  if (lastState === state) return
  lastState = state
  $('health').innerHTML = [0, 1, 2]
    .map((i) => '<svg class="' + (i < g.health ? '' : 'empty') + '"><use href="#heart"/></svg>')
    .join('')
  $('health').setAttribute('aria-label', g.health + ' hearts')
  show('manage', camp)
  show('feed', camp)
  $('light').querySelector('span').textContent = cd ? cd + 's' : 'Flash'
  $('light').disabled = !!cd
  if (!touch) {
    $('context').innerHTML = camp
      ? '<span><kbd>E</kbd>Feed fire</span><span><kbd>C</kbd>Camp</span>'
      : ''
    $('tips').innerHTML =
      (g.age < 12 ? '<span><kbd>W A S D</kbd>Move</span><span><kbd>Mouse</kbd>Look</span>' : '') +
      '<span><kbd>Shift</kbd>Run</span><span><kbd>Space</kbd>' +
      (cd ? 'Flash in ' + cd + 's' : 'Lantern flash') +
      '</span><span><kbd>P</kbd>Pause</span>'
  } else {
    set('tips', g.age < 9 ? 'Drag to look · push stick to run' : '')
  }
}
function animate(stamp) {
  const dt = Math.min(0.088, (stamp - tick) / 1000 || 0.016)
  tick = stamp
  if (!document.hidden) {
    if (mode === 'playing') {
      now += dt
      const keys = input()
      guide.before(sim.g, keys)
      sim.step(dt, keys)
      if (sim.g.ended) {
        save = null
        try {
          localStorage.removeItem(fileKey)
        } catch {}
        open('end')
      } else {
        if (sim.g.age - autostamp > 4.2) checkpoint()
        hud()
      }
    }
    sound.update(sim.g, sim === idle, mode === 'dialog', dt)
    if (mode !== 'dialog' || dirty) {
      if (mode !== 'dialog') elapsed += dt
      draw(sim, elapsed, dt, sim === idle, reduce)
      dirty = false
    }
  }
  requestAnimationFrame(animate)
}
async function launch() {
  draw = await createView(canvas, phone)
  document.body.classList.toggle('touch', touch)
  syncAudio()
  setMode('title')
  draw(sim, 0, 0.016, true, reduce)
  show('loading', false)
  requestAnimationFrame(animate)
}
launch().catch((e) => {
  console.error(e)
  $('loading').querySelector('p').textContent =
    'Unable to start. Open this file in a browser with WebGL 2 enabled.'
})
