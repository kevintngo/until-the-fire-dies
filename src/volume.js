import * as T from 'three'
import { random } from './world.js'

function field(bytes, x, y, z, wrap) {
  const tex = new T.Data3DTexture(bytes, x, y, z)
  tex.format = T.RedFormat
  tex.type = T.UnsignedByteType
  tex.minFilter = tex.magFilter = T.LinearFilter
  if (wrap) tex.wrapS = tex.wrapT = tex.wrapR = T.RepeatWrapping
  tex.unpackAlignment = 1
  tex.needsUpdate = true
  return { value: tex }
}

export function fireFields() {
  const raw = atob(MEDIA.plume.split(',')[1])
  const data = new Uint8Array(384 * 384 * 72)
  let j = 0
  for (let i = 0; i < raw.length; i++) {
    const v = raw.charCodeAt(i)
    if (v === 255) {
      j += raw.charCodeAt(++i) + 256 * raw.charCodeAt(++i)
    } else data[j++] = v
  }
  if (j !== data.length) throw new Error('Incomplete fire volume')
  const rand = random(4434)
  const micro = Uint8Array.from({ length: 32 ** 3 }, () => rand() * 256)
  return { burn: field(data, 384, 384, 72, false), eddy: field(micro, 32, 32, 32, true) }
}

export const radiance = `
  precision highp sampler3D;
  uniform sampler3D burn,eddy;
  uniform float burst,reserveHeat;
  vec2 tile(float j){return vec2(mod(j,8.),floor(j/8.))*.125;}
  float whirl(vec3 q){return texture(eddy,q/32.).r-.5;}
  vec3 blackbody(float s){
    vec3 red=vec3(1.37,.142,.009);
    vec3 amber=vec3(1.62,.561,.022);
    vec3 honey=vec3(1.68,1.157,.278);
    vec3 white=vec3(1.63,1.51,.932);
    vec3 c=mix(red,amber,smoothstep(.0,.45,s));
    c=mix(c,honey,smoothstep(.39,.79,s));
    return mix(c,white,smoothstep(.74,1.,s));
  }
  vec4 flameIntegral(float depthM,vec3 dir){
    if(reserveHeat<.01)return vec4(0.);
    float size=.32+.82*reserveHeat+.173*burst;
    float width=.656+.343*reserveHeat;
    vec3 ext=vec3(.969*width,1.287*size,.969*width);
    vec3 center=vec3(.0,ext.y+.137,0.);
    vec3 inv=1./dir;
    vec3 a=(center-ext-eye)*inv,b=(center+ext-eye)*inv;
    vec3 nearT=min(a,b),farT=max(a,b);
    float start=max(max(nearT.x,nearT.y),max(0.,nearT.z));
    float end=min(min(farT.x,farT.y),min(depthM,farT.z));
    if(end<=start||start>48.)return vec4(0.);
    float frame=mod(t*24.7,64.);
    vec2 A=tile(floor(frame)),B=tile(mod(floor(frame)+1.,64.));
    float k=fract(frame);
    #ifdef SMALL
      const int layers=26;
    #else
      const int layers=53;
    #endif
    float stepSize=max(mix(.026,.097,smoothstep(5.,19.,start)),(end-start)/float(layers));
    float at=start+stepSize*(.373+.234*random(gl_FragCoord.xy));
    vec4 outflow=vec4(0.);
    float gust=sin(3.28*t)+.48*sin(7.21*t);
    for(int i=0;i<layers;i++){
      if(at>end||outflow.a>.996)break;
      vec3 p=eye+dir*at;
      at+=stepSize;
      float y=(p.y-.27)/size+.27;
      vec2 xz=p.xz/width;
      xz.x+=(.029*gust+.096*wet)*y*y;
      float dist=dot(xz,xz);
      if(dist>.56)continue;
      vec3 q=vec3(xz.x,-xz.y,y);
      vec3 F=q*vec3(5.7,5.7,2.44)-vec3(.59*t,.082*t,4.95*t);
      float W=whirl(F),V=whirl(F.yzx*2.23+vec3(.0,t*1.01,t*.57));
      float small=whirl(F.zxy*4.18+vec3(t*3.,0.,t*.42));
      q.xy+=vec2(W+.216*small,V+.32*W)*(.106+.078*y);
      q.z+=.054*V+.04*small;
      vec3 uv=vec3((q.xy/1.96+.5)*.125,q.z/2.94);
      if(any(lessThan(uv.xy,vec2(.002)))||any(greaterThan(uv.xy,vec2(.123))))continue;
      float v=mix(texture(burn,uv+vec3(A,0.)).r,texture(burn,uv+vec3(B,0.)).r,k);
      float lace=smoothstep(.02,.3,v);
      if(v<.02)continue;
      float flicker=W*.56+V*.37+small*.112;
      float fire=v+flicker*min(1.,v*4.5);
      float envelope=lace*smoothstep(.14,.294,fire);
      float sheet=exp(-19.*abs(fire-.382));
      float opacity=(1.-exp(-stepSize*(2.69+10.07*sheet)*envelope))*smoothstep(-.02,.09,depthM-at+stepSize);
      float temp=clamp(1.33*fire-.114+sheet*.452+.104*small,0.,1.);
      vec3 c=blackbody(temp)*(.81+.19*smoothstep(.178,.55,fire));
      float w=(1.-outflow.a)*opacity;
      outflow+=vec4(c,1.)*w;
      outflow.rgb+=vec3(.83,.21,.047)*stepSize*sheet*envelope*(1.-outflow.a);
    }
    return outflow*smoothstep(.0,.362,reserveHeat);
  }
`
