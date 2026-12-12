import * as T from 'three'
import { cos, sin, TAU } from './world.js'
export function relief(file = MEDIA.relief) {
  const tree = file === MEDIA.arbor
  const bytes = Uint8Array.from(atob(file.split(',')[1]), (c) => c.charCodeAt(0))
  let i = 0
  const buf = bytes.buffer,
    view = new DataView(buf),
    geo = {}
  while (i < bytes.length) {
    const key = String.fromCharCode(...bytes.subarray(i, i + 12)).replaceAll('\0', '')
    const count = view.getUint32(i + 12, true),
      size = view.getUint32(i + 16, true)
    const mesh = new T.BufferGeometry()
    const pos = new Float32Array(count * 3),
      nor = new Int8Array(count * 3),
      uv = new Uint16Array(count * 2),
      pig = new Float32Array(count * 4)
    i += 20
    for (let j = 0; j < count; j++, i += 16) {
      for (let a = 0; a < 3; a++) {
        pos[j * 3 + a] = view.getInt16(i + a * 2, true) / (tree ? 1500 : 10000)
        nor[j * 3 + a] = view.getInt8(i + 6 + a)
        pig[j * 4 + a] = 1
      }
      uv[2 * j] = view.getUint16(i + 10, true)
      uv[j * 2 + 1] = view.getUint16(i + 12, true)
      pig[j * 4 + 3] = key === 'asset3' ? 16 : view.getUint16(i + 14, true)
    }
    mesh.setAttribute('position', new T.BufferAttribute(pos, 3))
    mesh.setAttribute('normal', new T.BufferAttribute(nor, 3, true))
    mesh.setAttribute(
      'uv',
      tree
        ? new T.BufferAttribute(
            Float32Array.from(uv, (x) => x / 8192),
            2,
          )
        : new T.BufferAttribute(uv, 2, true),
    )
    mesh.setAttribute('pig', new T.BufferAttribute(pig, 4))
    mesh.setIndex(new T.BufferAttribute(new Uint16Array(buf, i, size), 1))
    geo[key] = mesh
    i += size * 2
  }
  return geo
}
export function contacts(small) {
  const c = document.createElement('canvas'),
    dim = small ? 1024 : 2048
  c.width = c.height = dim
  const ctx = c.getContext('2d')
  const tex = new T.CanvasTexture(c)
  tex.flipY = false
  const shade = document.createElement('canvas')
  shade.width = shade.height = 64
  const q = shade.getContext('2d'),
    grad = q.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, '#000')
  grad.addColorStop(0.41, '#000b')
  grad.addColorStop(0.72, '#0003')
  grad.addColorStop(1, '#0000')
  q.fillStyle = grad
  q.fillRect(0, 0, 64, 64)
  function spot(x, z, w, h, alpha, angle = 0) {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(-angle)
    ctx.globalAlpha = alpha
    ctx.drawImage(shade, -w, -h, 2 * w, 2 * h)
    ctx.restore()
  }
  let last
  return {
    tex,
    paint(w) {
      if (w === last) return
      ctx.setTransform(dim / 206, 0, 0, dim / 206, dim / 2, dim / 2)
      ctx.fillStyle = 'white'
      ctx.fillRect(-103, -103, 206, 206)
      for (let { x, z, scale: s } of w.trees) {
        spot(x, z, s * 1.59, s * 1.59, 0.864)
        spot(x - 0.74 * s, z + 2.23 * s, s * 0.61, s * 4.3, 0.34, -0.328)
      }
      for (let { x, z, scale: s, angle: a } of w.stones) spot(x, z, s * 1.33, s * 1.46, 0.862, a)
      for (let o of w.bushes) spot(o.x, o.z, o.scale * 0.478, o.scale * 0.478, 0.45)
      for (let o of w.logs) spot(o.x, o.z, 0.84, 0.46, 0.47, o.a)
      for (let o of w.remains)
        spot(
          o.x,
          o.z,
          o.s * (o.id === 'asset0' ? 2.27 : 0.86),
          o.s * (o.id === 'asset0' ? 0.41 : 1.12),
          0.78,
          o.a,
        )
      spot(0, 0, 1.48, 1.48, 0.96)
      spot(2.32, 1.4, 1.45, 1.21, 0.96)
      spot(-3.8, -1.7, 2.2, 2.2, 0.87)
      for (let j = 0; j < 19; j++) {
        let a = (TAU * j) / 19
        spot(0.89 * cos(a), 0.89 * sin(a), 0.58, 0.396, 0.86, a)
      }
      ctx.globalCompositeOperation = 'multiply'
      q.globalCompositeOperation = 'source-in'
      q.fillStyle = '#f00'
      q.fillRect(0, 0, 64, 64)
      const cast = (x, z, r, reach, strength) => {
        let a = Math.atan2(z, x)
        for (let i = 0; i < 6; i++) {
          let t = i / 5
          spot(
            x + reach * t * cos(a),
            z + reach * t * sin(a),
            r + 0.68,
            r * (1 + 0.78 * t),
            strength * (1 - 0.8 * t),
            -a,
          )
        }
      }
      cast(2.32, 1.4, 0.69, 3.1, 0.83)
      cast(-3.8, -1.7, 1.96, 7, 0.9)
      cast(-2.42, -2.91, 0.48, 2.6, 0.88)
      for (let o of w.trees) if (Math.hypot(o.x, o.z) < 17) cast(o.x, o.z, o.r + 0.44, 5.34, 0.79)
      for (let o of w.stones)
        if (o.scale > 0.21 && Math.hypot(o.x, o.z) < 13)
          cast(o.x, o.z, o.scale * 0.66, o.scale * 1.789, 0.45)
      ctx.globalCompositeOperation = 'source-over'
      q.clearRect(0, 0, 64, 64)
      q.globalCompositeOperation = 'source-over'
      q.fillStyle = grad
      q.fillRect(0, 0, 64, 64)
      tex.needsUpdate = true
      last = w
    },
  }
}
