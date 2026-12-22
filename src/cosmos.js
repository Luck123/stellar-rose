import * as T from 'three';
import { patch, random, surface, uniforms } from './geometry';

const skyShader = `
uniform sampler2D sky;
uniform float aspect;
void main(){
  vec2 uv = st-.5;
  if(aspect<1.78) uv.x*=aspect/1.78; else uv.y*=1.78/aspect;
  vec3 c = texture2D(sky,uv+.5).rgb;
  float drift=mist(uv*.72+vec2(.4+tm*.002,.12));
  float haze=max(0.,.5-uv.y);
  float diagonal=exp(-sq((uv.x-.55*uv.y+.09)*8.));
  c+=vec3(.015,.009,.032)*(.35+drift);
  c+=mix(petal,vec3(.50,.29,.45),.64)*haze*haze*(.06+.13*drift);
  c+=mix(petal,light,.4)*.072*diagonal*drift;
  c*=1.-.83*smoothstep(.34,.71,length(uv));
  gl_FragColor=vec4(c*power*.69,1.);
}`;

// The rings live in world space. The first wave travels out from the seed,
// then the same surface settles into smaller, slowly drifting caustics.
const waterShader = `
uniform float rings;
void main() {
  vec2 p=pos.xy;
  float r=length(p);
  float spread=1.-smoothstep(4.,10.,r);
  if(spread<.001) discard;
  float day=smoothstep(1.,5.,age);
  float a=tm*.035;
  vec2 nearUV=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
  float smoke=mist(.13*nearUV+vec2(.32,tm*.003));
  float filaments=mist(p*.28-.005*tm+.036*smoke);
  float shimmer=mist(p*.56+vec2(tm*.008,.35));
  float distortion=(smoke-.28)*2.35+(filaments-.28)*.62+(shimmer-.28)*.23;
  float d=r+(.09+day*.72)*distortion*min(1.,r*2.);
  float wave=abs(fract(d*(1.25+day*.78)-.24*tm)-.5);
  float fine=exp(-wave*30.)*.6+exp(-abs(wave-.052)*55.)*.31;
  float echo=exp(-wave*9.)*.54+exp(-wave*4.)*.2;
  float start=abs(fract(.82*d-age*.83+.25)-.5);
  float burst=(exp(-start*65.)+.5*exp(-abs(start-.026)*95.))*(1.-day)*.45;
  float falloff=exp(-r*(.34+day*.51))*(.38+smoothstep(.23,.47,smoke)*.9);
  vec3 gold=mix(pow(edge,vec3(2.2)),vec3(1.,.43,.18),.44);
  vec3 fog=mix(vec3(.12,.18,.4),mix(petal,vec3(.47,.23,.4),.65),day);
  vec3 color=fog*(.29*smoke+.18*filaments+.53*max(smoke-.3,0.));
  color+=gold*((fine*.34+echo)*day+burst)*falloff*rings;
  color+=gold*pow(max(0.,smoke-.16),2.)*falloff*1.3;
  color+=mix(light*.20,gold,day)*(exp(-r*4.)*.66+exp(-abs(r-.123)*62.)*.44+exp(-r*22.)*.9);
  color*=1.-.42*smoothstep(1.,6.,r);
  float fade=smoothstep(.05,.25,age);
  gl_FragColor=vec4(color*power,spread*fade);
}`;

