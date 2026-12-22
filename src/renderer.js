import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import skyImage from './assets/sky.jpg';
import crystalImage from './assets/glass.jpg';
import { createRose } from './flower';
import { createCosmos } from './cosmos';
import { ease } from './geometry';

const {min,max,cos,sin,exp} = Math;
const clamp=T.MathUtils.clamp;
const lerp=T.MathUtils.lerp;
const color = (v) => new T.Color(v).convertLinearToSRGB();
const uniform = value => ({value});

function makeBloom(renderer,shared) {
  // Average the highlights at multiple optical scales in a mip pyramid.
  const frame = new T.WebGLRenderTarget(1,1,{samples:2});
  const highlights = new T.WebGLRenderTarget(1,1,{depthBuffer:false, generateMipmaps:true, minFilter:T.LinearMipmapLinearFilter});
  const vertexShader='varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}';
  function quad(fragmentShader){
    return new FullScreenQuad(new T.ShaderMaterial({
      uniforms:{img:uniform(frame.texture),bloom:uniform(highlights.texture),strength:shared.glow},
      vertexShader,fragmentShader:'varying vec2 st; uniform sampler2D img,bloom; uniform float strength;'+fragmentShader,
      depthWrite:false,depthTest:false
    }));
  }
  const filter=quad(`
    void main(){
      vec3 c=texture2D(img,st).rgb;
      float l=max(c.r,max(c.g,c.b));
      gl_FragColor=vec4(c*smoothstep(.24,.93,l),1.);
    }`);
  const combine=quad(`
    void main(){
      vec3 c=texture2D(img,st).rgb;
      vec3 b=textureLod(bloom,st,1.3).rgb*.32+textureLod(bloom,st,2.6).rgb*.27
        +textureLod(bloom,st,3.8).rgb*.25+textureLod(bloom,st,5.3).rgb*.29;
      c+=b*strength*1.6*(1.-.56*c);
      gl_FragColor=vec4(c,1.);
    }`);
  return {
    size(w,h){
      frame.setSize(w,h);
      highlights.setSize(max(1,w>>1),max(1,h>>1));
    },
    draw(scene,camera){
      renderer.setRenderTarget(frame);
      renderer.render(scene,camera);
      renderer.setRenderTarget(highlights);
      filter.render(renderer);
      renderer.setRenderTarget(null);
      combine.render(renderer);
    },
    dispose(){
      frame.dispose(); highlights.dispose();
      for(const pass of [filter,combine]) {pass.material.dispose();pass.dispose();}
    }
  };
}

