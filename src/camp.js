import { Shape } from './shape.js'
import { roofPosts } from './game.js'
import { sin, cos, TAU, random } from './world.js'
const iron = 0x424044,
  wood = 0xb69676,
  brass = 0xb07135
export function pit() {
  const s = new Shape(),
    rng = random(512)
  for (let i = 0; i < 91; i++) {
    const a = TAU * rng(),
      r = Math.sqrt(rng()) * 0.686
    s.ball([r * cos(a), 0.046, r * sin(a)], [0.15, 0.073 + rng() * 0.083, 0.14], 0xbf9587, 7, 6, 0.18)
  }
  return s.geo()
}
function lantern(s, x, y, z, size = 1) {
  const q = (a, b, d) => [x + a * size, y + b * size, z + d * size]
  s.rod(q(0, 0, 0), q(0, 0.11, 0), [0.157 * size, 0.13 * size], brass, 0, 12)
  s.rod(q(0, 0.11, 0), q(0, 0.369, 0), 0.098 * size, 0xffb246, 9, 11)
  for (let i = 0; i < 4; i++) {
    let a = cos(i * 1.57) * 0.127,
      d = sin(i * 1.57) * 0.127
    s.rod(q(a, 0.088, d), q(a, 0.379, d), 0.014 * size, iron)
  }
  s.rod(q(0, 0.37, 0), q(0, 0.439, 0), [0.16 * size, 0.045 * size], brass, 0, 11)
  s.tube(
    [q(-0.115, 0.435, 0), q(-0.123, 0.559, 0), q(0, 0.659, 0), q(0.123, 0.56, 0), q(0.115, 0.435, 0)],
    0.012 * size,
    iron,
  )
}
export function camp() {
  const s = new Shape()
  const x = -3.8,
    z = -1.7
  for (const side of [-1, 1]) {
    const a = x + 1.38 * side
    const c = 0xc58e56
    s.plane([a, -0.1, z + 1.39], [a, -0.1, z - 1.27], [x, 2.02, z - 1.27], [x, 2.02, z + 1.39], c, 8)
    s.plane(
      [a, 0, z + 1.377],
      [x + side * 0.687, 0, z + 1.377],
      [x, 2, z + 1.377],
      [x, 2, z + 1.377],
      c,
      8,
    )
    s.rod([x + 1.87 * side, -0.02, z + 1.9], [x, 2.014, z + 1.35], 0.009, 0xcaa879)
    s.rod([x + 1.87 * side, -0.02, z + 1.9], [x + 1.87 * side, 0.214, z + 1.9], 0.034, iron)
    s.rod([a, -0.06, z + 1.381], [x, 2.036, z + 1.381], 0.048, wood, 1)
  }
  s.box([x, 0.01, z], [2.61, 0.087, 2.63], 0x31291f)
  s.box([x + 0.22, 0.129, z + 0.15], [0.95, 0.18, 1.91], 0x4b5746, 8)
  s.box([x - 0.84, 0.236, z + 1.629], [0.69, 0.47, 0.574], wood, 1)
  lantern(s, x - 0.84, 0.47, z + 1.62)
  s.rod([-2.31, -0.21, -2.07], [-2.44, 0.64, -2.93], [0.38, 0.341], wood, 1, 11)
  return s.geo()
}
function shelter(s) {
  const rng = random(971)
  const timber = 0xd4b080
  const height = (x) => 3.66 - 0.55 * Math.abs(x)
  for (const { x, z, r } of roofPosts) {
    const side = Math.sign(x),
      end = Math.sign(z)
    s.tube(
      [
        [x, -0.13, z],
        [x + 0.023 * side, 1.35, z],
        [x, 2.75, z],
      ],
      [r * 1.28, r, r * 0.91],
      timber,
      1,
      10,
      true,
      0.092,
    )
    s.rod([x, 2.06, z], [x, 2.61, z - 0.53 * end], 0.047, timber, 1)
    s.rod([x, 2.22, z], [x - 0.52 * side, 2.73, z], 0.048, timber, 1)
    for (const y of [0.28, 2.45]) {
      for (let i = 0; i < 4; i++)
        s.rod(
          [x, y + 0.026 * i, z],
          [x, y + 0.026 * i + 0.023, z],
          y < 1 ? 0.113 : 0.094,
          0xcdad80,
          10,
          10,
        )
    }
  }
  for (const side of [-1, 1]) {
    s.rod([1.43 * side, 2.63, -1.58], [1.43 * side, 2.63, 1.58], 0.086, timber, 1, 10)
    const z = side * 1.25
    s.rod([-1.61, 2.718, z], [1.61, 2.718, z], 0.074, timber, 1, 10)
    s.rod([0, 2.72, z], [0, 3.57, z], 0.052, timber, 1, 8)
    for (let j = -2; j <= 2; j++) {
      let k = j * 0.622
      s.rod([0, 3.56, k], [1.82 * side, 2.56, k], 0.062, timber, 1, 8)
    }
    for (let j = 0; j < 5; j++) {
      const x = 0.21 + j * 0.354
      s.rod([side * x, height(x) - 0.038, -1.59], [side * x, height(x) - 0.038, 1.59], 0.041, timber, 1)
      const stagger = j % 2 ? 0.123 : 0
      for (let k = 0; k < 14; k++) {
        const z = -1.64 + k * 0.245
        const start = Math.max(-1.64, z - stagger)
        const end = Math.min(1.64, z + 0.245 - stagger)
        if (end <= start) continue
        const shade = [0x847059, 0x6f6255, 0x806854, 0x918271][Math.floor(rng() * 4)]
        s.box(
          [side * x, height(x) + 0.053, (start + end) / 2],
          [0.507 + rng() * 0.035, 0.054, end - start + 0.003],
          shade,
          1,
          [0, rng() * 0.024, -side * (0.45 + 0.025 * rng())],
        )
      }
    }
  }
  s.rod([0, 3.733, -1.79], [0, 3.733, 1.79], 0.096, timber, 1, 10)
}
export function upgrade(i) {
  const s = new Shape()
  if (i === 3) shelter(s)
  if (i === 1) {
    for (let j = 0; j < 4; j++)
      s.rod(
        [-2.32 + 1.39 * (j % 2), 0, 1.61 + Math.floor(j / 2) * 0.83],
        [-2.32 + 1.39 * (j % 2), 1.08, 1.61 + Math.floor(j / 2) * 0.83],
        0.066,
        wood,
        1,
      )
    for (let j = 0; j < 10; j++) {
      let y = 0.122 + Math.floor(j / 4) * 0.243,
        z = 1.7 + (j % 4) * 0.212
      s.rod([-2.35, y, z], [-0.91, y, z], 0.126, wood, 1, 9)
    }
  }
  if (i === 2)
    for (let j = 0; j < 8; j++) {
      const a = (j * TAU) / 8,
        x = 7.3 * cos(a),
        z = 7.3 * sin(a)
      s.rod([x, -1.5, z], [x, 1.16, z], 0.091, wood, 1)
      lantern(s, x, 1.164, z)
    }
  return s.geo()
}
export function bundle(cache) {
  const s = new Shape()
  for (let i = 0; i < 3; i++) {
    const y = i === 2 ? 0.294 : 0.134,
      z = i === 2 ? 0 : i ? 0.103 : -0.103
    s.rod([-0.54, y, z], [0.49 + i * 0.054, y, z + 0.063], 0.111, 0xefcc98, 1, 9)
  }
  for (let x of [-0.25, 0.25])
    s.tube(
      [
        [x, 0.053, -0.223],
        [x, 0.217, -0.24],
        [x, 0.418, -0.06],
        [x, 0.418, 0.11],
        [x, 0.177, 0.273],
        [x, 0.038, 0.269],
      ],
      0.034,
      0xe0af61,
      10,
      5,
    )
  if (cache) lantern(s, 0, 0.434, 0, 1.24)
  return s.geo()
}
export function ruin(kind) {
  const s = new Shape(),
    r = random(1583 + kind)
  if (kind % 3 === 0) {
    for (let i = 0; i < 5; i++) {
      let x = -2.73 + i * 1.37,
        y = 3.2 + r() * 1.2
      s.rod([x, -2, -1.7], [x - 0.21, y, -1.7], 0.13, wood, 1)
      if (i < 4)
        for (let j = 0; j < 9; j++)
          if (r() > 0.26)
            s.box([x + 0.6, j * 0.351, -1.76], [1.5, 0.33, 0.13], wood, 1, [0.0, 0.06, r() * 0.14])
    }
    for (let j = 0; j < 10; j++)
      s.box(
        [-3 + j * 0.64, 3.6 + 0.086 * j, -1.57],
        [0.622, 0.166, 3.41 + r()],
        0x75624e,
        1,
        [0.25, 0, 0.14],
      )
  } else if (kind % 3 === 1) {
    for (let i of [-1, 1]) {
      s.rod([i * 1.7, -3, 0], [i * 1.7, 4.2, 0], 0.24, wood, 1)
      s.rod([i * 1.7, 2, 0], [i * 0.284, 3.61, 0], 0.12, wood, 1)
    }
    s.rod([-2.86, 3.89, 0], [2.86, 3.89, 0], 0.24, wood, 1)
    for (let j = -2; j <= 2; j++) {
      s.rod([j * 0.31, 3.77, 0], [j * 0.31, 2.96 + 0.11 * j, 0], 0.018, wood)
      s.ball([j * 0.31, 2.92 + 0.11 * j, 0], [0.081, 0.19, 0.075], 0xd1bda0, 8)
    }
  } else {
    for (let j = 0; j < 7; j++) {
      const x = cos((TAU * j) / 7) * 3.25,
        z = sin((TAU * j) / 7) * 3.25
      s.tube(
        [
          [x, -1.1, z],
          [x, 0.74, z],
          [x + 0.23, 1.78 + r() * 1.6, z + 0.12],
        ],
        [0.35, 0.3, 0.173],
        0xa6a69c,
        1,
        10,
        true,
        0.28,
      )
    }
  }
  return s.geo()
}
export function monster(type) {
  const s = new Shape()
  const bone = 0xcfb691,
    skin = type ? 0x393231 : 0x30272a
  s.ball([0, 0.05, -0.184], [0.348, 0.472, 0.558], skin, 8, 14, 0.115)
  s.tube(
    [
      [0, -0.293, -0.418],
      [0, 0.09, -0.32],
      [0, 0.34, 0.176],
      [0, 0.288, 0.61],
    ],
    [0.136, 0.241, 0.204, 0.154],
    skin,
    8,
    10,
    false,
    0.26,
  )
  if (!type) {
    for (let j = 0; j < 9; j++) {
      s.rod(
        [0, 0.21 - j * 0.038, -0.226 - j * 0.047],
        [sin(j * 1.371) * 0.213, 0.894 - j * 0.048, -0.77 - j * 0.112],
        [0.076, 0.006],
        0x5f4f41,
        8,
        6,
      )
    }
    s.ball([0, 0.117, 0.062], [0.434, 0.394, 0.342], 0x352828, 8, 12, 0.133)
  } else s.ball([0, 0.236, -0.561], [0.56, 0.61, 0.841], 0x62463d, 8, 11, 0.178)
  for (let d of [-1, 1]) {
    for (let j = 0; j < 6; j++)
      s.tube(
        [
          [d * 0.048, 0.414 - j * 0.083, -0.281],
          [d * 0.438, 0.293 - j * 0.079, -0.14],
          [d * (0.33 - j * 0.011), 0.139 - j * 0.09, 0.185],
          [d * 0.086, 0.068 - j * 0.092, 0.315],
        ],
        [0.033, 0.045, 0.029, 0.004],
        0x967964,
        8,
        6,
      )
    for (let j = 0; j < 7; j++) {
      const z = 0.321 + j * 0.036
      s.tube(
        [
          [d * 0.164, 0.32, z],
          [d * 0.292, 0.15, z],
          [d * (0.31 + j * 0.02), -0.41 - j * 0.074, z - 0.15],
          [d * 0.32, -0.79 - j * 0.062, z - 0.37],
        ],
        [0.064, 0.039, 0.024, 0.002],
        skin,
        8,
        5,
      )
    }
  }
  const head = new Shape()
  head.ball([0, 0, 0], [0.235, 0.354, 0.271], bone, 8, 18, 0.046)
  head.ball([0, -0.12, 0.169], [0.19, 0.304, 0.128], 0x180f0c, 0, 13, 0.095)
  for (const d of [-1, 1]) {
    head.ball([d * 0.128, 0.057, 0.199], [0.113, 0.108, 0.069], 0x130f11, 0, 10)
    head.ball([d * 0.119, 0.049, 0.264], [0.028, 0.032, 0.017], 0xffcd89, 9, 8)
    if (type) head.ball([d * 0.078, 0.141, 0.255], [0.02, 0.018, 0.012], 0xff8033, 9, 7)
    head.tube(
      [
        [d * 0.162, 0.202, 0.061],
        [d * 0.193, 0.013, 0.14],
        [d * 0.169, -0.21, 0.216],
        [d * 0.089, -0.513, 0.257],
      ],
      [0.072, 0.061, 0.051, 0.013],
      bone,
      8,
      9,
    )
    for (let j = 0; j < 6; j++) {
      head.rod(
        [d * 0.139, -0.083 - 0.052 * j, 0.277],
        [d * 0.021, -0.136 - 0.049 * j, 0.271],
        [0.022, 0.002],
        0xe3dcc1,
        8,
        5,
      )
    }
  }
  const leg = new Shape()
  leg.tube(
    [
      [0, 0, 0],
      [0.044, 0.11, 0.034],
      [0.069, 0.22, 0.025],
      [0.054, 0.38, -0.01],
      [-0.01, 0.68, -0.048],
      [-0.01, 0.902, -0.03],
      [0, 1, 0],
    ],
    [0.098, 0.118, 0.102, 0.069, 0.043, 0.051, 0.068],
    0x49342e,
    8,
    11,
    true,
    0.149,
  )
  for (let j = 0; j < 6; j++) {
    let z = sin(j * 2) * 0.044
    leg.tube(
      [
        [0.061, 0.09, z],
        [0.114, 0.33, z],
        [0.054, 0.46, z],
        [0.015, 0.789, z - 0.053],
      ],
      [0.012, 0.021, 0.014, 0.006],
      0x927763,
      8,
      5,
    )
    if (j < 3)
      leg.rod(
        [0.033, 0.14 + j * 0.074, z],
        [0.23 - j * 0.041, 0.17 + j * 0.124, z + 0.025],
        [0.044, 0.002],
        0xa38f77,
        8,
        7,
      )
  }
  leg.rod([0.024, 0.1, 0.035], [0.039, 0.882, 0.039], [0.018, 0.006], 0xb49a75, 8, 5)
  leg.ball([0, 0.991, 0], [0.073, 0.072, 0.071], 0x6d5b43, 8, 8, 0.1)
  const foot = new Shape()
  for (let j = -2; j < 3; j++)
    foot.tube(
      [
        [0, 0.29, -0.048],
        [j * 0.041, 0.115, 0.02],
        [j * 0.087, 0.018, 0.114],
        [j * 0.119, 0.01, 0.297 - 0.039 * Math.abs(j)],
      ],
      [0.036, 0.03, 0.017, 0.002],
      0xb59971,
      8,
      5,
    )
  return [s.geo(), head.geo(), leg.geo(), foot.geo()]
}
