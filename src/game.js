import {
  random,
  TAU,
  clamp,
  smooth,
  point,
  distance,
  resolve,
  reach,
  sin,
  cos,
  max,
  min,
} from './world.js'
export const weather = ['Clear', 'Rain', 'Storm', 'Snow', 'Storm', 'Snow', 'Storm']
const days = [55, 42, 40, 38, 36, 34, 32],
  nights = [44, 48, 51, 55, 59, 63, 68]
export const rules = [
  { name: 'Stone ring', cost: 3, detail: 'Use 22% less fuel.' },
  { name: 'Wood rack', cost: 3, detail: 'Carry seven logs instead of four.' },
  { name: 'Watch lights', cost: 4, detail: 'Extend the safe circle by three meters.' },
  { name: 'Rain shelter', cost: 2, detail: 'Keep the fire dry for the entire run.' },
]
export const wardThreshold = 70
export const roofPosts = [-1, 1].flatMap((side) =>
  [-1, 1].map((end) => ({ x: side * 1.43, z: end * 1.25, r: 0.082 })),
)
function rainStart(g) {
  const sky = weather[g.day]
  if (sky !== 'Rain' && sky !== 'Storm') return Infinity
  if (g.dark || weather[g.day - 1] === 'Rain') return -2
  return sky === 'Rain' ? 24 : 14
}
export const rainIn = (g) => max(0, rainStart(g) - g.elapsed)
export function rainfall(g) {
  const elapsed = g.elapsed - rainStart(g)
  if (elapsed <= 0) return 0
  return (weather[g.day] === 'Storm' ? 1 : 0.75) * smooth(elapsed / 2)
}
export const exposure = (g) => (g.built[3] ? 0 : rainfall(g))
export const fireStrength = (g) => Math.sqrt(g.fire / 100) * (1 - 0.47 * exposure(g))
export const fireRadius = (g) => 2.12 + 4.18 * fireStrength(g) + (g.built[2] ? 3 : 0)
export const protectedFire = (g) => g.fire >= wardThreshold && !exposure(g)
export const capacity = (g) => (g.built[1] ? 7 : 4)
export const duration = (g) => (g.dark ? nights : days)[g.day]
export const nextCost = (g) =>
  (g.dark ? 1.06 + 0.144 * g.day : 0.277) * (g.built[0] ? 0.78 : 1) + 6.4 * exposure(g) ** 2
