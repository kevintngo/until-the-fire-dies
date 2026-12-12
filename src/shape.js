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
export function tree(type, far = false) {
  const r = random(317 + type * 771),
    shape = new Shape()
  const h = [20, 25, 18, 12.5][type],
    w = [0.36, 0.51, 0.37, 0.21][type],
    curve = r() - 0.54
  const center = (y) =>
    vec(curve * (0.022 * y * y + 0.075 * sin(y * 0.853)), y, 0.016 * y * sin(y * 0.39 + type))
  const levels = far
    ? [-0.5, 1, h * 0.64, h]
    : [-0.53, 0.14, 0.64, 1.74, 3.5, 6, h * 0.51, h * 0.71, h * 0.875, h]
  shape.tube(
    levels.map(center),
    levels.map((y) => w * (1 - (y / h) * 0.916 + (y < 0.15 ? 0.71 : y < 0.9 ? 0.28 : 0))),
    0xb7a79c,
    1,
    far ? 5 : 13,
    false,
    0.103,
    1.99,
    0.61,
  )
  if (!far)
    for (let j = 0; j < 8; j++) {
      let a = (j * TAU) / 8,
        b = w * (2.15 + r() * 2.12)
      let at = (t, y, off = 0) => [b * t * cos(a + off), y, b * t * sin(a + off)]
      const bend = r() - 0.5
      shape.tube(
        [
          at(0.05, 0.48 + r() * 0.495),
          at(0.25, 0.25),
          at(0.42, 0.088, bend * 0.26),
          at(0.62, 0.05, bend * 0.337),
          at(0.87, -0.011, bend * 0.14),
          at(1, -0.132, bend * 0.41),
        ],
        [w * 0.54, w * 0.58, w * 0.38, w * 0.24, w * 0.13, 0.017],
        0xa49986,
        15,
        8,
        false,
        0.183,
        0.67,
        0.57,
      )
    }
  const count = far ? 14 : 34
  for (let i = 0; i < count; i++) {
    const u = (i + r() * 0.6) / count,
      a = i * 2.395 + type,
      y = h * (0.14 + 0.839 * u),
      dead = u < 0.226 && type !== 3
    const base = center(y),
      length =
        (dead ? 0.58 + r() * 1.73 : (0.9 + r() * 0.37) * (1.2 + 2.77 * (1 - u))) *
        (type === 3 ? 0.72 : 1)
    let d = vec(cos(a), 0, sin(a))
    const b = base.clone().addScaledVector(d, length * 0.58)
    b.y += dead ? r() - 0.68 : -0.3
    const tip = base.clone().addScaledVector(d, length)
    tip.y += dead ? 0.37 : -0.28 + r()
    if (dead) {
      if (!far) {
        shape.tube([base, b, tip], [0.091, 0.053, 0.006], 0x928077, 1, 5, false)
        shape.rod(b, [b.x + 0.26, b.y + 0.48, b.z + 0.36], [0.033, 0.002], 0xb19278, 1, 4)
      }
    } else {
      if (!far) shape.tube([base, b, tip], [0.09, 0.054, 0.012], 0xb29985, 1, 5, false)
      shape.ribbon(base, tip, [-sin(a) * length * 0.47, 0.32, cos(a) * length * 0.47], 0xacc194, 4)
      const tip2 = tip.clone().addScaledVector(d, 0.24)
      tip2.y -= 0.36
      shape.ribbon(base, tip2, [0.14, length * 0.317, 0.02], 0x8caa8f, 4)
      if (!far && i % 2 === 0) {
        for (let l of [-1, 1]) {
          const q = b.clone().addScaledVector(d, 0.776)
          q.x += sin(a) * l * 0.86
          q.y -= 0.73
          q.z -= cos(a) * l * 0.86
          shape.ribbon(b, q, [0.38 * cos(a), 0.35, 0.38 * sin(a)], 0xa0b991, 4)
        }
      }
    }
  }
  return shape.geo()
}
export function plant(i) {
  const s = new Shape(),
    k = [5, 6, 4][i]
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