export function createStage(canvas, config) {
  const renderer=new T.WebGLRenderer({canvas,alpha:false, powerPreference:'high-performance'});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(28,1,.05,70);
  const loader=new T.TextureLoader();
  let ready=0;
  const loaded=()=>{ready++};
  const texture=loader.load(crystalImage,loaded,undefined,loaded);
  texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping;
  const sky=loader.load(skyImage,loaded,undefined,loaded);
  const shared={
    tm:uniform(0),age:uniform(0),aspect:uniform(1),pixels:uniform(1),
    grain:uniform(texture),sky:uniform(sky),bud:uniform(new T.Vector3()),
    petal:uniform(color(config.petal)),light:uniform(color(config.light)),edge:uniform(color(config.edge)),
    power:uniform(1),rim:uniform(.65),glass:uniform(.8),galaxy:uniform(.45),glow:uniform(.35),rings:uniform(1)
  };
  const rose=createRose(shared);
  scene.add(rose.root);
  const cosmos=createCosmos(scene,shared);
  const post=makeBloom(renderer,shared);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let age=motion.matches?8:0, time=0, previous=0;
  let prefs=config, panel=false, shift=0, mobile=false;
  let width=0,height=0;
  let yaw=0,pitch=.222,zoom=1;
  let targetYaw=0,targetPitch=.222,targetZoom=1;
  const aim=new T.Vector3();
  const colors={};
  function configure(value,show){
    prefs=value;
    panel=show;
    for (const id of ['petal','light','edge']) colors[id]=color(value[id]);
    for(const id of ['glass','glow','rim']) shared[id].value=value[id]*.01;
    shared.galaxy.value=value.orbit?value.galaxy*.01:0;
    shared.power.value=.53+value.exposure*.01175;
  }
  configure(config,false);

  let quality=1;
  function resize() {
    width=canvas.clientWidth;
    height=canvas.clientHeight;
    if(!width || !height) return;
    mobile=width/height<1.09;
    const ratio=min(2,devicePixelRatio,Math.sqrt(3200000/(width*height)))*quality;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width,height,false);
    post.size(canvas.width,canvas.height);
    shared.aspect.value=width/height;
    shared.pixels.value=canvas.height/(2*Math.tan(Math.PI*28/360));
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const controls=new AbortController();
  const listen=(target,name,fn,opts={})=>target.addEventListener(name,fn,{...opts,signal:controls.signal});
  const active=new Map();
  const span=()=> {
    const [a,b]=active.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  };
  function home(){
    targetYaw=Math.round(yaw/(2*Math.PI))*2*Math.PI;
    targetPitch=.222;
    targetZoom=1;
  }
  const scale=factor=>{targetZoom=clamp(targetZoom*factor,.56,2.63)};
  const tilt=d=>{targetPitch=clamp(targetPitch+d,-.11,1.36)};
  function release(e){
    active.delete(e.pointerId);
    canvas.classList.toggle('grabbing',!!active.size);
  }
  listen(canvas,'pointerdown',e=>{
    if(e.button!==0) return;
    active.set(e.pointerId,{x:e.clientX,y:e.clientY});
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('grabbing');
  });
  listen(canvas,'pointermove',e=>{
    const old=active.get(e.pointerId);
    if(!old) return;
    const pair=active.size===2;
    const distance=pair?span():1;
    active.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pair && distance>1) scale(span()/distance);
    else if(!pair) {
      targetYaw-=(e.clientX-old.x)*4.9/min(height,width);
      tilt((e.clientY-old.y)*2.25/height);
    }
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture']) listen(canvas,event,release);
  listen(canvas,'wheel',e=>{
    e.preventDefault();
    scale(exp(-clamp(e.deltaY*(e.deltaMode===1?18:1),-180,180)*.00125));
  },{passive:false});
  listen(canvas,'dblclick',home);
  listen(canvas,'keydown',e=>{
    const fn={
      ArrowLeft:()=>{targetYaw+=.17},ArrowRight:()=>{targetYaw-=.17},
      ArrowUp:()=>tilt(.08),ArrowDown:()=>tilt(-.08),
      '+':()=>scale(1.15),'=':()=>scale(1.15),'-':()=>scale(.87),Home:home
    }[e.key];
    if(fn){e.preventDefault();fn();}
  });
  let elapsed=0, frames=0;
  function tick(now){
    if (!width||!height||document.hidden||ready<2) {previous=0;return;}
    const dt=previous ? min(.36,(now-previous)/1000) : 0;
    previous=now;
    age+=dt;
    const quiet=motion.matches;
    if(!quiet||age<7) time+=dt;
    if(prefs.rotate && !active.size && age>5.9) targetYaw+=dt*.095;
    const follow=1-exp(-dt*(active.size?20:7.8));
    yaw=lerp(yaw,targetYaw,follow);
    pitch=lerp(pitch,targetPitch,follow);
    zoom=lerp(zoom,targetZoom,follow);
    shift=lerp(shift,panel?1:0,follow);
    shared.tm.value=time;
    shared.age.value=age;
    for(const id of ['petal','light','edge']) shared[id].value.lerp(colors[id],follow);
    shared.bud.value.copy(rose.update(age,time));
    // Rise with the stem, then pull back to reveal the complete rose.
    const intro=ease(.28,4.82,age);
    const pan=ease(.88,4.61,age);
    const angle=yaw-.48*(1-intro);
    const cameraTilt=pitch+.405*(1-intro);
    const aspect=width/height;
    const small=mobile?shift:0;
    const closeup=clamp((zoom-1)*.86,0,1);
    const tall=max(1,.55/aspect);
    const radius=(6.1+intro*4.87)*tall/zoom*(1+.024*shift+.78*small);
    aim.set(0,lerp(-.095,1.63,pan)+closeup*1.24,0);
    camera.position.set(radius*sin(angle)*cos(cameraTilt),radius*sin(cameraTilt),radius*cos(angle)*cos(cameraTilt)).add(aim);
    camera.lookAt(aim);
    const offset=mobile?0:shift*(min(width*.47,min(723,max(320,height*.45)))*.49+width*.012);
    camera.setViewOffset(width,height,offset,(mobile?height*(.185*small+.033):0),width,height);
    cosmos(camera,prefs);
    post.draw(scene,camera);
    // Fall back to fewer shaded pixels on slower integrated GPUs.
    if(age>.25 && frames<42 && dt>0) {
      frames++; elapsed+=dt;
      if((frames===12||frames===42) && elapsed/frames>.055 && canvas.width*canvas.height>780000) {
        quality=Math.max(.56,quality*.79);
        resize();
      }
    }
  }
  renderer.setAnimationLoop(tick);
  return {
    configure, home,
    replay(){home();age=0;},
    dispose(){
      controls.abort();
      observer.disconnect();
      renderer.setAnimationLoop(null);
      scene.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose()});
      sky.dispose(); texture.dispose(); post.dispose(); renderer.dispose();
    }
  };
}

