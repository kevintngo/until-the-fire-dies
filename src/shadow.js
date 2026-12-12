import * as T from 'three'

export function shadowMap(renderer, scene, u, material, phone) {
  const side = phone ? 1024 : 2048
  const radius = phone ? 16 : 23
  const target = new T.WebGLRenderTarget(side, side, {
    depthTexture: new T.DepthTexture(side, side, T.UnsignedIntType),
  })
  const light = new T.OrthographicCamera(-radius, radius, radius, -radius, 0.2, 94)
  const origin = new T.Vector3(0, -1000, 0),
    focus = new T.Vector3()
  const matrix = new T.Matrix4()
  u.shadowTex = { value: target.depthTexture }
  u.shadowMatrix = { value: matrix }
  u.shadowSize = { value: 1 / side }
  const depth = new T.ShaderMaterial({
    side: T.DoubleSide,
    colorWrite: false,
    uniforms: u,
    vertexShader: material.vertexShader,
    fragmentShader: `
    varying vec4 tint;varying vec2 st;
    uniform sampler2D firMap,plantsMap;
    void main(){
      int i=int(tint.w+.5);
      if((i>=4&&i<7)||i==21||i==22){
       vec2 tile=i==5?vec2(0.,1.):i==6?vec2(1.):i==21?vec2(1.,0.):vec2(0.);
       vec3 col=i==4?texture2D(firMap,st).rgb:texture2D(plantsMap,(tile+st)*.5).rgb;
       if(max(col.r,col.g)<.173)discard;
      }
      gl_FragColor=vec4(1.);
    }`,
  })
  light.layers.set(1)
  let key,
    canopy = -1,
    height = -1
  return (world, p) => {
    focus.set(p.x, 0, p.z)
    const dir = u.lightDir.value
    if (
      origin.distanceToSquared(focus) < 22 &&
      key === world &&
      canopy === u.roof.value &&
      Math.abs(height - dir.y) < 0.076
    )
      return
    canopy = u.roof.value
    height = dir.y
    key = world
    origin.copy(focus)
    light.position.copy(origin).addScaledVector(dir, 49)
    light.lookAt(origin)
    light.updateMatrixWorld()
    scene.overrideMaterial = depth
    renderer.setRenderTarget(target)
    renderer.render(scene, light)
    scene.overrideMaterial = null
    renderer.setRenderTarget(null)
    matrix.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
  }
}