export function createGame(world, emit = () => {}, save = null) {
  const p = save?.p || { x: 0, z: 3.25, yaw: 0, pitch: -0.158 },
    rng = random(world.seed + 891)
  const g = {
    lesson: 0,
    lessonTime: 0,
    day: 0,
    dark: false,
    elapsed: 0,
    age: 0,
    fire: 71,
    wood: 1,
    built: rules.map(() => false),
    health: 3,
    breath: 1,
    flare: 0,
    cool: 0,
    hurt: 0,
    tremor: 0,
    walk: 0,
    sprinting: false,
    walkRate: 0,
    ended: '',
    enemies: [],
    spent: [],
    siphon: 0,
    thief: -1,
    nextPull: 11,
    warn: 0,
    skyflash: 0,
    feed: 0,
    total: 0,
    ...save,
    p,
  }
  if (g.built.length === 3) g.built.push(g.day > 0)
  const spent = new Set(g.spent)
  let lastStep = -1,
    lastAlert = -13,
    weatherClock = 6 + rng() * 6
  function advance(stage) {
    g.lesson = stage
    g.lessonTime = 0
    emit('lesson', stage)
  }
  function beginGuide() {
    Object.assign(p, { x: 1.57, z: 2.67, yaw: -0.498, pitch: -0.19 })
    Object.assign(g, { elapsed: 38, fire: 46, wood: 1 })
    advance(1)
  }
  function skipGuide() {
    if (!g.lesson) return
    if (g.lesson === 1) g.fire = 71
    if (g.lesson < 4 && !g.dark) g.elapsed = 0
    advance(0)
  }
  function message(str) {
    emit('note', str)
  }
  const alert = (s) => {
    if (g.age - lastAlert > 5.6) {
      message(s)
      lastAlert = g.age
    }
  }
  function frighten(e, seconds, fromFire) {
    e.wind = 0
    e.recoil = 1
    e.fromFire = fromFire
    e.fear = max(e.fear, seconds)
  }
  function breakPull(text) {
    g.siphon = 0
    g.thief = -1
    message(text)
    if (g.lesson === 5) advance(6)
  }
  function feed() {
    if (reach(p) > 3.35) return message('Move closer to the fire')
    if (g.wood < 1) return message('Gather wood beyond the circle')
    if (g.fire > 96 && g.siphon === 0) return message('The fire is full')
    g.fire = min(100, g.fire + 29)
    g.wood--
    g.feed = 1
    emit('fuel')
    const pull = g.thief
    let fled = false
    for (const [i, e] of g.enemies.entries()) {
      if (i !== pull && reach(e) > fireRadius(g) + 6) continue
      frighten(e, 2.2, true)
      fled = true
    }
    if (g.siphon > 0) breakPull('The flames break its grip')
    else if (fled) message('The fire drives them back')
    if (fled) emit('recoil')
    if (g.lesson === 1) {
      if (g.total > 0) prepareForNight()
      else advance(2)
    }
  }
  function prepareForNight() {
    advance(4)
    g.elapsed = duration(g) - 4.35
  }
  function build(i) {
    if (!rules[i] || g.built[i] || reach(p) > 3.4 || g.wood < rules[i].cost) return false
    g.wood -= rules[i].cost
    g.built[i] = true
    if (i === 3) {
      if (g.siphon > 0 && protectedFire(g)) {
        const thief = g.enemies[g.thief]
        if (thief) frighten(thief, 1.6, true)
        breakPull('The flames break its grip')
      }
      message('The fire is sheltered')
    }
    emit('wood')
    return true
  }
  function flare() {
    if (g.cool > 0) return message('Lantern cooling · ' + Math.ceil(g.cool) + ' s')
    g.flare = 1
    g.cool = 18
    if (g.siphon > 0 && reach(p) < fireRadius(g) + 4) {
      if (g.enemies[g.thief]) frighten(g.enemies[g.thief], 4.6, false)
      breakPull('The grip breaks')
    }
    for (const e of g.enemies) if (distance(e, p) < 16) frighten(e, 4.6, false)
    emit('flare')
  }
  function spawn(i) {
    const a = p.yaw + (i ? (TAU * i) / 3 : 0) + (rng() - 0.5) * 0.77
    const o = point(a, 14 + rng() * 6)
    g.enemies.push({
      x: p.x + o.x,
      z: p.z + o.z,
      type: i % 2,
      phase: rng() * TAU,
      pace: 0,
      wind: 0,
      fear: 0,
    })
  }
  function transition() {
    if (g.dark) {
      if (g.day >= 6) {
        g.ended = 'won'
        emit('won')
        return
      }
      if (g.lesson) advance(0)
      g.day++
      g.dark = false
      g.enemies = []
      g.health = 3
      g.cool = 0
      g.warn = 0
      if (g.day % 2 === 0) {
        g.spent = g.spent.filter((i) => world.logs[i]?.cache)
        spent.clear()
        for (const i of g.spent) spent.add(i)
      }
      message(
        g.day === 1 && !g.built[3]
          ? 'Rain is coming. Build a shelter at camp.'
          : 'Dawn · strength restored',
      )
    } else {
      if (g.lesson && g.lesson < 4) advance(4)
      g.dark = true
      g.enemies = []
      for (let i = 0; i < (g.day < 2 ? 1 : g.day < 5 ? 2 : 3); i++) spawn(i)
      emit('call')
      message(
        g.day === 0
          ? 'Keep the fire at ' + wardThreshold + '% to prevent a drain.'
          : 'Night ' + (g.day + 1) + ' · ' + weather[g.day],
      )
    }
    g.elapsed = 0
    g.nextPull = g.lesson === 4 ? 5 : 11
    if (g.lesson === 4) {
      const e = g.enemies[0]
      e.approach = p.yaw + 0.18
      const v = point(e.approach, 12.7)
      e.x = v.x
      e.z = v.z
      g.cool = 0
    }
    g.siphon = 0
    g.thief = -1
    weatherClock = 3 + rng() * 5
    emit('transition')
  }
  function dusk() {
    if (g.dark || reach(p) > 3.4 || g.ended) return
    transition()
  }
  function update(dt, input) {
    if (g.ended) return
    g.tremor *= Math.exp(-dt * 16)
    const learning = g.lesson > 0 && g.lesson <= 3
    if (!learning) g.elapsed += dt
    if (g.lesson) {
      const previous = g.lessonTime
      g.lessonTime += dt
      if (g.lesson === 1 && previous < 0.82 && g.lessonTime >= 0.82)
        emit('tread', { drive: 0.59, pan: 0.56, heavy: true, index: 0 })
      if (g.lesson === 6 && g.lessonTime > 5) advance(0)
    }
    g.age += dt
    for (const k of ['hurt', 'cool', 'feed', 'skyflash']) g[k] = max(0, g[k] - dt)
    g.flare = max(0, g.flare - dt * 0.78)
    g.fire = max(
      0,
      g.fire -
        dt *
          ((learning ? 0 : nextCost(g)) + (g.siphon > 0 && g.siphon < 4.4 ? 2.91 + 0.15 * g.day : 0)),
    )
    if (g.fire < 25 && !g.warn) {
      g.warn = 1
      message("The fire's getting low. Add a log.")
      emit('warning')
    }
    if (g.fire > 32) g.warn = 0
    if (g.fire <= 0) {
      g.ended = 'cold'
      emit('lost')
      return
    }
    if (g.elapsed >= duration(g)) {
      transition()
      if (g.ended) return
    }
    const wx = weather[g.day]
    if (wx === 'Storm' && rainfall(g) > 0.8 && (weatherClock -= dt) < 0) {
      g.skyflash = 0.52
      weatherClock = 6 + rng() * 12
      emit('thunder')
    }
    p.yaw += input.turn * dt * 2.15
    const m = min(1, Math.hypot(input.x, input.z))
    g.sprinting = input.run && m > 0.15 && g.breath > 0.013 && !g.exhausted
    g.breath = clamp(g.breath + dt * (g.sprinting ? -0.157 : 0.114))
    if (g.breath < 0.014) g.exhausted = true
    if (g.breath > 0.27) g.exhausted = false
    const speed = (g.sprinting ? 6.81 : 3.72) * (wx === 'Snow' ? 0.92 : 1)
    const d = (dt * speed) / max(1, Math.hypot(input.x, input.z))
    p.x += (sin(p.yaw) * input.z + cos(p.yaw) * input.x) * d
    p.z += (-cos(p.yaw) * input.z + sin(p.yaw) * input.x) * d
    resolve(p, world, g.built[3] ? roofPosts : [])
    g.walkRate += (m - g.walkRate) * (1 - Math.exp(-dt * 11))
    g.walk += dt * m * speed * 0.634
    if (m > 0.1 && Math.floor(g.walk) !== lastStep) {
      lastStep = Math.floor(g.walk)
      emit('step', g.sprinting)
    }
    const dist = reach(p)
    if (dist > 91) alert('The ridge is impassable. Turn back.')
    if (dist > 3.6)
      for (let j = 0; j < world.logs.length; j++) {
        const o = world.logs[j]
        if (spent.has(j) || distance(p, o) > 1.72) continue
        if (g.wood >= capacity(g)) {
          alert('Pack full · return to the fire')
          break
        }
        let count = min(o.n, capacity(g) - g.wood)
        g.wood += count
        g.total += count
        spent.add(j)
        g.spent.push(j)
        if (o.cache) {
          g.cool = 0
          g.health = min(3, g.health + 1)
        }
        emit('wood')
        if (g.lesson === 2) advance(3)
        message(
          (o.cache ? 'Cache · ' : '') +
            '+' +
            count +
            ' wood' +
            (g.wood === capacity(g) ? ' · pack full' : ''),
        )
        break
      }
    if (g.lesson === 3 && dist <= 3.35) prepareForNight()
    if (!g.dark) return
    const safe = fireRadius(g),
      strong = protectedFire(g)
    if (g.siphon > 0) {
      g.siphon = max(0, g.siphon - dt)
      if (g.siphon === 0) {
        g.thief = -1
        if (g.lesson === 5) {
          g.nextPull = g.elapsed + 4
          advance(4)
        } else message('The creature took some of your fire')
      }
    } else if (!strong && g.elapsed >= g.nextPull && g.elapsed < duration(g) - 6 && dist < safe + 2) {
      let best = -Infinity,
        thief = -1
      for (let [i, e] of g.enemies.entries()) {
        if (e.fear > 0 || e.wind > 0 || reach(e) > safe + 6) continue
        const score = (sin(p.yaw) * (e.x - p.x) - cos(p.yaw) * (e.z - p.z)) / max(0.1, distance(p, e))
        if (score > best) {
          thief = i
          best = score
        }
      }
      if (thief !== -1) {
        g.thief = thief
        g.siphon = 6
        if (g.lesson === 4) {
          g.cool = 0
          advance(5)
        }
        g.nextPull = g.elapsed + 24
        emit('hiss')
      }
    }
    for (let [i, e] of g.enemies.entries()) {
      const far = distance(p, e)
      const angle = Math.atan2(p.x - e.x, p.z - e.z)
      const draining = g.thief === i
      const hunt = dist > safe && !draining
      const near = reach(e)
      e.recoil = max(0, (e.recoil || 0) - dt * 1.63)
      if (
        e.fear <= 0 &&
        !draining &&
        (near < safe + 0.48 || (!hunt && e.wind > 0) || (strong && near < safe + 1.35))
      ) {
        frighten(e, strong ? 1.42 : 0.89, true)
        if (far < 15) emit('recoil')
      }
      const a = g.age * (i % 2 ? 0.37 : -0.32) + e.phase
      let dx = p.x - e.x,
        dz = p.z - e.z
      if (!hunt) {
        const target =
          g.lesson === 4 && e.approach != null
            ? point(e.approach, safe + (strong ? 1.76 : 0.91))
            : draining
              ? point(Math.atan2(e.x, -e.z), safe + 0.7)
              : point(a, safe + (strong ? 2.28 : 0.88) + 1.42 * (1 + sin(g.age * 1.76 + i)))
        dx = target.x - e.x
        dz = target.z - e.z
      }
      let v = (1.96 + g.day * 0.208 + e.type * 0.42) * (hunt ? 1.12 : 1.02)
      if (e.fear > 0) {
        e.fear = max(0, e.fear - dt)
        const retreat = e.fromFire ? Math.atan2(e.x, e.z) : angle + Math.PI
        dx = sin(retreat)
        dz = cos(retreat)
        v = (e.fromFire ? 3.57 : 4.3) * (1 - 0.76 * e.recoil ** 3)
      } else if (e.wind > 0) {
        e.wind -= dt
        v = 0.26
        if (e.wind <= 0) {
          if (far < 2.98 && dist > safe && g.hurt <= 0) {
            g.health--
            g.hurt = 1.56
            emit('attack')
            if (g.health === 0) {
              g.ended = 'caught'
              emit('lost')
              return
            }
          }
          e.fromFire = false
          e.fear = 1.52
        }
      } else if (far < 2.46 && hunt && g.hurt <= 0) {
        e.wind = 0.59
        emit('hiss')
      }
      let travel = min(1, (v * dt) / max(0.001, Math.hypot(dx, dz)))
      const prevX = e.x,
        prevZ = e.z
      e.x += dx * travel
      e.z += dz * travel
      const er = reach(e)
      if (er === 0) e.z = -safe - 0.38
      else if (er < safe + 0.38) {
        e.x *= (safe + 0.38) / er
        e.z *= (safe + 0.38) / er
      }
      const prev = Math.floor(e.pace / Math.PI)
      const moved = Math.hypot(e.x - prevX, e.z - prevZ)
      e.pace += moved * (e.type ? 2.19 : 1.94)
      if (prev !== Math.floor(e.pace / Math.PI) && far < 23 && moved < 0.5) {
        const drive = clamp(1 - far / 23) ** 1.37
        const pan = ((e.x - p.x) * cos(p.yaw) + (e.z - p.z) * sin(p.yaw)) / max(0.1, far)
        g.tremor = max(g.tremor, drive ** 2)
        emit('tread', { drive, pan, heavy: !e.type, index: prev })
      }
      if (far > 37) {
        const pos = point(p.yaw + (rng() - 0.5) * 2.9, 23)
        e.x = p.x + pos.x
        e.z = p.z + pos.z
      }
    }
  }
  return {
    g,
    world,
    spent,
    feed,
    beginGuide,
    skipGuide,
    flare,
    build,
    dusk,
    step(dt, input) {
      const n = Math.ceil(dt * 60)
      for (let i = 0; i < n; i++) update(dt / n, input)
    },
  }
}
