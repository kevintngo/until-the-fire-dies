import * as T from 'three'
import { random, TAU, sin, cos, clamp, ground } from './world.js'
export function campfire(scene, u, small) {
  const r = random(517)
  const hazeCount = small ? 1800 : 3500
  const array = new Float32Array(hazeCount * 3)
  const style = new Float32Array(hazeCount * 4)
  const shape = new T.BufferGeometry()
  const pos = new T.BufferAttribute(array, 3),
    color = new T.BufferAttribute(style, 4)
  shape.setAttribute('position', pos)
  shape.setAttribute('style', color)
  const glow = new T.Points(
    shape,
    new T.ShaderMaterial({
      uniforms: u,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `
   attribute vec4 style;uniform float resolution;varying vec4 v;
   void main(){
     vec4 p=viewMatrix*vec4(position,1.);
     gl_PointSize=clamp(resolution*style.w/max(.03,-p.z),1.2,476.);
     v=vec4(style.rgb,style.w);
     gl_Position=projectionMatrix*p;
   }`,
      fragmentShader: `
   varying vec4 v;
   void main(){
     vec2 p=gl_PointCoord-.5;
     float d=dot(p,p)*4.;
     float a=exp(-d*6.)*(1.-smoothstep(.7,1.,d));
     if(v.w<.07)a=mix(a,1.-smoothstep(.32,.79,d),.67);
     gl_FragColor=vec4(v.rgb,a);
   }`,
    }),
  )
  glow.frustumCulled = false
  glow.renderOrder = 6
  scene.add(glow)
  let used = 0
  function dot(x, y, z, size, red, green, blue) {
    if (used >= hazeCount) return
    pos.setXYZ(used, x, y, z)
    color.setXYZW(used++, red, green, blue, size)
  }
  const particles = Array.from({ length: small ? 144 : 278 }, () => ({ age: 1, life: 0 }))
  const smoke = new T.Mesh(
    new T.PlaneGeometry(4.2, 6.8),
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      vertexShader: ` varying vec2 st;void main(){st=uv;vec4 p=viewMatrix*vec4(0.,3.7,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `
    varying vec2 st;uniform sampler2D grainTex;uniform float t,heat,wet,roof;
    void main(){
      vec2 p=st*vec2(3.6,5.)+vec2(.0,-t*.96);
      float a=texture2D(grainTex,p/256.).r+.54*texture2D(grainTex,p*2.6/256.).g+.23*texture2D(grainTex,p*6.3/256.).g;
      float x=st.x-.5+st.y*.15+.073*sin(t*1.66-st.y*4.)+a*.06;
      float den=.134+st.y*.22;
      float s=exp(-x*x/(den*den))*(1.-st.y)*smoothstep(.0,.125,st.y);
      float steam=wet*(1.-roof);
      vec3 smoke=mix(vec3(.88,.37,.119),vec3(.19,.211,.22),smoothstep(.0,.37,st.y));
      smoke=mix(smoke,vec3(.62,.677,.68),steam*(1.-smoothstep(.12,.52,st.y)));
      float vapor=steam*(1.-smoothstep(.14,.51,st.y))*.73*smoothstep(.0,.08,heat);
      gl_FragColor=vec4(smoke,(.56*heat+vapor)*s*smoothstep(.43,1.37,a));
    }`,
    }),
  )
  smoke.frustumCulled = false
  smoke.renderOrder = 3
  scene.add(smoke)
  function animate(dt, t, init) {
    const q = u.heat.value,
      b = u.burst.value
    for (let e of particles) {
      e.age += dt
      if (e.age > e.life) {
        let a = r() * TAU,
          d = 0.535 * r(),
          k = 0.21 + r() * 0.816
        e.x = d * cos(a)
        e.z = d * sin(a)
        e.y = 0.27 + r() * 0.31
        e.age = 0
        e.vx = cos(a) * k
        e.vz = sin(a) * k
        e.vy = (r() * 1.7 + 1.21) * q + b * 2.3
        e.life = (0.55 + r() ** 2 * 2.1) * q
        e.k = r()
        e.hot = r()
      }
      const thermal = Math.exp(-(e.x * e.x + e.z * e.z) * 1.34 - e.y * 0.313)
      e.vx += dt * (sin(t * 3 + e.k * 48 + e.y * 2.1) * 1.83 - 1.44 * e.vx - 0.32)
      e.vz += dt * (cos(t * 4.16 + e.k * 36) * 1.61 - e.vz)
      e.vy += dt * (6.6 * thermal * q - 1.14 - 0.68 * e.vy)
      e.x += e.vx * dt
      e.z += e.vz * dt
      e.y += e.vy * dt
      if (e.y < 0.09) {
        e.y = 0.09
        e.vy *= -0.41
      }
      if (init) continue
      const bright =
        clamp(1 - e.age / Math.max(0.001, e.life)) * q * (0.56 + 0.44 * sin(e.k * 34 + t * 6))
      const size = 0.005 + 0.018 * e.k
      dot(e.x, e.y, e.z, size, bright * 2, bright * 0.87, bright * 0.156)
      if (e.hot > 0.39) {
        dot(
          e.x - e.vx * 0.008,
          e.y - e.vy * 0.008,
          e.z - e.vz * 0.008,
          size * 0.71,
          bright * 1.35,
          bright * 0.412,
          bright * 0.084,
        )
      }
      if (e.hot > 0.56) dot(e.x, e.y, e.z, size * 5.31, bright * 0.73, bright * 0.162, 0.012)
    }
  }
  return {
    dot,
    reset() {
      used = 0
    },
    warm() {
      for (let i = 0; i < 80; i++) animate(0.03, -2.4 + 0.03 * i, true)
    },
    finish(dt, t) {
      animate(dt, t, false)
      const f = u.heat.value
      for (let i = 0; i < 4; i++)
        dot(0.14 * cos(t + i), 0.41 + i * 0.19, 0, 3.26 + i * 0.36, 0.329 * f, 0.083 * f, 0.008 * f)
      dot(2.27, 0.664, 1.4, 0.93, 0.73, 0.312, 0.052)
      dot(-4.64, 0.71, -0.08, 1.53, 0.76, 0.3, 0.06)
      shape.setDrawRange(0, used)
      pos.needsUpdate = color.needsUpdate = true
    },
  }
}
export function weatherfx(scene, u, small) {
  const drops = small ? 3400 : 8400,
    geo = new T.BufferGeometry(),
    r = random(811)
  let raw = []
  for (let i = 0; i < drops; i++) {
    const a = r(),
      b = r(),
      c = r()
    raw.push(a, b, c, a, b, c + 1)
  }
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(raw), 3))
  const rain = new T.LineSegments(
    geo,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      vertexShader: `
  uniform float t,wet,flash,roof;varying float a;
  void main(){
    vec3 v=vec3(29.,17.,31.);
    vec3 p=fract(position)*v;
    p=mod(p+vec3(-3.7,-18.-position.x*8.,1.6)*t-cameraPosition,v)-v*.5+cameraPosition;
    float head=floor(position.z);
    p+=vec3(.086,.54,-.054)*head*(.46+position.y);
    vec4 q=viewMatrix*vec4(p,1.);
    a=(.12+.88*head)*wet*(.227+flash*.35)*smoothstep(.66,3.,-q.z);
    if(roof>.5&&abs(p.x)<1.82&&abs(p.z)<1.64&&p.y<3.66-.55*abs(p.x))a=0.;
    gl_Position=projectionMatrix*q;
  }`,
      fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.68,.846,.94,a);}',
    }),
  )
  rain.frustumCulled = false
  rain.renderOrder = 5
  scene.add(rain)
  const splats = Array.from({ length: small ? 61 : 146 }, () => [r() * 12, r() * 12, r()])
  let flakes = Array.from({ length: small ? 846 : 1520 }, () => [r() * 28, r() * 14, r() * 28, r()])
  return (p, t, dot) => {
    rain.visible = u.wet.value > 0.035
    const roof = u.roof.value
    if (rain.visible) {
      if (roof && Math.hypot(p.x, p.z) < 14) {
        for (let i = 0; i < 72; i++) {
          const side = i % 2 === 0 ? 1 : -1
          const k = (i * 0.618) % 1,
            age = (t * (0.75 + 0.23 * k) + i * 0.153) % 1
          const z = 3.22 * (k - 0.5)
          const y = 2.588 - age * age * 3.87
          if (y < 0) continue
          const c = (0.24 + 0.27 * k) * u.wet.value
          dot(side * (1.79 + age * 0.156), y, z, 0.021, c * 0.9, c * 0.95, c)
        }
      }
      for (const [x, z, k] of splats) {
        const age = (t * 2.74 + k * 9.97) % 1
        if (age > 0.438) continue
        let a = p.x + ((x + 24000 - p.x) % 12) - 6,
          b = p.z + ((z + 24000 - p.z) % 12) - 6
        const y = ground(a, b) + 0.024 + age * (0.84 - 1.92 * age),
          c = 0.52 * (1 - 2.2 * age) * u.wet.value
        if (roof && Math.abs(a) < 1.81 && Math.abs(b) < 1.64) continue
        if (a * a + b * b > 1.4) dot(a, y, b, 0.023 + k * 0.016, c * 0.68, c * 0.84, c)
      }
    }
    const snow = u.snow.value
    let i = 0
    for (const [a, b, c, h] of flakes) {
      if (snow < 0.05 && i++ > 152) break
      const x = p.x + ((a + sin(t + h * 46) + t * 0.36 - p.x + 28000) % 28) - 14,
        z = p.z + ((c + cos(t * 0.46 + a) + 28000 - p.z) % 28) - 14
      const y = ((b + 14000 + p.y - ((t * (0.64 + h * 1.13)) % 14)) % 14) - 6
      if (roof && Math.abs(x) < 1.82 && Math.abs(z) < 1.64 && y < 3.66 - 0.55 * Math.abs(x)) continue
      if (snow > 0.05) dot(x, y, z, 0.022 + h * 0.041, 0.65 * snow, 0.81 * snow, 0.91 * snow)
      else dot(x, y, z, 0.018 + h * 0.017, 0.184, 0.226, 0.241)
    }
  }
}
