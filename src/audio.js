import { cos, sin, clamp, reach } from './world.js'
import { weather, rainfall, exposure } from './game.js'
export function audio() {
  let ctx,
    master,
    ready = false,
    step = 0,
    active = true,
    bank = {},
    beds = {},
    tone
  try {
    active = localStorage.fireSound !== 'off'
  } catch {}
  let voice, pending
  function narrate(name) {
    if (voice) {
      voice.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.015)
      voice.src.stop(ctx.currentTime + 0.08)
      voice = null
    }
    pending = active ? name : null
    if (!pending || !ready) return
    pending = null
    voice = play(name, 1.21)
    if (voice)
      voice.src.onended = () => {
        if (voice?.src.buffer === bank[name]) voice = null
      }
  }
  const start = async () => {
    if (!active || !window.AudioContext) return
    if (ctx) {
      if (ctx.state !== 'running') await ctx.resume().catch(() => {})
      return
    }
    ctx = new AudioContext()
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -9
    limit.ratio.value = 7
    master = ctx.createGain()
    master.gain.value = 0.73
    master.connect(limit).connect(ctx.destination)
    await Promise.all(
      Object.keys(MEDIA)
        .filter((n) => MEDIA[n].startsWith('data:audio'))
        .map(async (k) => {
          try {
            const bytes = Uint8Array.from(atob(MEDIA[k].split(',')[1]), (x) => x.charCodeAt(0))
            bank[k] = await ctx.decodeAudioData(bytes.buffer)
          } catch {}
        }),
    )
    for (const name of ['fire', 'wind', 'rain', 'dawn']) {
      if (!bank[name]) continue
      let src = ctx.createBufferSource(),
        gain = ctx.createGain()
      src.buffer = bank[name]
      src.loop = true
      gain.gain.value = 0
      src.connect(gain).connect(master)
      src.start()
      beds[name] = gain.gain
    }
    tone = ctx.createGain()
    tone.gain.value = 0
    tone.connect(master)
    for (let [f, vol] of [
      [46.24, 0.085],
      [46.76, 0.064],
      [69.37, 0.049],
      [93, 0.029],
      [138.12, 0.015],
    ]) {
      let osc = ctx.createOscillator(),
        amp = ctx.createGain()
      osc.frequency.value = f
      amp.gain.value = vol
      osc.connect(amp).connect(tone)
      osc.start()
    }
    ready = true
    if (pending) narrate(pending)
  }
  function play(name, vol, pan = 0, rate = 1, offset = 0, length = 0, delay = 0) {
    if (!ready || !active || !bank[name]) return
    const src = ctx.createBufferSource(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner(),
      t = ctx.currentTime + delay
    src.buffer = bank[name]
    src.playbackRate.value = rate
    stereo.pan.value = clamp(pan, -1, 1)
    gain.gain.value = vol
    src.connect(gain).connect(stereo).connect(master)
    if (length) {
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(vol, t + 0.023)
      gain.gain.setTargetAtTime(0.001, t + length - 0.093, 0.026)
    }
    src.start(t, offset)
    if (length) src.stop(t + length)
    return { src, gain }
  }
  function beat(strength) {
    const o = ctx.createOscillator(),
      a = ctx.createGain(),
      t = ctx.currentTime
    o.frequency.setValueAtTime(98, t)
    o.frequency.exponentialRampToValueAtTime(34, t + 0.167)
    a.gain.setValueAtTime(0.131 * strength, t)
    a.gain.exponentialRampToValueAtTime(0.0001, t + 0.389)
    o.connect(a).connect(master)
    o.start()
    o.stop(t + 0.399)
  }
  let next = 0,
    bark = 0,
    tick = 0
  function event(k, a) {
    if (!ready || !active) return
    const v = Math.random() * 0.12 + 0.94
    if (k === 'step') {
      let id = step++ % 4
      play('steps', a ? 0.47 : 0.358, id % 2 ? 0.166 : -0.166, v * (a ? 1.07 : 0.98), id * 0.65, 0.439)
    }
    if (k === 'tread') {
      const { drive, pan, heavy, index } = a
      const rate = (heavy ? 0.79 : 1.06) * v
      play('tread', drive * (heavy ? 0.95 : 0.74), pan * 0.93, rate)
      play('steps', drive * 0.29, pan, v * 0.67, 0.65 * (index % 4), 0.359, 0.037)
      if (index % 6 === 1) play('groan', drive * 0.51, pan * 0.83, v * 0.92)
    }
    if (k === 'recoil') play('groan', 0.46, 0, v * 1.18)
    if (k === 'thunder') play(k, 0.823, 0.33, v, 0, 0, 0.285)
    if (k === 'fuel' || k === 'wood' || k === 'flare') play(k, 0.64, 0, v)
    if (k === 'attack') play(k, 0.79, 0, v)
    if (k === 'warning' || k === 'call' || k === 'lost')
      play('call', 0.466, -0.43, k === 'lost' ? 0.655 : v)
    if (k === 'hiss') play(k, 0.541, 0.2, 1.3, 0, 1.4)
    if (k === 'won') play('dawn', 0.8)
  }
  function update(g, menu, paused, dt) {
    if (!ready || !active) return
    tick -= dt
    if (tick > 0) return
    tick = 0.076
    const t = ctx.currentTime
    const d = reach(g.p),
      storm = weather[g.day]
    let threat = 0,
      pan = 0
    for (let e of g.enemies) {
      const x = e.x - g.p.x,
        z = e.z - g.p.z,
        l = Math.hypot(x, z),
        k = clamp(1 - l / 14)
      if (k > threat) {
        threat = k
        pan = (x * cos(g.p.yaw) + z * sin(g.p.yaw)) / Math.max(0.2, l)
      }
    }
    const mix = {
      fire: menu
        ? 0.425
        : (0.83 / (1 + (d / 4.28) ** 2)) * (0.4 + (0.6 * g.fire) / 100) * (1 - 0.58 * exposure(g)),
      wind: 0.265 + (storm === 'Snow' ? 0.213 : 0),
      rain: rainfall(g) * (0.46 - (g.built[3] ? 0.16 * clamp(3.1 - d) : 0)),
      dawn: g.dark || menu ? 0 : 0.191,
    }
    for (let [k, v] of Object.entries(beds))
      v.setTargetAtTime(paused ? 0.02 : mix[k] * (voice ? 0.42 : 1), t, 0.27)
    tone.gain.setTargetAtTime(
      paused ? 0.04 : menu ? 0.572 : g.dark ? 0.57 + threat * 0.59 : 0.124,
      t,
      0.32,
    )
    if (!menu && !paused && g.dark) {
      if (threat > 0.35 && t > next) {
        beat(threat)
        next = t + 1.37 - 0.922 * threat
      }
      if (t > bark && threat > 0.27) {
        play('hiss', 0.274 * threat, pan, 0.72 + 0.22 * Math.random())
        bark = t + 4 + Math.random() * 6
      }
    }
  }
  return {
    narrate,
    event,
    update,
    start,
    enabled: () => active,
    toggle() {
      active = !active
      if (!active) narrate(null)
      try {
        localStorage.fireSound = active ? 'on' : 'off'
      } catch {}
      if (active) start()
      if (ctx) master.gain.setTargetAtTime(active ? 0.73 : 0, ctx.currentTime, 0.035)
    },
  }
}
