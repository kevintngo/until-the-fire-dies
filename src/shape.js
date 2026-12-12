import * as T from 'three'
import { sin, cos, TAU, random } from './world.js'
export const vec = (...p) => new T.Vector3(...p)
const V = (p) => (p.isVector3 ? p : vec(...p))
const col = new Map()
function rgb(c) {
  if (!col.has(c)) col.set(c, [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255])
  return col.get(c)
}
export class Shape {
  constructor() {
    this.pos = []
    this.uv = []
    this.pig = []
    this.ix = []
  }
  vert(a, u, v, c, k, dim = 1) {
    const b = rgb(c)
    this.pos.push(a.x, a.y, a.z)
    this.uv.push(u, v)
    this.pig.push(b[0] * dim, b[1] * dim, b[2] * dim, k)
  }
  plane(a, b, d, e, c, k = 0, u = 1, v = 1, base = 1) {
    let i = this.pos.length / 3
    this.vert(V(a), 0, 0, c, k, base)
    this.vert(V(b), u, 0, c, k, base)
    this.vert(V(d), u, v, c, k)
    this.vert(V(e), 0, v, c, k)
    this.ix.push(i, i + 1, i + 2, i + 2, i + 3, i)
  }
  ribbon(a, b, w, c, k, base = 0.52) {
    let p = V(a),
      q = V(b),
      r = V(w)
    this.plane(p.clone().sub(r), p.clone().add(r), q.clone().add(r), q.clone().sub(r), c, k, 1, 1, base)
  }
  tube(points, radii, c, k = 0, n = 7, caps = true, rough = 0, uvScale = 1, dim = 0.79) {
    const path = points.map(V),
      r = Array.isArray(radii) ? radii : path.map(() => radii)
    let start = this.pos.length / 3,
      side,
      dist = 0
    const phase = path[0].x * 12 + path[0].z * 17
    for (let i = 0; i < path.length; i++) {
      let p = path[i],
        axis = path[Math.min(path.length - 1, i + 1)]
          .clone()
          .sub(path[Math.max(0, i - 1)])
          .normalize()
      if (!side) side = Math.abs(axis.y) > 0.9 ? vec(1, 0, 0) : vec(0, 1, 0)
      let ort = vec().crossVectors(axis, side).normalize()
      side = vec().crossVectors(ort, axis).normalize()
      if (i) dist += p.distanceTo(path[i - 1])
      for (let j = 0; j <= n; j++) {
        const a = (TAU * j) / n
        let mult = 1 + rough * (sin(a * 3 + phase) + 0.52 * cos(a * 7 + phase * 4 + i * 0.37))
        let v = p
          .clone()
          .addScaledVector(side, cos(a) * r[i] * mult)
          .addScaledVector(ort, sin(a) * r[i] * mult)
        this.vert(
          v,
          (j / n) * uvScale,
          dist * 0.54,
          c,
          k,
          k === 15 ? 0.98 - (0.59 * i) / (path.length - 1) : dim + ((1 - dim) * i) / (path.length - 1),
        )
        const h = start + i * (n + 1) + j
        if (i && j < n) this.ix.push(h - n - 1, h - n, h, h, h - n, h + 1)
      }
    }
    if (caps)
      for (const end of [0, 1]) {
        let b = this.pos.length / 3
        for (let j = 0; j < n; j++) {
          let a = (TAU * j) / n,
            idx = (start + end * (path.length - 1) * (n + 1) + j) * 3
          this.vert(
            vec(this.pos[idx], this.pos[idx + 1], this.pos[idx + 2]),
            0.5 + 0.47 * cos(a),
            0.5 + 0.47 * sin(a),
            k === 1 ? 0xd99f61 : c,
            k === 1 ? 11 : k,
          )
          if (j >= 2) this.ix.push(b, b + j - 1 + end, b + j - end)
        }
      }
  }
  rod(p, q, r, c, k = 0, n = 7) {
    this.tube([p, q], r, c, k, n)
  }
  ball(p, s, c, k = 0, n = 10, r = 0, rot = [0, 0, 0]) {
    const m = new T.Euler(...rot),
      half = Math.ceil(n * 0.65),
      base = this.pos.length / 3
    for (let y = 0; y <= half; y++)
      for (let j = 0; j <= n; j++) {
        let a = (j * TAU) / n,
          t = (y / half - 0.5) * Math.PI
        let f = 1 + r * (sin(3 * a + 0.38 * y) + cos(5 * a - y * 0.45) * 0.72 + sin(7 * t + a) * 0.5)
        let v = vec(cos(t) * cos(a) * s[0], sin(t) * s[1], cos(t) * sin(a) * s[2])
          .multiplyScalar(f)
          .applyEuler(m)
          .add(V(p))
        this.vert(v, (j / n) * 1.9, y / half, c, k, 0.59 + (0.41 * y) / half)
        let i = base + y * (n + 1) + j
        if (y && j < n) this.ix.push(i, i - n, i - n - 1, i, i + 1, i - n)
      }
  }
  box(p, s, c, k = 0, rot = [0, 0, 0]) {
    let [w, h, d] = s.map((x) => x * 0.5),
      e = new T.Euler(...rot)
    let pts = [
      [-w, -h, d],
      [w, -h, d],
      [w, h, d],
      [-w, h, d],
      [-w, -h, -d],
      [w, -h, -d],
      [w, h, -d],
      [-w, h, -d],
    ].map((v) => V(v).applyEuler(e).add(V(p)))
    for (let ids of [
      [0, 1, 2, 3],
      [5, 4, 7, 6],
      [1, 5, 6, 2],
      [4, 0, 3, 7],
      [3, 2, 6, 7],
      [4, 5, 1, 0],
    ])
      this.plane(...ids.map((i) => pts[i]), c, k, 1, 1, 0.76)
  }
  geo() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('pig', new T.Float32BufferAttribute(this.pig, 4))
    g.setIndex(this.ix)
    g.computeVertexNormals()
    return g
  }
}
export function tree(type, scanned) {
  const r = random(614 + type * 715)
  const s = new Shape()
  const h = [20, 25, 18, 12.5][type],
    w = [0.36, 0.51, 0.37, 0.21][type]
  if (!scanned) {
    s.tube(
      [
        [0, -0.63, 0],
        [0, 0.25, 0],
        [0.06, 2, 0],
        [0.14, h * 0.53, 0],
        [0.23, h, 0],
      ],
      [w * 1.36, w, w * 0.69, w * 0.35, 0.024],
      0xccbaa9,
      1,
      7,
      false,
      0.12,
      1.36,
    )
    for (let j = 0; j < 28; j++) {
      const k = j / 28,
        y = h * (0.32 + k * 0.66),
        a = j * 2.391 + type,
        q = (1.04 + 2.29 * (1 - k)) * (0.8 + r() * 0.54)
      const tip = [q * cos(a), y - 0.74 + r() * 1.35, q * sin(a)]
      s.ribbon([0.14, y, 0], tip, [sin(a) * q * 0.453, 0.31, -cos(a) * q * 0.453], 0xb6c5b4, 4)
      s.ribbon([0.14, y, 0], tip, [sin(a) * q * 0.19, -q * 0.397, -cos(a) * q * 0.19], 0x97a688, 4)
    }
    return s.geo()
  }
  const { position, pig } = scanned.attributes
  const samples = []
  for (let j = 0; j < position.count; j++)
    if (pig.getW(j) === 24) {
      const p = vec().fromBufferAttribute(position, j)
      if (Math.hypot(p.x, p.z) > 0.56) samples.push(p)
    }
  const count = type === 3 ? 73 : 124
  for (let j = 0; j < count; j++) {
    const base = samples[Math.floor(r() * samples.length)]
    const angle = Math.atan2(base.z, base.x) + (r() - 0.5) * 0.93
    const q = 0.53 + r() * 0.954
    const tip = base.clone().add(vec(cos(angle) * q, 0.43 - r() * 0.791, sin(angle) * q))
    const side = [sin(angle) * q * 0.4, 0.11 + r() * 0.16, -cos(angle) * q * 0.4]
    s.ribbon(base, tip, side, 0xb7caa4, 4, 0.64)
    s.ribbon(base, tip, [0.052, -q * 0.34, 0.12], 0xb5c4ad, 21, 0.62)
    if (j % 2 === 0)
      for (let d of [-1, 1]) {
        const a = angle + d * (0.61 + r() * 0.44)
        const middle = base.clone().lerp(tip, 0.48)
        const end = middle.clone().add(vec(cos(a) * 0.68, -0.37 - r() * 0.44, sin(a) * 0.68))
        s.ribbon(middle, end, [0.22 * sin(a), 0.066, -0.22 * cos(a)], 0xa5b599, 21)
      }
  }
  return s.geo()
}
export function plant(i) {
  const s = new Shape(),
    k = [5, 6, 4][i]
  if (i === 3) {
    for (let j = 0; j < 6; j++) {
      const a = j * 2.399,
        t = j * 0.104
      const x = t * cos(a),
        z = t * sin(a),
        w = 0.37 + 0.11 * sin(j * 1.84)
      s.ribbon(
        [x, 0, z],
        [x + 0.14, 0.684 + 0.228 * cos(j * 1.893), z + 0.08],
        [w * sin(a), 0, -w * cos(a)],
        0xc1cba7,
        22,
        0.28,
      )
    }
    return s.geo()
  }
  if (i === 2) {
    s.tube(
      [
        [0, -0.17, 0],
        [0, 1, 0],
        [0.062, 1.87, 0],
      ],
      [0.048, 0.027, 0.005],
      0x81684d,
      1,
      6,
    )
    for (let j = 0; j < 16; j++) {
      const d = 2.4 * j,
        b = 0.62 - j * 0.026,
        y = 0.35 + j * 0.088
      const a = [0.027, y, 0],
        tip = [cos(d) * b, y + 0.13 + j * 0.009, sin(d) * b]
      s.ribbon(a, tip, [sin(d) * b * 0.44, 0.19, -cos(d) * b * 0.44], 0xb9c693, k)
      s.ribbon(a, tip, [sin(d) * b * 0.38, -0.139, -cos(d) * b * 0.38], 0x9baa8f, k)
    }
    return s.geo()
  }
  for (let a of [0, 1.476, 2.48]) {
    const w = [0.65, 0.33][i],
      h = [0.83, 0.65][i]
    s.ribbon(
      [0, 0, 0],
      [0.112 * cos(a), h, -0.114 * sin(a)],
      [w * cos(a), 0, w * sin(a)],
      i === 0 ? 0xc3cba9 : 0xd4c4af,
      k,
      0.39,
    )
  }
  return s.geo()
}

