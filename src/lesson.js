import { reach, smooth } from './world.js'
const lines = {
  guideFire: "Something's in the trees. Feed the fire.",
  guideWood: 'See those golden sparks? Walk through them to pick up wood.',
  guideHome: 'Good. Follow the flame back to camp.',
  guideSafe: 'Stay inside the light. Listen for footsteps.',
  guideFlash: "It's stealing heat! Flash your lantern!",
  guideEnd: 'You drove it back. Keep the fire burning until dawn.',
  guideWarn: "The fire's getting low. Add a log.",
  guideLeft: 'Slide your thumb on the left to move. Swipe on the right to look around.',
  guideKeys: 'Use the W, A, S, and D keys to move. Move your mouse to look around.',
}
const cues = ['', 'guideFire', 'guideWood', 'guideHome', 'guideSafe', 'guideFlash', 'guideEnd']
export function tutorial(sound) {
  let turn = null,
    spoken = '',
    reminder = false
  let enabled = true,
    done = false
  try {
    enabled = localStorage.fireNarrator !== 'off'
    done = localStorage.fireLearned === 'true'
  } catch {}
  const el = (id) => document.getElementById(id)
  function say(key) {
    spoken = key
    sound.narrate(enabled ? key : null)
  }
  function change(sim, stage, reduce, restore = false) {
    turn = null
    reminder = false
    if (!stage || stage === 6) {
      done = true
      try {
        localStorage.fireLearned = 'true'
      } catch {}
    }
    say(cues[stage])
    if (!restore && !reduce && (stage === 2 || stage === 3)) {
      const p = sim.g.p,
        target = stage === 2 ? sim.world.logs[0] : { x: 0, z: 0 }
      const angle = Math.atan2(target.x - p.x, p.z - target.z) - p.yaw
      turn = {
        yaw: p.yaw,
        pitch: p.pitch,
        delta: Math.atan2(Math.sin(angle), Math.cos(angle)),
        duration: stage === 2 ? 0.66 : 1.32,
      }
    }
  }
  function before(g, input) {
    if (!turn) return
    if (input.turn || Math.abs(input.x) > 0.21) {
      turn = null
      return
    }
    const ratio = g.lessonTime / turn.duration,
      k = smooth(ratio)
    g.p.yaw = turn.yaw + turn.delta * k
    g.p.pitch = turn.pitch + (-0.22 - turn.pitch) * k
    if (ratio >= 1) turn = null
    else {
      input.z = 0
      input.x = 0
    }
  }
  function present(sim, touch) {
    const { g, world } = sim,
      p = g.p,
      stage = g.lesson
    const panel = el('training')
    panel.hidden = !stage
    const hud = el('hud')
    if (hud.dataset.lesson !== String(stage || '')) hud.dataset.lesson = stage || ''
    if (!stage) return
    if (!spoken) say(cues[stage])
    const camp = reach(p) <= 3.35
    if (stage === 2 && g.lessonTime > 5.1 && !reminder) {
      reminder = true
      say(touch ? 'guideLeft' : 'guideKeys')
    }
    const line = lines[spoken] || lines[cues[stage]]
    const move = touch ? 'Push the left stick forward' : 'Hold W to walk'
    const target = stage === 2 ? world.logs[0] : { x: 0, z: 0 }
    const aligned = Math.cos(Math.atan2(target.x - p.x, p.z - target.z) - p.yaw) > 0.95
    const back = aligned
      ? move
      : touch
        ? 'Swipe to turn · Follow the arrow'
        : 'Turn with the mouse · Follow the arrow'
    const tip = [
      '',
      camp ? (touch ? 'Tap Feed fire' : 'Press E to feed the fire') : back,
      back,
      turn ? 'Turning toward camp…' : back,
      !camp ? back : g.dark ? 'Watch the edge of the light' : 'Wait for nightfall',
      reach(p) > 7
        ? back
        : camp && g.wood > 0
          ? touch
            ? 'Tap Flash or Feed fire'
            : 'Space to flash or E to feed the fire'
          : touch
            ? 'Tap Flash now'
            : 'Press Space to flash',
      touch
        ? 'Save two wood for a rain shelter in Camp'
        : 'Save two wood for a rain shelter · C at camp',
    ][stage]
    for (const [id, text] of [
      ['line', line],
      ['instruction', tip],
      ['dismiss', touch ? 'Skip tutorial' : 'Skip tutorial · G'],
    ]) {
      if (el(id).textContent !== text) el(id).textContent = text
    }
  }
  return {
    change,
    before,
    present,
    enabled: () => enabled,
    done: () => done,
    interrupt() {
      turn = null
    },
    silence() {
      spoken = ''
      sound.narrate(null)
    },
    toggle() {
      enabled = !enabled
      try {
        localStorage.fireNarrator = enabled ? 'on' : 'off'
      } catch {}
      if (!enabled) sound.narrate(null)
    },
    warn() {
      if (enabled) sound.narrate('guideWarn')
    },
  }
}
