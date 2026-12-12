import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createGame,
  fireRadius,
  capacity,
  nextCost,
  duration,
  weather,
  exposure,
  protectedFire,
  rainfall,
  rainIn,
  roofPosts,
} from '../src/game.js'
import { makeWorld, reach, radius, distance } from '../src/world.js'
import { readFileSync } from 'node:fs'
const rest = { x: 0, z: 0, turn: 0, run: false }
const w = makeWorld(82173)
const play = (state, fn) => createGame(w, fn, state)
test('A seed restores the same forest, while independent runs vary', () => {
  const again = makeWorld(w.seed)
  assert.deepEqual(again.spots, w.spots)
  assert.deepEqual(again.trees, w.trees)
  assert.notDeepEqual(makeWorld(10352).logs, w.logs)
  assert.equal(w.logs.filter((l) => l.cache).length, 6)
  for (let log of w.logs.slice(0, 6)) assert.ok(reach(log) < 11)
})
test('Movement collides with the hearth and forest boundary', () => {
  const run = play()
  run.step(1, { ...rest, z: 1, run: true })
  assert.ok(reach(run.g.p) >= 1.279)
  run.g.p.z = 112
  run.step(0.02, rest)
  assert.ok(reach(run.g.p) <= radius + 0.001)
})
test('A collected bundle stays spent on resume, and feeding consumes one log', () => {
  const run = play()
  run.step(1, { ...rest, z: -1 })
  assert.ok(run.g.wood > 1)
  const saved = JSON.parse(JSON.stringify(run.g))
  const after = play(saved)
  after.step(0.1, rest)
  assert.equal(after.g.wood, run.g.wood)
  after.feed()
  assert.equal(after.g.wood, run.g.wood)
  after.g.p.z = 2
  const before = after.g.fire
  after.feed()
  assert.equal(after.g.wood, run.g.wood - 1)
  assert.equal(after.g.fire, before + 29)
})
test('Camp upgrades charge once and affect burn rate, range and capacity', () => {
  const game = play({ wood: 4 })
  const original = nextCost(game.g),
    range = fireRadius(game.g)
  assert.ok(game.build(0))
  assert.equal(nextCost(game.g), original * 0.78)
  assert.equal(game.build(0), false)
  assert.equal(game.build(1), false)
  game.g.wood = 3
  assert.ok(game.build(1))
  assert.equal(capacity(game.g), 7)
  game.g.wood = 4
  game.build(2)
  assert.equal(fireRadius(game.g), range + 3)
})
test('Flash interrupts a pull. Ignoring it consumes extra fire', () => {
  const a = play(),
    b = play()
  for (let sim of [a, b]) {
    sim.dusk()
    sim.step(11.8, rest)
    assert.ok(sim.g.siphon > 0)
  }
  a.flare()
  assert.equal(a.g.siphon, 0)
  assert.equal(a.g.cool, 18)
  a.step(5, rest)
  b.step(5, rest)
  assert.ok(a.g.fire > b.g.fire + 8)
  assert.ok(a.g.cool > 12 && a.g.cool < 14)
})
test('An attack outside the light is lethal, but a timely flash repels it', () => {
  const a = play(),
    b = play()
  for (const sim of [a, b]) {
    sim.dusk()
    sim.g.p.z = 10
    sim.g.health = 1
    Object.assign(sim.g.enemies[0], { x: 0, z: 11, wind: 0.31 })
  }
  a.flare()
  a.step(0.55, rest)
  b.step(0.55, rest)
  assert.equal(a.g.health, 1)
  assert.ok(distance(a.g.p, a.g.enemies[0]) > 2)
  assert.equal(b.g.ended, 'caught')
})
test('Fire extinction ends the run and time freezes', () => {
  const run = play({ fire: 0.01 })
  run.step(0.5, rest)
  const age = run.g.age
  run.step(10, rest)
  assert.equal(run.g.age, age)
  assert.equal(run.g.ended, 'cold')
})
test('Seven increasingly long nights can be survived on gathered wood', () => {
  const run = play(),
    g = run.g
  const climates = new Set()
  let last = 0
  for (let i = 0; i < 7; i++) {
    assert.equal(g.day, i)
    assert.equal(g.dark, false)
    climates.add(weather[i])
    const field = w.logs
      .map((o, j) => ({ o, j }))
      .filter((a) => !a.o.cache && !run.spent.has(a.j))
      .sort((a, b) => reach(a.o) - reach(b.o))
    for (let { o } of field) {
      if (g.wood === capacity(g)) break
      Object.assign(g.p, { x: o.x, z: o.z })
      run.step(0.14, rest)
    }
    Object.assign(g.p, { x: 0, z: 2.5 })
    if (i === 0) assert.ok(run.build(0))
    if (i === 1) assert.ok(run.build(3))
    run.dusk()
    assert.ok(duration(g) > last)
    last = duration(g)
    for (let k = 0; k < 400 && g.dark && !g.ended; k++) {
      if (g.fire <= 57 && g.wood) run.feed()
      if (g.siphon > 0 && !g.cool) run.flare()
      run.step(0.25, rest)
    }
    assert.ok(!g.ended || g.ended === 'won')
  }
  assert.equal(g.ended, 'won')
  assert.equal(climates.size, 4)
})
test('The offline build is self-contained and the flame volume is complete', () => {
  const raw = readFileSync('art/plume.bin')
  let count = 0
  for (let i = 0; i < raw.length; i++)
    if (raw[i] === 255) {
      count += raw.readUInt16LE(i + 1)
      i += 2
    } else count++
  assert.equal(count, 384 * 384 * 72)
  const html = readFileSync('index.html', 'utf-8')
  assert.doesNotMatch(html, /\%asset\(|%notices%|%code%|<script[^>]+src=|FAL_KEY/)
  assert.ok(html.includes(raw.toString('base64')))
})

test('Sharing tags and home screen icon ship with the game', () => {
  const html = readFileSync('index.html', 'utf8')
  const base = 'https://kevintngo.github.io/until-the-fire-dies/'
  for (const key of ['property="og:image"', 'name="twitter:image"'])
    assert.ok(html.includes(key + ' content="' + base + 'forest.jpg"'))
  assert.match(html, /rel="icon"[^>]+data:image\/svg\+xml;base64,/)
  assert.ok(html.includes(readFileSync('LICENSE', 'utf8').trim()))
  const png = readFileSync('site/apple-touch-icon.png')
  assert.equal(png.readUInt32BE(16), 180)
  assert.equal(png.readUInt32BE(20), 180)
  const jpeg = readFileSync('site/forest.jpg')
  const frame = jpeg.indexOf(Buffer.from([255, 192]))
  assert.ok(frame > 0)
  assert.equal(jpeg.readUInt16BE(frame + 5), 630)
  assert.equal(jpeg.readUInt16BE(frame + 7), 1200)
})

test('The guide holds daylight until the first return, then teaches lantern defense', () => {
  const events = []
  const run = play(undefined, (name, data) => events.push([name, data]))
  const g = run.g
  run.beginGuide()
  run.step(60, rest)
  assert.equal(g.lesson, 1)
  assert.equal(g.fire, 46)
  run.feed()
  assert.equal(g.lesson, 2)
  Object.assign(g.p, { x: w.logs[0].x, z: w.logs[0].z })
  run.step(0.1, rest)
  assert.equal(g.lesson, 3)
  assert.ok(g.wood > 0)
  Object.assign(g.p, { x: 0, z: 2 })
  run.step(0.1, rest)
  assert.equal(g.lesson, 4)
  events.length = 0
  run.step(10, rest)
  const footsteps = events.filter(([name]) => name === 'tread').map(([, data]) => data)
  assert.ok(footsteps.length >= 3)
  assert.ok(
    footsteps.every(
      (f, i) => f.heavy && f.index === i && f.drive > 0 && f.drive <= 1 && Math.abs(f.pan) <= 1.1,
    ),
  )
  assert.equal(g.lesson, 5)
  assert.ok(g.siphon > 0)
  run.flare()
  assert.equal(g.siphon, 0)
  assert.equal(g.lesson, 6)
  run.step(5.3, rest)
  assert.equal(g.lesson, 0)
  assert.ok(g.dark)
})

test('Gathering before feeding still advances the guide after a save and reload', () => {
  const run = play()
  run.beginGuide()
  Object.assign(run.g.p, { x: w.logs[0].x, z: w.logs[0].z })
  run.step(0.1, rest)
  const after = play(JSON.parse(JSON.stringify(run.g)))
  Object.assign(after.g.p, { x: 0, z: 2 })
  after.feed()
  assert.equal(after.g.lesson, 4)
  assert.equal(after.g.wood, run.g.wood - 1)
})

test('Skipping the guide starts a normal day and keeps wood already found', () => {
  const run = play()
  run.beginGuide()
  Object.assign(run.g.p, { x: w.logs[0].x, z: w.logs[0].z })
  run.step(0.1, rest)
  const count = run.g.wood
  run.skipGuide()
  assert.equal(run.g.lesson, 0)
  assert.equal(run.g.fire, 71)
  assert.equal(run.g.wood, count)
  run.step(1, rest)
  assert.ok(run.g.elapsed > 0.99 && run.g.fire < 71)
})

test('A bright dry fire turns a charging creature away and prevents a drain', () => {
  const run = play({ fire: 99 })
  const { g } = run
  run.dusk()
  const e = g.enemies[0]
  Object.assign(e, { x: 0, z: fireRadius(g) + 0.61, wind: 0.14 })
  g.nextPull = 0
  const start = e.z
  run.step(1, rest)
  assert.ok(protectedFire(g))
  assert.equal(e.wind, 0)
  assert.ok(e.fromFire && e.fear > 0 && e.z > start + 2)
  run.step(22, rest)
  assert.ok(protectedFire(g))
  assert.equal(g.siphon, 0)
  assert.equal(g.thief, -1)
  assert.equal(g.health, 3)
})
test('A fresh log interrupts the drain and makes nearby creatures flee the hearth even with the lantern cooling', () => {
  const run = play({ fire: 57 })
  const { g } = run
  run.dusk()
  run.step(11.8, rest)
  const e = g.enemies[g.thief]
  assert.ok(g.siphon > 0)
  const start = reach(e)
  g.cool = 9
  run.feed()
  assert.equal(g.wood, 0)
  assert.equal(g.siphon, 0)
  assert.equal(g.thief, -1)
  assert.ok(e.recoil && e.fromFire)
  run.step(1, rest)
  assert.ok(reach(e) > start + 2.7)
  assert.ok(g.cool > 7)
})
test('Rain has a forecast, weakens the circle and extinguishes exposed flames faster in a storm', () => {
  const a = play({ day: 1, fire: 100 })
  assert.equal(rainIn(a.g), 24)
  a.step(23, rest)
  assert.equal(exposure(a.g), 0)
  const reachBefore = fireRadius(a.g)
  a.step(4, rest)
  assert.ok(exposure(a.g) > 0)
  assert.ok(fireRadius(a.g) < reachBefore - 1)
  assert.equal(protectedFire(a.g), false)
  const rain = play({ day: 1, fire: 100 }),
    storm = play({ day: 2, fire: 100 })
  rain.dusk()
  storm.dusk()
  for (const sim of [rain, storm]) sim.step(15, rest)
  assert.equal(storm.g.ended, 'cold')
  assert.ok(rain.g.fire > 0)
  rain.step(8, rest)
  assert.equal(rain.g.ended, 'cold')
})
test('The shelter keeps a fire dry in a thunderstorm, persists and blocks walking through its posts', () => {
  const run = play({ day: 2, wood: 2, fire: 77 })
  const wet = nextCost(run.g)
  assert.ok(run.build(3))
  assert.equal(run.g.wood, 0)
  assert.ok(!run.build(3))
  const after = play(JSON.parse(JSON.stringify(run.g)))
  assert.equal(rainfall(after.g), 1)
  assert.equal(exposure(after.g), 0)
  assert.ok(nextCost(after.g) < wet / 10)
  const post = roofPosts[0]
  Object.assign(after.g.p, { x: post.x, z: post.z })
  after.step(0.1, rest)
  assert.ok(distance(after.g.p, post) > 0.32)
  after.step(25, rest)
  assert.ok(after.g.fire > 69 && !after.g.ended)
})
test('Older saves already in bad weather resume with a roof, earlier saves can still build one', () => {
  const late = play({ day: 2, built: [true, false, false] })
  const early = play({ day: 0, built: [false, false, false] })
  assert.equal(late.g.built[3], true)
  assert.equal(early.g.built[3], false)
})
test('Two nearby bundles can be gathered on foot and used before the first rain', () => {
  const run = play({ day: 1, wood: 0, fire: 40, spent: [0] })
  const { g } = run
  function walk(x, z) {
    for (let i = 0; i < 240 && Math.hypot(x - g.p.x, z - g.p.z) > 0.3; i++) {
      g.p.yaw = Math.atan2(x - g.p.x, g.p.z - z)
      run.step(1 / 30, { ...rest, z: 1 })
    }
  }
  for (const i of [3, 4]) {
    walk(w.logs[i].x, w.logs[i].z)
  }
  walk(0, 2.8)
  assert.ok(g.wood >= 2)
  assert.ok(run.build(3))
  assert.ok(rainIn(g) > 10)
})