function makeCrystals(shared) {
  const cluster=new T.Group();
  const rand=random(1274);
  const crystalShade=surface(shared,`
    varying vec3 bary;
    void main(){
      vec3 n=normalize(N);
      float h=pos.y;
      float f=pow(1.-abs(dot(n,normalize(eye))),1.45);
      float gleam=max(dot(n,normalize(vec3(.33,.82,.4))),0.);
      float v=pow(max(0.,h),3.);
      vec3 fw=fwidth(bary);
      vec3 antialias=smoothstep(vec3(.0),fw*.86,bary);
      float line=1.-min(antialias.x,min(antialias.y,antialias.z));
      vec3 c=mix(vec3(.08,.068,.115),petal,.061);
      c+=edge*(gleam*.16+v*.26)*(f+.46);
      c+=vec3(.01,.023,.06)*f;
      c+=edge*line*v*.20;
      gl_FragColor=vec4(c*power,smoothstep(-.1,.61,h)*.9);
    }
  `,{}, {depthWrite:true});
  crystalShade.vertexShader='attribute vec3 corner; varying vec3 bary;\n'+crystalShade.vertexShader.replace('st=uv;','st=uv; bary=corner;');
  const geometry=new T.CylinderGeometry(.67,1,.82,6,1,true);
  const spike=new T.ConeGeometry(.67,.28,6,1,true);
  for(const [geo,y] of [[geometry,.36],[spike,.91]]){
    geo.translate(0,y,0);
    geo.rotateY(.32);
  }
  const meshes=[geometry,spike].map(g=>{
    const flat=g.toNonIndexed();
    const coords=new Float32Array(flat.attributes.position.count*3);
    for(let i=0;i<coords.length/3;i++) coords[i*3+i%3]=1;
    flat.setAttribute('corner',new T.BufferAttribute(coords,3));
    flat.computeVertexNormals();
    g.dispose();
    return flat;
  });
  for (const [x,z,size] of [[-2.75,-1.18,.52],[2.56,-1.0,.65],[1.92,.27,.245],[-1.78,.82,.255],[-4.12,1.15,.36],[3.94,-2.62,.25],[-4.4,-2.25,.28],[3.66,1.6,.41],[.73,3.3,.21],[-1.49,3.3,.27]]){
    for(let i=0;i<4;i++){
      const prism=new T.Group();
      const sizeFactor=size*[1,.63,.42,.32][i];
      prism.position.set(x+size*[0,-.27,.25,.42][i],-.017,z+(rand()-.5)*size*.52);
      prism.scale.set(sizeFactor*(.15+.08*rand()),sizeFactor,sizeFactor*.22);
      prism.rotation.set((rand()-.5)*.66,rand()*.78,[-.23,.42,-.54,-.98][i]*(x>0?1:-1));
      for(const geo of meshes){
        const side=new T.Mesh(geo,crystalShade);
        side.renderOrder=1;
        prism.add(side);
      }
      cluster.add(prism);
    }
  }
  return cluster;
}

const starsVert=uniforms+`
attribute vec4 params;
uniform float pixels;
uniform vec3 bud;
varying vec3 tint;
varying float kind,opacity;
void main(){
  float s=params.x;
  float seed=params.y;
  kind=params.z;
  float heat=params.w;
  vec3 p=position;
  float strength=1.;
  float pulse=.62+.38*sin(seed*87.+tm*(.7+2.*heat));
  if(kind<1.5) {
    // Inclined spiral arms; gaps and vertical folds make the stardust look airy.
    float a=p.x+sin(tm*.16+p.z)*.073+seed*.024;
    float rad=p.z;
    p.x=rad*sin(a);
    p.z=-rad*.63*cos(a);
    p.y+=1.26+.91*cos(a)+p.x*.32+.083*sin(3.*a+rad*1.75+tm*.22);
    strength=smoothstep(1.9,5.8,age)*galaxy*1.02*(.07+.93*smoothstep(-.81,.45,cos(a)));
    strength*=.61+.39*sin(a*12.+tm*.39+rad*5.);
  } else if(kind<2.5) {
    p.y+=.074*sin(tm*.22+seed*127.);
    strength=.34;
  } else if(kind<3.5){
    p.y=mod(p.y-tm*(.03+seed*.12),6.1)-.46;
    strength=1.04;
  } else if(kind<4.5){
    float v=fract(p.y+tm*.091);
    float a=v*13.+tm*.72+seed*.54;
    p.x=p.z*sin(a);
    p.z=p.z*cos(a);
    p.y=v*2.25;
    strength=smoothstep(0.,.12,v)*(1.-smoothstep(.88,1.,v))*smoothstep(.7,1.95,age);
    strength*=.3+.67*pow(.5+.5*sin(v*21.-tm*.8),3.);
    if(age<3.14 && p.y>bud.y) strength=0.;
  } else {
    float k=fract(seed+tm*.47);
    float a=p.x+tm;
    p=bud+vec3(cos(a)*p.z*k,(k-.54)*.58,sin(a)*p.z*k);
    strength=(1.-smoothstep(2.91,3.98,age))*sin(3.1416*k)*(.19+.51*smoothstep(.65,1.7,age));
  }
  vec4 mv=modelViewMatrix*vec4(p,1.);
  float sz=pixels*s/max(2.,-mv.z);
  tint=mix(vec3(.92,.89,1.),mix(light,petal,.56),heat*.81);
  if(heat<.18||abs(kind-3.)<.1) tint=mix(edge,vec3(1.,.53,.21),.41);
  if(heat>.94) tint=vec3(.31,.97,.88);
  opacity=strength*(.26+.74*pulse)*power*min(1.,sz*.92)*(.44+.56*smoothstep(.73,3.1,age));
  gl_PointSize=clamp(sz,1.0,96.);
  gl_Position=projectionMatrix*mv;
  if(strength<=.001) gl_Position=vec4(3.,3.,3.,1.);
}`;

const starsFrag=`
varying vec3 tint;
varying float kind,opacity;
void main(){
  vec2 p=gl_PointCoord-.5;
  float l=dot(p,p);
  float star=.94*exp(-l*46.)+.3*exp(-l*12.);
  if(kind>.5 && kind<1.5) star=.046*exp(-l*16.);
  if(abs(kind-3.)<.1) star=.73*exp(-length(vec2(p.x*3.9,p.y))*8.)+.28*exp(-l*23.);
  gl_FragColor=vec4(tint,opacity*star);
}`;

