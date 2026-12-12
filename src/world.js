export const { sin, cos, max, min } = Math
const { hypot, abs, PI } = Math
export const TAU = 2 * PI
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x))
export const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
export function random(seed) {
  let q = seed | 0
  return () => {
    q = (q + 0x6d2b79f5) | 0
    let x = Math.imul(q ^ (q >>> 15), 1 | q)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
export const distance = (a, b) => hypot(a.x - b.x, a.z - b.z)
export const reach = (p) => hypot(p.x, p.z)
export const point = (a, d) => ({ x: sin(a) * d, z: -cos(a) * d })
export function ground(x, z) {
  let d = hypot(x, z)
  return (
    smooth((d - 3.1) / 9) *
      (sin(x * 0.181 + z * 0.073) * 0.87 +
        cos(z * 0.211 - x * 0.031) * 0.64 +
        sin(x * 0.51 + z * 0.33) * 0.24 +
        cos(z * 0.68 - x * 0.27) * 0.135 +
        sin(z * 0.11 + x * 0.128) * 1.57) +
    smooth((d - 57) / 46) * (8 + 3.8 * sin(z * 0.12) + 6.8 * cos(x * 0.116)) +
    13 * smooth((d - 91) / 25)
  )
}
function moisture(x, z) {
  return smooth(
    (0.53 * sin(0.117 * x + 0.154 * z) +
      0.32 * cos(0.21 * z - 0.03 * x) +
      0.15 * sin(0.47 * x + 0.29 * z) +
      0.72) *
      0.69,
  )
}
export const radius = 94
export function makeWorld(seed) {
  const rng = random(seed),
    trees = [],
    bushes = [],
    stones = [],
    spots = [],
    logs = [],
    obstacles = []
  function addTree(x, z, scale, i, angle = rng() * TAU) {
    const o = { x, z, y: ground(x, z), scale, i, angle, r: (i === 3 ? 0.2 : 0.37) * scale }
    trees.push(o)
    if (reach(o) < 100) obstacles.push(o)
  }
  const clear = (x, z, margin) =>
    hypot(x, z) > 5.55 && !spots.some((o) => hypot(o.x - x, o.z - z) < margin + 3.5)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.14 + rng() * 0.48
    const p = point(a, 23 + i * 3 + rng() * 15)
    spots.push({ ...p, y: ground(p.x, p.z), i, a })
  }
  for (let [x, z, s, i] of [
    [-5.7, 1.6, 1.42, 1],
    [-7, -2, 0.97, 0],
    [-3.2, -5, 0.84, 2],
    [5.87, -4.34, 1.19, 1],
    [6.75, -0.1, 1.47, 2],
    [5, 3, 1.14, 1],
    [-0.4, -10, 1.21, 0],
    [9, -7, 0.83, 1],
    [12, -12, 1, 0],
    [-10, -12, 0.95, 2],
    [-6, 4, 0.64, 3],
  ])
    addTree(x, z, s, i)
  for (let i = -33; i <= 33; i++)
    for (let j = -33; j <= 33; j++) {
      let x = (i + rng() * 0.93) * 3.44,
        z = (j + rng() * 0.93) * 3.44,
        d = hypot(x, z)
      if (d > 113 || d < 9 || !clear(x, z, 0.2) || rng() < 0.17) continue
      if (z < 0 && z > -70 && abs(x + 1.35 - (-z + 5) * 0.36) < 3.4 - z * 0.044) continue
      if (d > 13 && abs(sin(Math.atan2(x, z) * 4 + d * 0.076)) < 1.74 / d) continue
      addTree(x, z, 0.43 + rng() ** 1.45 * 1.06, Math.floor(4 * rng()))
    }
  for (let i = 0; i < 8900; i++) {
    let o = point(rng() * TAU, 2.6 + Math.sqrt(rng()) * 102)
    if (i < 795) o = point(rng() * TAU, 2.2 + rng() * 17)
    const { x, z } = o,
      s = 0.39 + rng() ** 2 * 1.41,
      kind = rng(),
      wet = moisture(x, z)
    if (
      reach(o) > 7.8 &&
      abs(sin(Math.atan2(x, z) * 4 + reach(o) * 0.076)) < min(0.22, 1.16 / reach(o)) &&
      kind > 0.072
    )
      continue
    if (kind < 0.149 + (1 - wet) * 0.059) {
      const scale = s * (reach(o) < 6 ? 0.19 : kind < 0.04 && clear(x, z, 1.5) ? 1.41 : 0.49)
      stones.push({ ...o, scale, angle: rng() * 6.28 })
      if (scale > 0.84) {
        obstacles.push({ ...o, r: scale * 0.66 })
        const level = ground(x, z)
        for (let j = 0; j < 5; j++) {
          const a = rng() * TAU,
            k = scale * (0.687 + rng() * 0.767)
          const p = { x: x + k * cos(a), z: z + k * sin(a) }
          const h = ground(p.x, p.z)
          if (h > level + 0.23 || reach(p) < 5.3) continue
          stones.push({ ...p, scale: scale * (0.091 + 0.278 * rng()), angle: a })
        }
      }
    } else
      bushes.push({
        ...o,
        y: ground(x, z) - 0.076,
        scale: s * (reach(o) < 5 ? 0.61 : 0.86 + 0.27 * wet),
        angle: rng() * TAU,
        i: kind < 0.251 + 0.284 * wet ? 0 : kind < 0.494 + 0.299 * wet ? 3 : kind < 0.937 ? 1 : 2,
      })
  }
  for (let i = 0; i < 6; i++) {
    let p = point(0.09 + (i * TAU) / 6, 6.5 + rng() * 1.5)
    if (obstacles.some((o) => distance(o, p) < o.r + 0.7)) {
      for (let j = 0; j < 14; j++) {
        const alt = point(
          0.09 + (i * TAU) / 6 + (j % 2 === 0 ? 1 : -1) * (0.13 + j * 0.04),
          6.43 + j * 0.29,
        )
        if (!obstacles.some((o) => distance(o, alt) < o.r + 0.7)) {
          p = alt
          break
        }
      }
    }
    logs.push({ ...p, y: ground(p.x, p.z), a: rng() * PI, n: 1 })
  }
  for (let i = 0; i < 800; i++) {
    const p = point(rng() * TAU, 8 + Math.sqrt(rng()) * 79)
    if (
      obstacles.some((o) => distance(o, p) < o.r + 1) ||
      logs.some((o) => distance(o, p) < 4.7) ||
      !clear(p.x, p.z, 1)
    )
      continue
    logs.push({ ...p, y: ground(p.x, p.z), a: rng() * PI, n: rng() < 0.16 ? 2 : 1 })
  }
  for (const site of spots) {
    const { x, z } = site
    logs.push({ x, z, y: site.y, a: site.a, n: 3, cache: site.i + 1 })
  }
  obstacles.push({ x: -3.8, z: -1.7, r: 1.38 }, { x: 2.32, z: 1.4, r: 0.48 }, { x: 0, z: 0, r: 1.01 })
  const remains = []
  for (let j = 0; j < 182; j++) {
    const pos = point(rng() * TAU, 5 + rng() ** 0.7 * 74)
    if (
      !clear(pos.x, pos.z, 1.3) ||
      obstacles.some((o) => distance(o, pos) < o.r + 0.78) ||
      logs.some((o) => distance(o, pos) < 1.5)
    )
      continue
    let id = j % 4 === 0 ? 'asset0' : j % 4 === 1 ? 'asset1' : j % 4 === 2 ? 'asset5' : 'bough2',
      s = 0.76 + rng() * 0.81
    remains.push({ ...pos, id, s, a: rng() * TAU })
    if (id === 'asset1' || id === 'asset5') obstacles.push({ ...pos, r: 0.41 * s })
  }
  const scatter = random(seed + 7912)
  for (let i = 0; i < 2130; i++) {
    const pos = point(scatter() * TAU, 4.42 + scatter() ** 0.8 * 82)
    if (moisture(pos.x, pos.z) < 0.47) continue
    for (let j = 0; j < 3; j++) {
      const x = pos.x + scatter() * 1.64 - 0.82,
        z = pos.z + scatter() * 1.64 - 0.82
      const y = ground(x, z)
      bushes.push({
        x,
        z,
        y: y - 0.073,
        scale: (0.31 + scatter() * 0.94) * (y < -0.8 ? 1.19 : 0.8),
        angle: scatter() * TAU,
        i: j === 1 ? 0 : 3,
      })
    }
  }
  const onPath = (o, extra = 0) => o.z < 0.7 && o.z > -7.7 && Math.abs(o.x - 1.55) < 0.858 + extra
  Object.assign(logs[0], { x: 1.55, z: -6.4, y: ground(1.55, -6.4) })
  const grid = new Map()
  for (const o of obstacles) {
    if (o.z < -3.8 && onPath(o, o.r)) continue
    const id = Math.floor(o.x / 6) * 1000 + Math.floor(o.z / 6)
    if (!grid.has(id)) grid.set(id, [])
    grid.get(id).push(o)
  }
  return {
    seed,
    trees,
    remains: remains.filter((o) => !onPath(o, 0.69)),
    bushes: bushes.filter(
      (b) =>
        !onPath(b, 0.27 * b.scale) &&
        !(b.z > 1.7 && b.z < 6.83 && Math.abs(b.x + 0.63) < 2.68) &&
        !(b.z < 0 && b.z > -4.7 && b.x > 0 && b.x < 4.6 && b.i === 2),
    ),
    stones: stones.filter((o) => !onPath(o, 0.68 * o.scale)),
    spots,
    logs,
    grid,
  }
}
function avoid(p, o) {
  const d = distance(p, o),
    r = o.r + 0.27
  if (d >= r) return
  if (!d) {
    p.x += r
    return
  }
  p.x += (p.x - o.x) * (r / d - 1)
  p.z += (p.z - o.z) * (r / d - 1)
}
export function resolve(p, w, posts = []) {
  const col = Math.floor(p.x / 6),
    row = Math.floor(p.z / 6)
  for (let i = col - 1; i <= col + 1; i++)
    for (let j = row - 1; j <= row + 1; j++) {
      const group = w.grid.get(i * 1000 + j)
      if (!group) continue
      for (const o of group) avoid(p, o)
    }
  for (const post of posts) avoid(p, post)
  let d = reach(p)
  if (d > radius) {
    p.x *= radius / d
    p.z *= radius / d
  }
}