export function woodlandFloor(reeds) {
  const s = new Shape(),
    r = random(reeds ? 900 : 377)
  for (let j = 0; j < (reeds ? 30 : 21); j++) {
    let a = r() * TAU,
      b = r() * 0.35,
      x = cos(a) * b,
      z = sin(a) * b
    let h = (reeds ? 0.74 : 0.26) * (0.45 + 0.73 * r())
    const q = (u, t) => [x + cos(a) * u, h * t, z + sin(a) * u]
    const tip = q(0.083 + 0.127 * r(), 1)
    const mid = q(0.036, 0.68)
    const w = [0.013 * sin(a), 0, -0.013 * cos(a)]
    s.ribbon(q(0, 0), mid, w, reeds ? 0x728452 : 0x93885a, 0, 0.32)
    s.ribbon(mid, tip, w, reeds ? 0x829151 : 0xb6a16d, 0, 0.81)
    if (reeds && j % 5 === 0) {
      const end = [tip[0] + 0.035 * cos(a), tip[1] + 0.119, tip[2] + 0.035 * sin(a)]
      s.tube([tip, end], [0.015, 0.012], 0x80552c, 8, 5)
    }
  }
  if (!reeds)
    for (let j = 0; j < 4; j++) {
      const x = r() * 0.44,
        z = r() * 0.361,
        h = 0.066 + 0.131 * r(),
        w = 0.043 + 0.057 * r()
      s.rod([x, -0.01, z], [x + 0.017, h, z], [0.017, 0.013], 0xe5cc9e, 8, 6)
      s.tube(
        [
          [x + 0.017, h - 0.013, z],
          [x + 0.017, h, z],
          [x + 0.017, h + 0.51 * w, z],
          [x + 0.012, h + 0.61 * w, z],
        ],
        [0.023, w, w * 0.61, 0.012],
        0xcb713d,
        8,
        9,
        true,
        0.071,
      )
    }
  return s.geo()
}
