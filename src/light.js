import * as T from 'three'
import { vec } from './shape.js'
import { random } from './world.js'
const noise = `
uniform sampler2D grainTex;
float n(vec2 p){return texture2D(grainTex,p*.00390625).r;}
float fb(vec2 p){return .554*n(p)+.267*n(p*2.164)+.129*n(p*4.309)+.05*n(p*9.82);}
float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
`
const shared =
  noise +
  `
uniform float t,day,flash,wet,snow,heat,burst,wild,shine,safe,menu,night,roof;
uniform vec3 flame,lightDir,front;
uniform mat3 basis;
uniform vec2 slope;
vec3 mistColor(vec3 ray){
 float direct=max(dot(ray,lightDir),0.);
 vec3 fog=mix(vec3(.127,.245,.313),vec3(.47,.594,.617),day);
 fog+=vec3(.124,.218,.236)*pow(direct,6.);
 fog+=day*vec3(.36,.248,.129)*pow(direct,18.);
 fog*=1.-.19*wet;
 return fog+flash*vec3(.46,.52,.613)+snow*.062;
}
`
export async function lighting(phone) {
  const maps = {}
  await Promise.all(
    [
      'pine',
      'pineN',
      'rock',
      'rockN',
      'loam',
      'loamN',
      'fallen',
      'floor',
      'moss',
      'fir',
      'plants',
      'char',
      'moon',
      'hide',
    ].map(async (name) => {
      let tex = await new T.TextureLoader().loadAsync(MEDIA[name])
      if (phone && tex.image.width > 2400) {
        const slab = document.createElement('canvas')
        slab.height = slab.width = name === 'rock' || name === 'pine' ? 2048 : 1536
        slab.getContext('2d').drawImage(tex.image, 0, 0, slab.width, slab.height)
        tex.image = slab
      }
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      tex.anisotropy = phone ? 1 : 4
      maps[name + 'Map'] = { value: tex }
    }),
  )
  const rand = random(438)
  const tex = new T.DataTexture(
    Uint8Array.from({ length: 256 * 256 * 4 }, () => rand() * 255),
    256,
    256,
  )
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  const u = {
    ...maps,
    grainTex: { value: tex },
    flame: { value: vec(0, 0.8, 0) },
    lightDir: { value: vec(0.492, 0.29, -1).normalize() },
    front: { value: vec() },
    basis: { value: new T.Matrix3() },
    slope: { value: new T.Vector2() },
  }
  for (let key of [
    't',
    'day',
    'flash',
    'wet',
    'roof',
    'snow',
    'heat',
    'reserveHeat',
    'burst',
    'wild',
    'shine',
    'safe',
    'menu',
    'night',
  ])
    u[key] = { value: 0 }
  const world = new T.ShaderMaterial({
    uniforms: u,
    side: T.DoubleSide,
    vertexShader: `
   attribute vec4 pig;
   uniform float t,wet;
   varying vec3 P,N,local; varying vec4 tint; varying vec2 st;
   float heightAt(vec2 p){
     float d=length(p);
     return smoothstep(3.1,12.1,d)*(.87*sin(dot(p,vec2(.181,.073)))+.64*cos(dot(p,vec2(-.031,.211)))+.24*sin(dot(p,vec2(.51,.33)))+.135*cos(dot(p,vec2(-.27,.68)))+1.57*sin(dot(p,vec2(.128,.11))))+smoothstep(57.,103.,d)*(8.+3.8*sin(p.y*.12)+6.8*cos(p.x*.116))+13.*smoothstep(91.,116.,d);
   }
   void main(){
     vec4 pt=vec4(position,1.);
     vec3 norm=normal;
     #ifdef USE_INSTANCING
      pt=instanceMatrix*pt;
      mat3 tr=mat3(instanceMatrix);
      norm=tr*(norm/vec3(dot(tr[0],tr[0]),dot(tr[1],tr[1]),dot(tr[2],tr[2])));
      if(pig.w>14.5&&pig.w<16.5){
        pt.y+=heightAt(pt.xz)-instanceMatrix[3].y-.024;
      }
     #endif
     vec3 p=(modelMatrix*pt).xyz;
     if((pig.w>3.5 && pig.w<6.5)||pig.w==21.||pig.w==22.){
       float wind=sin(t*1.72+p.z*.37)+.58*sin(t*2.51+p.x*1.33);
       p.x+=uv.y*wind*(.039+.091*wet);p.z+=uv.y*.027*wind;
     }
     local=position;P=p;N=normalize(mat3(modelMatrix)*norm);tint=pig;st=uv;
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
    fragmentShader:
      shared +
      `
   varying vec3 P,N,local; varying vec4 tint; varying vec2 st;
   uniform sampler2D rockMap,rockNMap,pineNMap,loamMap,loamNMap,fallenMap,contact;
   uniform sampler2D pineMap,floorMap,mossMap,firMap,plantsMap,charMap,hideMap;
   uniform sampler2D shadowTex;
   uniform mat4 shadowMatrix;
   uniform float shadowSize;
   float shadow(vec3 world,vec3 worldN){
     vec3 p=(shadowMatrix*vec4(world+.044*worldN,1.)).xyz*.5+.5;
     float edge=max(abs(p.x-.5),abs(p.y-.5));
     if(edge>.5)return 1.;
     float z=p.z-.00045;
     float visibility=0.;
     vec2 v=vec2(.76,.46);
     for(int k=0;k<5;k++){
       visibility+=step(z,texture2D(shadowTex,p.xy+v*shadowSize*1.26).r);
       v=mat2(.309,.951,-.951,.309)*v;
     }
     return mix(.17+.166*visibility,1.,smoothstep(.40,.50,edge));
   }
   vec3 surface(vec3 normal, vec2 uv,vec3 sampled,float strength){
     vec3 px=dFdx(P),py=dFdy(P);
     vec2 dx=dFdx(uv),dy=dFdy(uv);
     vec3 a=cross(py,normal),b=cross(normal,px);
     vec3 T=a*dx.x+b*dy.x,B=a*dx.y+b*dy.y;
     float f=inversesqrt(max(1.e-17,max(dot(T,T),dot(B,B))));
     vec3 delta=sampled*2.-1.;
     return normalize(normal+strength*(T*delta.x+B*delta.y)*f);
   }
   void main(){
     vec3 cam=P-cameraPosition;float d=length(cam); vec3 ray=cam/d;
     int id=int(tint.w+.5);
     vec3 base=tint.rgb,normalWS=normalize(N);
     if(dot(normalWS,ray)>0.)normalWS=-normalWS;
     vec3 albedo=vec3(1.);
     bool leaf=(id>=4&&id<=6)||id==21||id==22;
     float moss=0.,puddle=0.,occ=1.,fireVis=1.;
     vec3 emit=vec3(0.);
     float r=length(P.xz);
     float cover=roof*(1.-smoothstep(1.42,1.78,max(abs(P.x)*.91,abs(P.z))))*step(P.y,2.51);
     float dampness=wet*(1.-cover);
     float biome=smoothstep(.06,.94,.44+.33*sin(.117*P.x+.154*P.z)+.19*cos(.21*P.z-.03*P.x)-.112*P.y);
     if(leaf){
       vec2 tile=id==5?vec2(0.,1.):id==6?vec2(1.):id==21?vec2(1.,0.):vec2(0.);
       albedo=id==4?texture2D(firMap,st).rgb:texture2D(plantsMap,(tile+st)*.5).rgb;
       if(id==22)albedo*=vec3(1.29,1.58,1.31);
       if(id==5||id==6||id==22){
         float dry=(1.-biome)*smoothstep(.19,.73,n(P.xz*.66)+.18*st.y);
         albedo=mix(albedo*vec3(.89,1.096,.957),albedo.g*vec3(1.59,.795,.371),dry*.94);
       }
       if(max(albedo.g,albedo.r)<(id==4?.083:id==21?.064:id==22?.087:.13))discard;
       normalWS=normalize(normalWS+vec3(0.,.678,0.));
       occ=.685+.315*st.y;
     }else if(id==2){
       vec2 q=P.xz;
       vec2 uv=q*.278;
       vec3 loam=texture2D(loamMap,uv).rgb;
       vec3 dirt=texture2D(floorMap,q*.422).rgb;
       vec3 bed=texture2D(mossMap,q*.35).rgb;
       float damp=smoothstep(0.,1.,(.53*sin(.117*q.x+.154*q.y)+.32*cos(.21*q.y-.03*q.x)+.15*sin(.47*q.x+.29*q.y)+.72)*.69);
       float overgrowth=fb(q*.119+2.47)+.236*(n(q*1.26)-.5)+.283*(damp-.5);
       float pineNeedles=smoothstep(.36,.731,overgrowth);
       moss=smoothstep(.526,.735,overgrowth+.19*(n(q*3.7)-.5))*smoothstep(1.3,4.8,r);
       albedo=mix(mix(loam*1.53,dirt*1.05,pineNeedles),bed*vec3(.83,.94,.82),moss);
       albedo*=mix(vec3(1.18,.987,.887),vec3(.838,1.051,1.025),biome);
       float pathwear=1.-smoothstep(.01,.281,abs(sin(atan(P.x,P.z)*4.+r*.076)));
       albedo=mix(albedo,dirt*1.12,pathwear*.573);
       vec2 mask=texture2D(contact,q/206.+.5).rg;
       occ*=.244+.756*mask.r;
       fireVis=.179+.821*mask.g;
       puddle=dampness*smoothstep(.55,.694,fb(q*.572)+.09*n(q*3.3)-.15*moss+.09*damp);
       float fen=biome*smoothstep(.79,1.88,-P.y)*smoothstep(.87,.999,normalWS.y)*(1.-snow);
       puddle=max(puddle,smoothstep(.24,.69,fen+.189*n(q*1.92)));
       normalWS=surface(normalWS,uv,texture2D(loamNMap,uv).rgb,.89-.43*wet);
       albedo*=.8+.337*n(q*.44);
       float path=smoothstep(.27,.81,length(P.xz));
       occ*=.412+.588*path;
       float ring=abs(length(P.xz)-.79);
       occ*=.42+.58*smoothstep(.0,.263,ring);
       occ*=1.-.58*exp(-.8*dot(q-vec2(-3.8,-1.7),q-vec2(-3.8,-1.7)));
     }else if(id==1||id==19||id==20||id==24||id==25){
       vec2 tiled=(id==19||id==20)?vec2(st.x,1.-st.y):st;
       vec2 square=id==19?vec2(1.):id==20?vec2(0.):vec2(0.,1.);
       vec2 uv=(square+.002+fract(tiled)*.996)*.5;
       vec2 dx=dFdx(tiled)*.5,dy=dFdy(tiled)*.5;
       vec3 wood=textureGrad(pineMap,uv,dx,dy).rgb;
       normalWS=surface(normalWS,tiled,textureGrad(pineNMap,uv,dx,dy).rgb,1.025);
       albedo=wood*(id==1?1.44:id==19?1.12:id==20?1.18:.89);
       if(id==19||id==20){
         vec2 q=vec2(atan(local.z,local.x)*.331,local.y*.504);
         vec2 bark=(vec2(0.,1.)+.004+fract(q)*.992)*.5;
         vec3 grooves=textureGrad(pineMap,bark,dFdx(q)*.5,dFdy(q)*.5).rgb;
         normalWS=surface(normalWS,q,textureGrad(pineNMap,bark,dFdx(q)*.5,dFdy(q)*.5).rgb,.634);
         albedo=mix(albedo,grooves*.926,id==20?.54:.31);
       }
       float patina=(1.-smoothstep(.02,3.1,local.y))*smoothstep(.31,.69,fb(P.xz*2.7+P.y*.77));
       if(id==19||id==20)occ*=.58+.42*smoothstep(.017,.73,local.y);
       albedo=mix(albedo,texture2D(mossMap,(P.xz+vec2(.31,.78)*P.y)*.78).rgb*1.07,patina*(.33+.65*biome));
     }else if(id==12){
       albedo=texture2D(rockMap,st).rgb*1.128;
       normalWS=surface(normalWS,st,texture2D(rockNMap,st).rgb,1.012);
       if(r>1.35){
         vec2 grain=(P.xz+vec2(.38,.91)*P.y)*2.77;
         vec3 patina=texture2D(mossMap,grain*.136).rgb;
         float cover=smoothstep(.41,.796,.22*(biome-.42)+fb(P.xz*1.31+P.y*.57)+.28*(normalWS.y-.23));
         albedo*=.716+.631*texture2D(loamMap,grain).r+.171*n(grain*9.);
         albedo=mix(albedo,patina*.96,cover*.87);
         normalWS=surface(normalWS,grain,texture2D(loamNMap,grain).rgb,.39);
       }
       if(r<1.35){
         float v=dot(albedo,vec3(.32,.57,.11));
         albedo=mix(albedo,vec3(v)*vec3(1.05,1.,.994),.81)*(.36+.441*smoothstep(.69,1.,r));
       }
       occ*=.73+.27*sat(normalWS.y+.35);
     }else if(id==13||id==16){
       albedo=texture2D(fallenMap,st).rgb*1.36;
     }else if(id==14){
       vec2 pane=vec2(abs(local.z)>abs(local.x)?local.x:local.z,local.y-.175);
       float dust=fb(pane*61.);
       float grime=fb(pane*vec2(118.,9.3));
       pane.x+=.005*sin(t*8.+pane.y*39.)+.021*pane.y*cos(t*4.);
       float burn=exp(-length(pane*vec2(47.,24.)))*(.97+.163*sin(t*18.));
       float edge=.5+.5*(1.-smoothstep(.15,1.1,length(pane*vec2(12.,7.8))));
       albedo=vec3(.129,.094,.081)*dust;
       emit=(vec3(1.12,.527,.122)*edge+vec3(2.3,1.46,.728)*burn)*(.521+.64*grime+.234*dust)+vec3(.06,.092,.155)*pow(1.-sat(-dot(ray,normalWS)),2.);
     }else if(id==17||id==18){
       vec2 bark=st*vec2(1.36,1.42);
       vec3 burn=texture2D(charMap,bark).rgb;
       vec3 pine=texture2D(pineMap,(vec2(0.,1.)+fract(bark))*.5).rgb;
       normalWS=surface(normalWS,bark,texture2D(pineNMap,(vec2(0.,1.)+fract(bark))*.5).rgb,1.1);
       float start=n(P.xz*6.+P.y*1.21);
       float lit=1.-smoothstep(.162,.72,r+.14*(start-.5));
       if(id==18){
        float ring=length(st-.5)+.036*n(st*6.);
        pine=vec3(.53,.352,.199)*(.68+.17*sin(ring*188.)+.26*n(st*56.));
       }
       albedo=mix(pine*.635,.041+.21*burn,smoothstep(.02,.38,lit));
       float ash=smoothstep(.27,.61,burn.r+.21*start);
       emit=vec3(1.45,.229,.018)*lit*(.123+1.63*ash)*heat*(.83+.17*sin(t*9.+P.x*38.));
       occ*=.69+.31*sat(N.y);
     }else if(id==7){
       vec3 coal=texture2D(charMap,st).rgb;
       albedo=.17+coal*.72;
       emit=vec3(2.15,.361,.021)*pow(coal.r,1.47)*heat*1.81;
     }else if(id==8){
       albedo=texture2D(hideMap,st).rgb*1.38;
     }else if(id==9){emit=base*(1.4+.14*sin(t*5.));}
     else if(id==10){
       albedo=texture2D(hideMap,st*2.).rgb*1.32;
       emit=base*.26;
     }else if(id==11){
       float radius=length(st-.5);
       float line=fract(radius*27.+.68*n(st*6.));
       albedo=vec3(.77,.69,.624)*(.88+line*.32);
     }else {
       albedo=.67+.51*texture2D(hideMap,st).rgb;
     }
     float detail=dot(albedo,vec3(.28,.61,.11));
     vec3 grad=cross(dFdy(P),normalWS)*dFdx(detail)+cross(normalWS,dFdx(P))*dFdy(detail);
     float area=abs(dot(dFdx(P),cross(dFdy(P),normalWS)));
     if(!leaf && id!=9 && id!=12 && id!=14 && d<22.)normalWS=normalize(normalWS-grad*(id==2?.011:.008)/max(area,.00001)*(1.-smoothstep(4.,22.,d)));
     vec3 Nw=normalWS;
     float up=sat(.48+.52*Nw.y);
     if(snow>0. && d>1. && id!=14 && id!=7 && id!=8 && id!=9 && id!=10){
       float mask=smoothstep(.42,.89,Nw.y+.42*(n(P.xz*2.2)-.5)+detail*.24)*smoothstep(1.,5.,r);
       float blend=snow*(1.-cover)*mask*(leaf?.56:1.);
       if(id==1||id==19||id==20)blend*=smoothstep(.13,.78,abs(N.y));
       occ*=1.-.19*blend;
       albedo=mix(albedo,vec3(.615,.687,.772)*(.81+.193*n(P.xz*6.5)+.149*detail),blend);
       base=mix(base,vec3(1.),blend);
     }
     vec3 al=albedo*base;
     vec3 from=flame-P;float fd=length(from);
     vec3 L=normalize(from);
     float lit=sat(dot(Nw,L));
     float skyLight=sat(dot(Nw,lightDir));
     float canopy=smoothstep(.23,.78,fb(P.xz*.329+P.y*.071+vec2(t*.012,0.)));
     float rim=pow(1.-sat(dot(-ray,Nw)),3.);
     float moonlight=(skyLight+.47*rim)*(.37+.84*canopy);
     vec3 ambient=mix(vec3(.109,.196,.259),vec3(.482,.553,.582),day)*(.58+up*.83);
     vec3 sun=mix(vec3(.33,.56,.716),vec3(1.,.887,.66),day);
     if(leaf){
       moonlight+=.29*pow(sat(dot(ray,lightDir)),3.);
       lit=.174+.8*abs(dot(Nw,L));
     }
     float exposure=shadow(P,normalize(N));
     vec3 col=al*(ambient*(.873+.127*exposure)+sun*moonlight*exposure*(1.-.34*wet)+flash*(.86+up)*vec3(.78,.92,1.12));
     float firePower=(heat+burst*.38)*min(2.81,7.67/(1.+.78*fd*fd));
     float glare=pow(sat(dot(Nw,normalize(L-ray))),31.);
     vec3 warm=vec3(1.05,.446,.137);
     col+=fireVis*firePower*warm*(al*(.415+.9*lit)+glare*(.103+.24*dampness)+.058*rim);
     if(r<6.) {
       vec3 lamp=vec3(2.315,.654,1.389)-P;
       col+=al*warm*min(1.62,.29/(.02+dot(lamp,lamp)))*(.21+.82*sat(dot(Nw,normalize(lamp))));
     }
     vec3 V=reflect(ray,Nw);
     col+=sun*exposure*pow(sat(dot(V,lightDir)),36.)*(.058+dampness*.38);
     col+=dampness*vec3(.028,.072,.099)*rim;
     if(puddle>.01){
       vec2 pos=P.xz*2.4;
       vec2 local=fract(pos)-.5;
       float age=fract(n(floor(pos))*35.+1.93*t);
       float wave=length(local)-age*.45;
       float ripple=wet*cos(wave*119.)*exp(-abs(wave)*33.)*(1.-age);
       vec3 water=normalize(vec3(local.x*ripple,.98,local.y*ripple));
       vec3 R=reflect(ray,water);
       float fres=pow(1.-abs(dot(ray,water)),3.);
       float trees=smoothstep(.19,.68,fb(P.xz*.26+R.xz*2.36));
       vec3 sky=mix(vec3(.042,.081,.106),mistColor(R),trees);
       vec3 pool=sky*(.48+.7*fres)+vec3(.186,.216,.279)*max(0.,ripple);
       pool+=warm*heat*pow(sat(dot(R,L)),13.);
       col=mix(col,pool,puddle*.857);
     }
     float lamp=smoothstep(.787,.961,dot(front,ray));
     col+=vec3(1.,.795,.535)*al*(.23+.904*lamp)*shine/(1.+d*d*.084);
     col+=vec3(1.,.239,.054)*wild*(.388+al*2.9)/(1.+.069*d*d);
     if(id==8)col+=base*vec3(.044,.066,.088)*(.44+1.2*rim);
     if(snow>.001)col*=vec3(.83,.87,.914);
     if(id==13&&d<1.)col=al*vec3(.647,.423,.261)*(.63+1.2*rim)+col*.19;
     if(id==12||id==16||id==19||id==20)col*=.7+.3*sat(up+detail*.3);
     if(id==12&&r<1.6)col*=.55+.45*smoothstep(0.,.176,P.y);
     col*=occ;
     if(id==2 && menu<.5){
       float surge=r-1.1-(safe+2.5)*(1.-burst);
       col+=vec3(1.,.392,.09)*.74*burst*night*exp(-surge*surge*2.4)*(.57+.69*n(P.xz*2.));
       float band=abs(r-safe+.18*(n(P.xz*1.6)-.5));
       col+=vec3(1.,.452,.142)*(.092*exp(-band*2.)+.17*exp(-band*14.))*night*(.27+.93*n(P.xz*4.));
     }
     float fog=1.-exp(-max(0.,d-3.)*(.026+.008*wet+.009*snow+.013*menu));
     col=mix(col,mistColor(ray),fog*.81);
     col+=emit*(1.-.72*fog);
     gl_FragColor=vec4(col,1.);
   }`,
  })
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 xy;void main(){xy=position.xy;gl_Position=vec4(xy,1.,1.);}`,
      fragmentShader:
        shared +
        `
   uniform sampler2D moonMap;
   varying vec2 xy;
   void main(){
     vec3 ray=normalize(basis*vec3(xy*slope,-1.));
     vec3 right=normalize(cross(lightDir,vec3(0,1,0)));
     vec3 up=cross(right,lightDir);
     vec2 q=vec2(dot(ray,right),dot(ray,up));
     float r=length(ray-lightDir);
     vec3 sky=mix(vec3(.029,.083,.149),vec3(.157,.341,.489),day);
     vec3 cold=mix(vec3(.23,.442,.565),vec3(.93,.771,.529),day);
     float h=smoothstep(.0,.65,ray.y);
     sky=mix(mistColor(ray),sky,h);
     vec2 p=ray.xz/(.12+max(.0,ray.y))*2.03;
     float cloud=smoothstep(.322,.749,fb(p+vec2(.016*t,0.))+.137*fb(p*3.4));
     float star=hash(floor(ray.xy*419.));
     sky+=step(.9984,star)*.87*h*(1.-day);
     float disc=1.-smoothstep(.074,.076,r);
     vec3 moon=texture2D(moonMap,clamp(q*5.64+.5,0.,1.)).rgb;
     sky+=cold*(.82*exp(-r*4.32)+.41*exp(-r*13.6));
     sky=mix(sky,mix(vec3(.417,.571,.62)+moon*.74,vec3(1.,.932,.749),day),disc);
     sky=mix(sky,sky*.333+cold*.135,cloud*(.5+.435*wet)*smoothstep(.016,.31,ray.y));
     sky+=flash*.92;
     gl_FragColor=vec4(sky,1.);
   }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -100
  return { u, world, sky }
}
