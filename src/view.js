import { shadowMap } from './shadow.js'
import { relief, contacts } from './scans.js'
import * as T from 'three'
import { lighting } from './light.js'
import { tree, plant, vec, woodlandFloor } from './shape.js'
import { pit, camp, bundle, upgrade, ruin, monster } from './camp.js'
import { campfire, weatherfx } from './fire.js'
import { air } from './atmos.js'
import { TAU, cos, sin, ground, distance, smooth } from './world.js'
import { fireRadius, weather, duration, fireStrength, rainfall, exposure } from './game.js'
export async function createView(canvas, phone) {
  const render = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    alpha: false,
  })
  const camera = new T.PerspectiveCamera(68, 1, 0.06, 170),
    scene = new T.Scene()
  const { u, world: mat, sky } = await lighting(phone)
  const timber = relief(MEDIA.arbor),
    geo = relief(),
    shadows = contacts(phone)
  u.contact = { value: shadows.tex }
  scene.add(sky, camera)
  function lamp(parent) {
    const o = new T.Group()
    for (let key of ['light0', 'light1', 'light2', 'glass0', 'glass1']) o.add(new T.Mesh(geo[key], mat))
    parent.add(o)
    return o
  }
  const held = lamp(camera),
    station = lamp(scene)
  const stump = fixed(geo.asset1)
  stump.position.set(2.32, -0.151, 1.4)
  stump.scale.set(1.19, 1.83, 1.19)
  station.position.set(2.315, 0.484, 1.389)
  station.rotation.y = 0.54
  u.resolution = { value: 720 }
  const shadow = shadowMap(render, scene, u, mat, phone)
  const fx = campfire(scene, u, phone),
    weatherFx = weatherfx(scene, u, phone)
  const compose = air(render, u, phone)
  const batches = {},
    temp = new T.Object3D()
  function batch(name, geo, n) {
    const mesh = new T.InstancedMesh(geo, mat, n)
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    batches[name] = mesh
  }
  function place(name, x, y, z, s = 1, yaw = 0, tilt = 0, roll = 0, h = s, width = s) {
    const b = batches[name]
    if (b.count === b.instanceMatrix.count) return
    temp.position.set(x, y, z)
    temp.rotation.set(tilt, yaw, roll, 'YXZ')
    temp.scale.set(s, h, width)
    temp.updateMatrix()
    b.setMatrixAt(b.count++, temp.matrix)
  }
  function fixed(geo) {
    const o = new T.Mesh(geo, mat)
    scene.add(o)
    return o
  }
  const land = new T.PlaneGeometry(254, 254, phone ? 194 : 296, phone ? 194 : 296)
  land.rotateX(-Math.PI / 2)
  const pos = land.attributes.position,
    pig = []
  for (let j = 0; j < pos.count; j++) {
    let x = pos.getX(j),
      z = pos.getZ(j)
    pos.setY(j, ground(x, z))
    pig.push(0.97, 0.942, 0.89, 2)
  }
  land.computeVertexNormals()
  land.setAttribute('pig', new T.Float32BufferAttribute(pig, 4))
  fixed(land)
  fixed(pit())
  fixed(relief(MEDIA.fuelmesh).fuel)
  fixed(camp()).layers.enable(1)
  stump.layers.enable(1)
  const ring = new T.Group()
  for (let i = 0; i < 17; i++) {
    let a = (i * TAU) / 17
    let stone = new T.Mesh(geo['stone' + ((i * 5) % 6)], mat)
    stone.position.set(0.865 * cos(a), 0.279 + 0.035 * sin(i * 3), 0.865 * sin(a))
    stone.scale.set(0.19, 0.17 + 0.062 * sin(i), 0.16)
    stone.rotation.y = -a + sin(i) * 0.4
    ring.add(stone)
  }
  scene.add(ring)
  const built = [ring, fixed(upgrade(1)), fixed(upgrade(2)), fixed(upgrade(3))]
  built[3].layers.enable(1)
  const flora = []
  function plants(name, geo, n) {
    batch(name, geo, n)
    flora.push(name)
    batches[name].layers.enable(1)
  }
  for (let i = 0; i < 4; i++) {
    if (i < 2) plants('trunk' + i, timber['fir' + i], 191)
    plants('cedar' + i, tree(i, timber['fir' + (i % 2)]), 230)
    plants('far' + i, tree(i), 460)
    plants('shrub' + i, plant(i), 1380)
    if (i < 3) {
      plants('ruin' + i, ruin(i), 4)
    }
  }
  plants('reeds', woodlandFloor(true), 188)
  plants('caps', woodlandFloor(false), 187)
  for (const [name, g] of Object.entries(geo)) if (!/^(light|glass)/.test(name)) plants(name, g, 375)
  batch('wood', bundle(false), 130)
  batch('cache', bundle(true), 6)
  for (let k of [0, 1]) monster(k).forEach((geo, j) => batch('m' + k + j, geo, j < 2 ? 3 : 48))
  const up = vec(0, 1, 0),
    delta = vec()
  function limb(id, a, b, scale) {
    delta.subVectors(b, a)
    const o = batches[id]
    temp.position.copy(a)
    temp.scale.set(scale, delta.length(), scale)
    temp.quaternion.setFromUnitVectors(up, delta.normalize())
    temp.updateMatrix()
    o.setMatrixAt(o.count++, temp.matrix)
  }
  const strides = new WeakMap()
  function beast(e, p, t) {
    let { x, z, type, pace, wind } = e
    const ahead = Math.atan2(p.x - x, p.z - z)
    let stride = strides.get(e)
    if (!stride || Math.hypot(stride.x - x, stride.z - z) > 2) {
      stride = { x, z, t, angle: ahead, feet: [], vx: 0, vz: 0 }
      strides.set(e, stride)
    }
    const dt = Math.max(0.001, Math.min(0.08, t - stride.t)),
      blend = 1 - Math.exp(-dt * 10)
    stride.vx += ((x - stride.x) / dt - stride.vx) * blend
    stride.vz += ((z - stride.z) / dt - stride.vz) * blend
    const speed = Math.hypot(stride.vx, stride.vz)
    const weight = Math.min(1, speed * 0.79)
    const cycle = pace % Math.PI
    const impact = weight * Math.exp(-cycle * 3.12)
    const pitch = (0.028 - 0.087 * Math.cos(cycle * 2)) * weight + 0.22 * wind + 0.063 * impact
    const sway = 0.105 * sin(pace - 0.52) * weight
    const turn = ahead - stride.angle
    stride.angle += Math.atan2(sin(turn), cos(turn)) * (1 - Math.exp(-5 * dt))
    Object.assign(stride, { x, z, t })
    const a = stride.angle + 0.032 * sin(t * 0.891 + e.phase) + sway * 0.42
    const scale = type ? 1.23 : 1.26,
      id = 'm' + type
    const breath = 0.046 * sin(2.62 * t + e.phase)
    const y =
      ground(x, z) +
      scale *
        ((type ? 0.789 : 1.706) +
          breath +
          0.062 * weight * sin(2 * pace - 0.87) -
          impact * 0.109 -
          wind * 0.64)
    function transform(u, v, w) {
      return vec(
        x + scale * (cos(a) * (u + sway) + sin(a) * w),
        y + scale * v,
        z + scale * (cos(a) * w - sin(a) * (u + sway)),
      )
    }
    const shake = e.wind > 0 ? 0.049 : 0.004
    const recoil = e.recoil || 0
    const bob = pitch - 0.41 * recoil
    place(id + 0, x + sway * cos(a), y, z - sway * sin(a), scale, a, bob, -sway + 0.028 * sin(t * 1.4))
    const head = transform(
      0.092 * sin(t * 1.31),
      0.178 + 0.212 * recoil + 0.055 * cos(t * 2) - 0.094 * impact + shake * sin(t * 38),
      0.624 - 0.252 * recoil + 0.073 * sin(t * 1.33) + 0.52 * wind,
    )
    const tilt = 0.054 + 0.237 * sin(0.72 * t + e.phase) + shake * 2 * cos(t * 39) - sway
    place(id + 1, ...head.toArray(), scale * 1.15, ahead, 0.194 + bob, tilt)
    for (let d of [-1, 1]) {
      const eye = head.clone().add(
        vec(d * 0.136, 0.052, 0.312)
          .multiplyScalar(scale)
          .applyEuler(new T.Euler(0.194 + bob, ahead, tilt, 'YXZ')),
      )
      fx.dot(eye.x, eye.y, eye.z, 0.105 * scale, 1, 0.369, 0.098)
      fx.dot(eye.x, eye.y, eye.z, 0.6 * scale, 0.821, 0.139, 0.009)
      for (let i = 0; i < (type ? 4 : 2); i++) {
        const step = pace + (d === 1 ? Math.PI : 0) + i * 2.936
        const phase = (step / TAU) % 1
        const forward = sin(step) * 0.361
        const hip = transform(0.249 * d, 0.134 - i * 0.162, 0.22 - (type ? 0.21 : 0.62) * i)
        let knee = transform(
          d * (type ? 1.52 : i === 0 ? 1.46 : 0.696),
          type ? 0.866 : i === 0 ? 0.667 : -0.613,
          (type ? 1.25 - i * 0.79 : i ? -0.932 : 0.606) + forward * 0.44,
        )
        const foot = transform(
          d * (type ? 1.882 : i ? 1.06 : 1.71),
          0,
          (type ? 1.733 - i * 1.127 : i ? -1.02 : 1.193) + forward,
        )
        const key = 2 * i + (d === 1 ? 1 : 0)
        const leg = (stride.feet[key] ??= { at: foot.clone(), from: foot.clone(), swing: false })
        const lift = smooth((phase - 0.585) / 0.415)
        if (phase >= 0.585) {
          if (!leg.swing) leg.from.copy(leg.at)
          leg.swing = true
          const lead = 0.686 / Math.max(1, speed)
          foot.x += stride.vx * lead
          foot.z += stride.vz * lead
          leg.at.lerpVectors(leg.from, foot, lift)
        } else {
          leg.swing = false
          if (foot.distanceToSquared(leg.at) > 6.1) leg.at.lerp(foot, blend)
        }
        foot.copy(leg.at)
        const arch = sin(lift * Math.PI) * (0.398 + 0.219 * weight) * (1 - 0.42 * lift)
        foot.y = ground(foot.x, foot.z) + 0.015 + arch
        knee.x += 0.36 * (foot.x - knee.x)
        knee.z += 0.429 * (foot.z - knee.z)
        knee.y += arch * 0.79 - impact * 0.127
        place(id + 3, foot.x, foot.y, foot.z, scale, a + d * 0.43)
        foot.y += 0.255 * scale
        limb(id + 2, hip, knee, scale * 1.42)
        limb(id + 2, knee, foot, scale * 1.18)
      }
    }
  }
  let anchor = vec(0, 0, 1000),
    lastWorld,
    quality = 1,
    draws = 0,
    load = 0
  function grow(p, w) {
    if (lastWorld === w && Math.hypot(p.x - anchor.x, p.z - anchor.z) < 3.45) return
    shadows.paint(w)
    lastWorld = w
    anchor.set(p.x, 0, p.z)
    for (let key of flora) batches[key].count = 0
    for (let o of w.trees) {
      let d = distance(o, p)
      if (d > (phone ? 52 : 72)) continue
      if (d < (phone ? 8 : 13) && o.i !== 3)
        place('asset3', o.x, o.y - 0.01, o.z, o.scale * 1.38, o.angle)
      if (d < (phone ? 14 : 21)) {
        const sx = [1.41, 1.82, 1.41, 1.025][o.i] * o.scale
        const sy = [1.09, 1.79, 0.976, 0.893][o.i] * o.scale
        for (const id of ['trunk' + (o.i % 2), 'cedar' + o.i])
          place(id, o.x, o.y - 0.081 * o.scale, o.z, sx, o.angle, 0, 0, sy, sx)
      } else place('far' + o.i, o.x, o.y, o.z, o.scale, o.angle)
    }
    for (let o of w.bushes) {
      const d = distance(o, p)
      if (d > (phone ? 21 : 33)) continue
      place('shrub' + o.i, o.x, o.y, o.z, o.scale, o.angle)
      if (d < (phone ? 10 : 15)) {
        if (o.y < -0.84 && o.i === 3 && o.angle < 3.19)
          place('reeds', o.x, o.y + 0.058, o.z, 0.81 + o.scale * 0.426, o.angle)
        if (o.i === 1 && o.angle < 1.66)
          place('caps', o.x, o.y + 0.055, o.z, 0.84 + o.scale * 0.33, o.angle)
      }
    }
    for (let j = 0; j < 19; j++) {
      let a = (j * TAU) / 19,
        r = 0.853 + 0.044 * sin(2.05 * j)
      place(
        'stone' + ((j * 5) % 6),
        r * cos(a),
        0.077 + 0.043 * sin(j * 2.47),
        r * sin(a),
        0.178 + 0.036 * cos(j),
        -a + sin(j) * 0.58,
        0.08 * sin(j * 3),
        0.115 * cos(j),
        0.206 + 0.074 * cos(j * 2.54),
        0.166 + 0.023 * sin(j),
      )
    }
    for (let j = 0; j < 12; j++) {
      let a = j * 2.39,
        r = 1.83 + j * 0.226
      place(
        'bough' + (j % 3),
        cos(a) * r,
        ground(cos(a) * r, sin(a) * r) + 0.027,
        sin(a) * r,
        0.61 + 0.21 * sin(j),
        a + 0.57,
      )
    }
    for (let i = 0; i < w.stones.length; i++) {
      let o = w.stones[i],
        d = distance(p, o),
        s = o.scale
      if (d > (phone ? 27 : 44)) continue
      let lod = (d < 9 && s > 0.25) || (d < 17 && s > 0.83) ? 'stone' : 'distant'
      const ax = 0.64 * s * cos(o.angle),
        az = -0.64 * s * sin(o.angle)
      const roll = Math.atan2(ground(o.x + ax, o.z + az) - ground(o.x - ax, o.z - az), 1.28 * s)
      const tilt = -Math.atan2(ground(o.x - az, o.z + ax) - ground(o.x + az, o.z - ax), 1.28 * s)
      place(
        lod + (i % 6),
        o.x,
        ground(o.x, o.z) + s * (-0.063 + 0.052 * cos(i)),
        o.z,
        s * 0.612,
        o.angle,
        tilt + 0.109 * sin(i),
        roll + 0.127 * cos(i * 2),
        s * (0.58 + 0.153 * sin(i)),
        s * 0.514,
      )
    }
    for (let o of w.remains) {
      if (distance(p, o) > (phone ? 18 : 29)) continue
      const { x, z, s, a } = o,
        dx = cos(a) * 1.3 * s,
        dz = -sin(a) * 1.3 * s
      const roll = Math.atan2(ground(x + dx, z + dz) - ground(x - dx, z - dz), 2.6 * s)
      place(
        o.id,
        x,
        ground(x, z) + (o.id === 'bough2' ? 0.05 : o.id === 'asset0' ? -0.047 : -0.118 * s),
        z,
        s,
        a,
        0,
        roll,
      )
    }
    for (let o of w.spots) place('ruin' + (o.i % 3), o.x, o.y, o.z, 1, o.a)
    for (let key of flora) batches[key].instanceMatrix.needsUpdate = true
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight
    const scale =
      Math.min(
        devicePixelRatio || 1,
        phone ? 1.65 : 1.7,
        Math.sqrt((phone ? 805000 : 2260000) / (innerWidth * innerHeight)),
      ) * quality
    render.setPixelRatio(scale)
    render.setSize(innerWidth, innerHeight, false)
    u.resolution.value = canvas.height
  }
  resize()
  window.addEventListener('resize', resize)
  const moving = Object.keys(batches).filter((k) => !flora.includes(k))
  let warm = false
  function draw(sim, t, dt, menu, reduce) {
    const { g, world, spent } = sim
    const portrait = camera.aspect < 0.86
    const p = menu
      ? {
          x: portrait ? -0.4 : -1.35,
          z: portrait ? 5.38 : 5.05,
          yaw: portrait ? 0.056 : -0.065,
          pitch: portrait ? 0.113 : 0.012,
        }
      : g.p
    for (let name of moving) batches[name].count = 0
    const v = reduce ? 0 : g.walkRate
    const bob = menu
      ? 0.006 * sin(t * 0.77)
      : v * 0.052 * sin(g.walk * TAU) + 0.003 * sin(t * 2.3) - (reduce ? 0 : g.tremor * 0.054)
    const py = ground(p.x, p.z) + (menu ? (portrait ? 1.12 : 1.28) : 1.59) + bob
    camera.position.set(p.x, py, p.z)
    camera.rotation.set(
      p.pitch + (menu && !reduce ? 0.006 * sin(t * 0.4) : 0),
      -p.yaw + (menu && !reduce ? 0.011 * sin(0.27 * t) : 0),
      menu || reduce ? 0 : sin(g.walk * Math.PI) * v * 0.013 + g.hurt * 0.016 * sin(t * 31),
      'YXZ',
    )
    camera.fov = menu ? (portrait ? 77 : 58) : portrait ? 78 : 69 + (g.sprinting && !reduce ? 4 : 0)
    camera.updateProjectionMatrix()
    held.visible = !menu
    const hh = Math.tan((camera.fov * Math.PI) / 360)
    const ls = Math.min(camera.aspect, 1)
    held.position.set(
      (0.391 * camera.aspect + 0.013 * sin(g.walk * 3) * v) * hh,
      (-0.559 + 0.017 * cos(g.walk * 6) * v + 0.008 * sin(t * 2.18) + 0.17 * g.flare) * hh,
      -0.55,
    )
    held.scale.setScalar(0.637 * hh * ls)
    if (portrait) held.position.y += 0.021 * hh
    held.rotation.set(
      0.074 - 0.09 * v * cos(g.walk * 3),
      0.52 + 0.038 * sin(t * 2.81) + 0.17 * v * sin(g.walk * 3),
      -0.104 + v * 0.092 * cos(g.walk * 3),
    )
    const sputter = exposure(g) * (0.34 + 0.14 * sin(8.65 * t) + 0.077 * sin(17.6 * t))
    const f = menu ? 0.963 : fireStrength(g) * (1 - sputter)
    const reserve = fireRadius(g)
    u.t.value = t
    u.menu.value = +menu
    u.safe.value = reserve
    u.reserveHeat.value +=
      (f - u.reserveHeat.value) * (menu || !warm || f === 0 ? 1 : 1 - Math.exp(-dt * 6.3))
    u.heat.value =
      f *
      (g.siphon > 0 ? 0.766 : 0.964) *
      (1 + 0.037 * sin(8 * t) + 0.042 * sin(16.62 * t) + 0.052 * sin(3.291 * t))
    u.burst.value = g.feed
    u.flame.value.set(0.088 * cos(t * 7.6), 0.841 + 0.123 * sin(6 * t), 0.07 * sin(t * 8))
    const wx = weather[g.day]
    const daylight = g.dark
      ? 0.42 * smooth((g.elapsed - duration(g) + 6) / 6)
      : (0.42 + 0.58 * smooth(g.elapsed / 5)) * (1 - smooth((g.elapsed - duration(g) + 14) / 14))
    u.day.value = menu ? 0 : daylight
    u.night.value = +g.dark
    u.wet.value = menu ? 0 : rainfall(g)
    u.roof.value = +!!g.built[3]
    u.snow.value = +(!menu && wx === 'Snow')
    u.flash.value = reduce ? 0 : g.skyflash * (0.67 + 0.32 * cos(g.skyflash * 23))
    u.shine.value = menu ? 0 : 0.966 - 0.51 * daylight
    u.wild.value = g.flare
    u.lightDir.value
      .set(
        menu ? (portrait ? 0.216 : 0.36) : 0.33,
        menu ? (portrait ? 0.347 : 0.267) : 0.28 + daylight * 0.44,
        -1,
      )
      .normalize()
    if (!warm) {
      fx.warm()
      warm = true
    }
    fx.reset()
    grow(p, world)
    built.forEach((o, i) => (o.visible = !!g.built[i]))
    shadow(world, p)
    if (menu) {
      const k = smooth((sin(t * 0.88 + 0.46) - 0.115) * 2.46) * (cos(t * 5.72) > 0.987 ? 0.045 : 1)
      const x = portrait ? 2.22 : 4.44,
        z = -6.317
      for (let d of [-1, 1]) {
        fx.dot(x + d * 0.157, 1.47 + 0.019 * sin(t * 2.3), z, 0.076, 1.15 * k, 0.32 * k, 0.047 * k)
        fx.dot(x + d * 0.157, 1.47 + 0.019 * sin(t * 2.3), z, 0.415, 0.54 * k, 0.063 * k, 0)
      }
    } else {
      for (let e of g.enemies) beast(e, p, t)
      if (g.siphon > 0 && g.enemies[g.thief]) {
        const e = g.enemies[g.thief]
        const end = ground(e.x, e.z) + (e.type ? 1.26 : 2.27)
        for (let i = 0; i < 114; i++) {
          let k = (i * 0.317 + t * 0.67) % 1
          let a = 8.1 * k + t * 3.6 + i * 0.033
          let swing = 0.49 * sin(k * Math.PI)
          const x = e.x * k + cos(a) * swing,
            y = 0.87 + (end - 0.87) * k + swing * (sin(a) + 1.4),
            z = e.z * k + sin(a + 0.3) * swing
          fx.dot(x, y, z, 0.019 + 0.032 * (0.5 + 0.5 * sin(i)), 1, 0.45, 0.058)
          if (i % 2 === 0) fx.dot(x, y, z, 0.383, 0.58, 0.072, 0.002)
        }
      }
      if (g.dark) {
        for (let i = 0; i < world.trees.length; i += 8) {
          const o = world.trees[i],
            dist = distance(p, o)
          if (dist > 26 || dist < 10) continue
          let blink =
            smooth((sin(t * 0.71 + i) - 0.52) * 6) * smooth((dist - 10) / 3) * smooth((26 - dist) / 5)
          if (!blink || cos(t * 4.61 + i * 21.9) > 0.995) continue
          let ax = (o.x - p.x) / dist,
            az = (o.z - p.z) / dist
          for (let d of [-1, 1]) {
            const s = (o.r + 0.43) * (i % 3 ? -1 : 1) + 0.107 * d
            let x = o.x + s * az,
              y = o.y + 1.58 + 0.38 * cos(i * 0.32) + 0.042 * sin(t),
              z = o.z - s * ax
            fx.dot(x, y, z, 0.094, 1.36 * blink, 0.37 * blink, 0.03)
            fx.dot(x, y, z, 0.48, 0.784 * blink, 0.092 * blink, 0)
          }
        }
      }
      for (let i = 0; i < world.logs.length; i++) {
        const o = world.logs[i],
          d = distance(p, o)
        if (spent.has(i) || d > (o.cache ? 51 : 28)) continue
        const dx = 0.51 * cos(o.a),
          dz = -0.51 * sin(o.a)
        const slope = Math.atan2(ground(o.x + dx, o.z + dz) - ground(o.x - dx, o.z - dz), 1.02)
        place(o.cache ? 'cache' : 'wood', o.x, o.y - 0.027, o.z, 1, o.a, 0, slope)
        const bright = 0.85 + 0.11 * sin(t * 3 + i)
        let y = o.y + 0.69 + 0.06 * sin(1.97 * t + i)
        if (g.lesson === 2 && i !== 0) continue
        let w = g.lesson === 2 ? 1.8 : o.cache ? 2 : 1
        if (g.lesson === 2)
          for (let j = 0; j < 36; j++) {
            const u = (j * 0.63 + t * 0.46) % 1
            const phase = j * 3.56 + t * 2.19
            fx.dot(
              o.x + 0.22 * cos(phase),
              y + 1.48 * u - 0.34,
              o.z + 0.22 * sin(phase),
              0.041,
              1.31,
              0.63,
              0.13,
            )
          }
        fx.dot(o.x, y, o.z, 0.101 * w, bright, 0.771, 0.29)
        fx.dot(o.x, y, o.z, 1.24 * w, 0.661, 0.312, 0.047)
        for (let j = 1; j < 5; j++)
          fx.dot(
            o.x + 0.23 * cos(j + i + t),
            y + 0.17 * sin(t * 1.8 + j),
            o.z + 0.2 * sin(i + j),
            0.037,
            0.88,
            0.62,
            0.21,
          )
      }
      if (g.feed > 0 && g.dark) {
        const life = 1 - g.feed
        const radius = 1.1 + (reserve + 2.5) * life
        for (let j = 0; j < 123; j++) {
          const angle = j * 2.4
          const x = radius * cos(angle),
            z = radius * sin(angle)
          const y = ground(x, z) + 0.14 + sin(life * 3.14) * (0.52 + 0.38 * sin(j * 8))
          fx.dot(x, y, z, 0.036, g.feed * 1.85, g.feed * 0.72, g.feed * 0.18)
        }
      }
      for (let j = 0; j < 104; j++) {
        let a = (j * TAU) / 104,
          x = reserve * cos(a),
          z = reserve * sin(a)
        fx.dot(x, ground(x, z) + 0.1 + 0.099 * sin(j + t * 2), z, 0.035, 0.729, 0.264, 0.028)
      }
    }
    weatherFx({ ...p, y: py }, t, fx.dot)
    fx.finish(dt, t)
    for (let k of moving) batches[k].instanceMatrix.needsUpdate = true
    compose(scene, camera, g)
    if (dt > 0 && dt < 0.2) {
      draws++
      load += dt
      if (draws >= 78) {
        if (load / draws > 0.031 && quality > 0.7) {
          quality *= 0.828
          resize()
        }
        draws = 0
        load = 0
      }
    }
  }
  return draw
}