function stardust(shared) {
  const pos=[],data=[];
  const rand=random(8534);
  const gauss=()=>rand()+rand()+rand()-1.5;
  function add(x,y,z,s,k){
    pos.push(x,y,z);
    data.push(s,rand(),k,rand());
  }
  for(let i=0;i<13600;i++){
    const a=gauss()*2.27;
    const arm=rand()<.45;
    const blur=rand()<.09;
    const band=(arm?.12:.56)*(.42+.78*rand());
    const r=(arm?3.19:2.77)+gauss()*band+Math.sin(a*2.1)*.12+a*.09;
    add(a,gauss()*band*.83+(arm?.09:-.06),r,blur?.11+rand()*.46:.009+rand()**4*.049,blur?1:0);
  }
  for(let i=0;i<1850;i++) add(gauss()*7,gauss()*4+2.4,-rand()*6.7-.4,.016+rand()**6*.095,2);
  for(let i=0;i<146;i++) add(gauss()*5.6,rand()*6,-rand()*4.2,.059+rand()*.154,3);
  for(let i=0;i<390;i++) add(0,rand(),.18+.19*rand(),.01+rand()**3*.047,4);
  for(let i=0;i<126;i++) add(6.28*rand(),0,.07+rand()*.37,.014+rand()**3*.054,5);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('params',new T.Float32BufferAttribute(data,4));
  const mat=new T.ShaderMaterial({uniforms:shared,vertexShader:starsVert,fragmentShader:starsFrag,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const points=new T.Points(geo,mat);
  points.renderOrder=5;
  points.frustumCulled=false;
  return points;
}

// Translucent wisps circling the neck of the flower.
function halo(shared) {
  const geometry=patch(96,10,(u,v)=>{
    const a=u*Math.PI*2;
    const r=.28+.19*v+.052*Math.sin(3*a+v);
    return [r*Math.cos(a),1.98+.07*Math.sin(a+.32)+.11*v+.036*Math.sin(2*a+v*3),r*Math.sin(a)];
  });
  const mat=surface(shared,`
    void main(){
      float falloff=sin(st.y*3.14159)*smoothstep(3.5,5.95,age);
      float smoke=mist(vec2(pos.x-pos.z,st.y*.17)+tm*.015);
      float strength=falloff*(.09+.41*smoothstep(.27,.44,smoke));
      gl_FragColor=vec4(mix(light,edge,.4),strength*power*galaxy);
    }`,{}, {depthWrite:false,blending:T.AdditiveBlending});
  const mistRing=new T.Mesh(geometry,mat);
  mistRing.renderOrder=47;
  return mistRing;
}

function glint(shared){
  const mat=surface(shared,`
    void main(){
      vec2 p=st-.5;
      float d=length(p);
      float pulse=.88+.12*sin(tm*5.);
      float f=exp(-d*19.)*.57+exp(-d*9.)*.23;
      vec2 b=abs(p);
      float rays=exp(-b.x*98.-b.y*13.)+exp(-b.y*155.-b.x*8.);
      float g=smoothstep(.0,.25,age)*(1.-smoothstep(2.9,3.9,age));
      vec3 c=mix(petal,light,.66)*(f+rays*.43)+vec3(.95,.98,1.)*exp(-d*109.)*3.;
      gl_FragColor=vec4(c,g*pulse*power);
    }`,{}, {depthTest:false,depthWrite:false,blending:T.AdditiveBlending});
  const plane=new T.Mesh(new T.PlaneGeometry(1.88,1.27),mat);
  plane.renderOrder=65;
  return plane;
}

export function createCosmos(scene,shared){
  const background=surface(shared,skyShader,{}, {depthTest:false,depthWrite:false,transparent:false});
  background.vertexShader='varying vec2 st; void main(){ st=uv; gl_Position=vec4(position.xy,1.,1.); }';
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),background);
  sky.frustumCulled=false;
  const water=new T.Mesh(new T.PlaneGeometry(24,24),surface(shared,waterShader,{}, {depthWrite:false,blending:T.AdditiveBlending}));
  water.rotation.x=-Math.PI/2;
  const crystals=makeCrystals(shared);
  const stars=stardust(shared);
  const spark=glint(shared);
  const wisp=halo(shared);
  scene.add(sky,water,crystals,stars,spark,wisp);
  return (cam,prefs)=>{
    crystals.visible=prefs.crystals;
    wisp.rotation.y=shared.tm.value*.48;
    spark.visible=shared.age.value<4;
    spark.position.copy(shared.bud.value);
    spark.quaternion.copy(cam.quaternion);
    shared.rings.value=prefs.ripples?1:0;
  };
}

