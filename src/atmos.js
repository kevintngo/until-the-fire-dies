import { fireFields, radiance } from './volume.js'
import * as T from 'three'
export function air(render, u, phone) {
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    scene = new T.Scene(),
    plane = new T.Mesh(new T.PlaneGeometry(2, 2))
  plane.frustumCulled = false
  scene.add(plane)
  const frame = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: phone ? 0 : Math.min(4, render.capabilities.maxSamples),
  })
  const mist = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const size = new T.Vector2()
  const uniforms = {
    ...u,
    ...fireFields(),
    image: { value: frame.texture },
    depth: { value: frame.depthTexture },
    light: { value: mist.texture },
    sunUV: { value: new T.Vector3() },
    eye: { value: new T.Vector3() },
    px: { value: new T.Vector2() },
    fireUV: { value: new T.Vector3() },
    hurt: { value: 0 },
    vital: { value: 1 },
    aspect: { value: 1 },
  }
  const common = `
  varying vec2 tc;
  uniform vec3 eye,sunUV,fireUV;
  uniform mat3 basis;
  uniform vec2 slope,px;
  uniform sampler2D image,light,depth,grainTex;
  uniform float t,aspect,day,heat,hurt,wet,snow,menu,flash,vital;
  float range(vec2 uv){float z=texture2D(depth,uv).r;return 10.2/(170.-z*169.94);}
  float n(vec2 p){return texture2D(grainTex,p/256.).b;}
  float random(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711056,.00583715))));}
 `
  function shader(frag) {
    return new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 tc;void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: (phone ? '#define SMALL\n' : '') + common + frag,
    })
  }
  const scatter = shader(`
  void main(){
    vec3 ray=basis*vec3((tc*2.-1.)*slope,-1.);
    float depthM=min(58.,range(tc));
    float jitter=random(gl_FragCoord.xy);
    vec2 toSun=sunUV.xy-tc;
    float shafts=0.;
    vec3 halo=vec3(0.);
    vec2 spread=vec2(.83,.557);
    #ifdef SMALL
    const int samples=7;
    #else
    const int samples=14;
    #endif
    float fog=0.;
    for(int i=0;i<samples;i++){
      float f=(float(i)+jitter)/float(samples);
      vec3 p=eye+ray*depthM*f;
      vec2 q=p.xz*.142+vec2(.122*t,.3*p.y);
      float density=n(q)*.7+.3*n(q*3.27+vec2(0.,t*.104));
      fog+=smoothstep(.26,.78,density)*exp(-max(0.,p.y+1.)*.264);
      vec2 at=tc+toSun*f*.88;
      shafts+=smoothstep(.998,.99997,texture2D(depth,at).r)*(1.-f);
      vec3 c=texture2D(image,tc+spread*px*(1.+17.*f)).rgb;
      halo+=c*c*smoothstep(.5,.96,max(max(c.r,c.g),c.b));
      spread=mat2(-.737,.675,-.675,-.737)*spread;
    }
    float inv=1./float(samples);
    float sun=shafts*inv*sunUV.z*exp(-length(toSun*vec2(aspect,1.))*2.9);
    vec3 god=mix(vec3(.32,.72,1.1),vec3(.94,.84,.56),day)*sun;
    float haze=1.-exp(-inv*fog*depthM*.087);
    gl_FragColor=vec4(god+halo*inv*.715,haze);
  }`)
  const grade = shader(
    radiance +
      `
  void main(){
    vec2 q=tc-.5;
    vec4 scatter=texture2D(light,tc);
    float d=range(tc);
    vec3 ray=basis*vec3((tc*2.-1.)*slope,-1.);
    vec4 hot=flameIntegral(d,ray);
    vec2 shiver=tc-fireUV.xy;
    float rel=shiver.y*fireUV.z;
    float distortion=exp(-abs(shiver.x)*aspect*abs(fireUV.z)*4.)*smoothstep(.05,.73,rel)*(1.-smoothstep(.82,1.95,rel))*step(fireUV.z,d)*step(0.,fireUV.z)*heat;
    vec2 flow=tc*vec2(57.,26.)-vec2(.3,5.)*t;
    vec3 c=texture2D(image,tc+(.004*distortion)*(vec2(n(flow),n(flow*1.64))-.5)).rgb;
    if(d<.95){
      vec3 softened=vec3(0.);
      for(int i=0;i<6;i++){
        float a=float(i)*1.047;
        softened+=texture2D(image,tc+px*vec2(cos(a),sin(a))*1.613).rgb;
      }
      c=mix(c,softened/6.,.61*(1.-smoothstep(.62,.95,d)));
    }
    #ifndef SMALL
    if(d<18.&&d>1.){
      float occlusion=0.;
      float a=random(gl_FragCoord.xy)*6.283;
      vec2 dir=vec2(cos(a),sin(a));
      for(int i=1;i<=8;i++){
        float k=float(i)*.125;
        float delta=d-range(tc+dir*vec2(1./aspect,1.)*k*.169/d);
        occlusion+=smoothstep(.023,.148,delta)*(1.-smoothstep(.204,.612,delta));
        dir=mat2(-.737,.675,-.675,-.737)*dir;
      }
      c*=1.-.083*occlusion;
    }
    #endif
    float veil=scatter.w;
    vec3 mist=mix(vec3(.267,.402,.438),vec3(.659,.699,.653),day);
    c=mix(c,mist,veil*(.72+wet*.23)*smoothstep(1.3,6.5,d));
    c=c*(1.-.91*hot.a)+hot.rgb;
    c+=scatter.rgb*.612;
    vec2 f=(fireUV.xy-tc)*vec2(aspect,1.);
    float r=length(f);
    float halo=exp(-r*max(2.,fireUV.z)*1.83)*heat*step(.05,fireUV.z);
    c+=vec3(.49,.149,.022)*halo*smoothstep(.14,1.,d/max(.01,fireUV.z));
    c=(c-.034)*1.06;
    c=mix(c,vec3(1.,.898,.731),smoothstep(.89,1.6,c.r)*.12);
    c=max(c,vec3(0.));
    c=c/(.984+.171*c*c);
    c+=vec3(.006,.013,.018);
    c*=1.-.79*dot(q,q);
    c+=vec3(.63,.038,.016)*min(1.,dot(q,q)*2.46)*(hurt+.079*(1.-vital));
    c+=(random(gl_FragCoord.xy+fract(t*.67))-.5)*.026;
    gl_FragColor=vec4(c,1.);
  }`,
  )
  function pass(m, target) {
    plane.material = m
    render.setRenderTarget(target)
    render.render(scene, flat)
  }
  return (w, camera, g) => {
    render.getDrawingBufferSize(size)
    frame.setSize(size.x, size.y)
    const factor = phone ? 4 : 3
    mist.setSize(Math.ceil(size.x / factor), Math.ceil(size.y / factor))
    uniforms.px.value.set(1 / size.x, 1 / size.y)
    uniforms.aspect.value = camera.aspect
    camera.updateMatrixWorld()
    u.basis.value.setFromMatrix4(camera.matrixWorld)
    u.front.value.set(0, 0, -1).applyQuaternion(camera.quaternion)
    let h = Math.tan((camera.fov * Math.PI) / 360)
    u.slope.value.set(h * camera.aspect, h)
    let sun = uniforms.sunUV.value.copy(u.lightDir.value).transformDirection(camera.matrixWorldInverse)
    sun.set(
      0.5 + (sun.x * 0.5) / Math.max(0.01, -sun.z) / h / camera.aspect,
      0.5 + (sun.y * 0.5) / Math.max(0.01, -sun.z) / h,
      Math.max(0, -sun.z),
    )
    const lamp = uniforms.fireUV.value.copy(u.flame.value).applyMatrix4(camera.matrixWorldInverse)
    const distance = -lamp.z
    lamp.applyMatrix4(camera.projectionMatrix).multiplyScalar(0.5).addScalar(0.5)
    lamp.z = distance
    uniforms.eye.value.copy(camera.position)
    uniforms.hurt.value = g.hurt / 1.56
    uniforms.vital.value = g.health / 3
    render.setRenderTarget(frame)
    render.render(w, camera)
    pass(scatter, mist)
    pass(grade, null)
  }
}
