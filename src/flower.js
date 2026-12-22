import * as T from 'three';
import { ease, patch, random, surface } from './geometry';

const {sin, cos, PI, pow, exp, abs} = Math;
const petals = 26;
const stemH = 2.18;

// Each lamina wraps around the preceding one. The base forms a cup, the
// shoulders turn inwards and the final few millimetres roll back out.
function lamina(index, rand) {
  const f = index / (petals - 1);
  const outer = ease(.65,1,f);
  const heart = 1 - ease(.09,.46,f);
  const radius = .022 + .768 * f ** .93;
  const height = 1.47 - .24*f - .39 * outer + .06*rand();
  const spread = (3.14 - 1.38*f + .35*rand()) + .59*outer + .95*heart;
  const fold = (.082 + .07*rand())*f;
  const phase = rand()*PI*2;
  const peak = (rand()-.5)*.48;
  const curl = rand()*.7+.3;
  return patch(68,44,(u,v)=>{
    const s = u*2-1;
    const shoulder = v*v;
    const scallop = sin(8*u+phase)+.26*sin(17*u-phase)+.12*sin(33*u+phase);
    const profile = (.32*s*s + .075*s + .18*pow(abs(s),6))*(1.-.94*heart);
    const point = exp(-abs(s-peak)*15) * (.008+.093*f);
    const wave = .026*f*scallop + point;
    const hem = (1-.75*s*s) * v**9;
    const turn = (s + .12*s*s)*spread*.5 + (.36+.38*f)*(1-v) - .09*hem + heart*(1-v)*.96;
    const y = .02 + height * (v - profile*shoulder*(.46+.54*f))
      + wave*shoulder - hem*fold*curl*.4 + f*.038*sin(v*PI)*s;
    const belly = sin((v**(.75+.17*f))*(1.58+.44*f));
    const wrap = ((.018+.082*f)+.034*heart)*s + f*.012*sin(6*u+phase+2*v);
    const r = (.015 + (radius+wrap)*belly) * (1-.10*s*s*f-.23*outer*abs(s)**5)
      + fold*hem*(.72+.37*scallop) + outer*.048*hem
      + f*.016*sin(3*PI*v+phase+3*u)*shoulder;
    return [r*sin(turn),y,r*cos(turn)];
  });
}

const petalShader = `
uniform float layer;
void main() {
  vec3 n=normalize(N), e=normalize(eye);
  if(dot(n,e)<0.) n=-n;
  vec2 uv=st;
  float u=uv.x, v=uv.y;
  float nv=clamp(dot(n,e),0.,1.);
  float fres=pow(1.-nv,2.3);
  vec3 R=reflect(-e,n);
  vec2 q=vec2(.42*u,.49*v)+vec2(layer*5.13,layer*1.75);
  float cloud=mist(q+.009*n.xy+.002*tm*vec2(.18,-.3));
  float lace=mist(q*2.37+.019*R.xy+.18*cloud);
  float vein=smoothstep(.276,.48,cloud)+.62*smoothstep(.29,.52,lace);
  float sky=dot(n,normalize(vec3(.45,.68,.61)));
  float caustic=pow(max(0.,R.y*.5+.5),9.)*.35 + pow(max(0.,dot(R,normalize(vec3(.5,.55,.84)))),12.);
  float top=1.-v;
  float side=min(u,1.-u);
  float dist=min(top,side);
  float line=1.-smoothstep(.002,.0065+min(.02,fwidth(dist)*.82),dist);
  float inner=1.-layer;
  float falloff=smoothstep(.03,1.28,pos.y);
  float lit=(.16+.83*falloff)*(.38+.31*sky+.10*inner+.22*nv);
  float front=pow(max(0.,dot(n,normalize(vec3(.41,.18,1.)))),3.);
  float fire=exp(-top*11.)*(.17+.52*inner+.89*front)*(.57+.43*sin(u*6.+layer*38.));
  float ice=glass*(.58*vein+.19*caustic+.16*fres);
  float sparkle=0.;
  vec2 grid=q*51.;
  vec2 id=floor(grid);
  vec2 p=fract(grid)-.5;
  float pulse=.63+.37*sin(hash(id)*180.+tm*1.6);
  sparkle=step(.89,hash(id+7.))*exp(-dot(p,p)*180.)*pulse;
  vec3 deep=mix(petal,vec3(.12,.052,.28),.23);
  vec3 color=deep*(lit+.13*cloud+.08*lace);
  color+=light*(.017+.22*ice+.06*fire+.05*sky*sky*falloff);
  color+=vec3(.86,.82,1.)*(ice*.61+sparkle*.82)*(.42+.53*falloff);
  color+=petal*exp(-top*6.)*.11;
  float border=exp(-dist*55.)*.49 + exp(-dist*16.)*.14;
  float hot=.45+.55*pow(.5+.5*cos(10.*u+layer*61.+R.y*2.),2.);
  vec3 gold=pow(edge,vec3(2.4));
  color+=gold*(fire*.75+border*hot)*rim*1.62;
  color=mix(color, gold*(.52+.68*hot)+edge*.56*fire,clamp(line*rim*1.56,0.,1.));
  float alpha=1.-glass*(.19+.19*nv+.12*layer)*(1.-line);
  gl_FragColor=vec4(color*power,alpha);
}`;

const organShader = `
uniform float leaf;
void main(){
  vec3 n=normalize(N);
  float facing=abs(dot(normalize(eye),n));
  float fres=pow(1.-facing,1.6);
  float streak=pow(.5+.5*cos(7.1*n.x+1.6*n.y+.73*sin(5.*pos.y)),4.);
  float cloud=smoothstep(.27,.49,mist(st*vec2(.65,.45)+n.xy*.016));
  vec3 c=mix(light,petal,.39);
  vec3 col;
  if(leaf<.5){
    col=c*(.22+.26*streak+fres*.34)+vec3(.95,.89,1.)*(.043+.13*streak+.4*cloud+.13*fres);
    if(leaf==0.) col+=edge*exp(-max(pos.y,0.)*18.)*.96*smoothstep(1.9,3.5,age);
    col+=light*.12*pow(max(0.,n.x),5.);
  }else{
    float side=abs(st.x-.5)*2.;
    float mid=1.-smoothstep(.003,.067,side);
    float lip=smoothstep(.96,1.,side);
    float a=abs(fract(st.y*6.4-side*1.03+.31*side*side)-.5);
    float ribs=(1.-smoothstep(.0,.032,a))*(1.-side*.6);
    col=c*(.28+.16*fres+.17*st.x+.13*cloud)+vec3(.8,.86,1.)*(cloud*.18+.09*fres);
    col+=mix(light,vec3(1.),.6)*(.48*mid+.2*ribs+.36*lip);
  }
  gl_FragColor=vec4(col*power,1.-glass*(.32+leaf*.09));
}`;

function tube(path,radius,mat,segments=80) {
  const geometry=new T.TubeGeometry(path,segments,radius,12,false);
  return new T.Mesh(geometry,mat);
}

export function createRose(shared) {
  const root=new T.Group();
  const rand=random(735);
  const stemMat=surface(shared,organShader,{leaf:{value:0}});
  const path=new T.CatmullRomCurve3([
    [0,-.03,0],[-.084,.37,.03],[-.018,.7,.01],[.091,1.09,-.027],
    [.06,1.42,-.032],[-.058,1.96,0],[-.039,stemH,.02],
  ].map(p=>new T.Vector3(...p)));
  const stem=tube(path,.05,stemMat,172);
  stem.renderOrder=10;
  root.add(stem);
  const tip=new T.Mesh(new T.ConeGeometry(.053,.153,12),stemMat);
  tip.renderOrder=11;
  root.add(tip);
  const leaves=[-1,1].map((dir,i)=>{
    const pivot = new T.Group();
    pivot.position.copy(path.getPointAt(i?.59:.285));
    pivot.rotation.y=i?-.08:.18;
    const attachment = new T.Vector3(dir*(i?.265:.205), i?.21:.046,0);
    const stalk=tube(new T.QuadraticBezierCurve3(new T.Vector3(),new T.Vector3(.13*dir,.09,0),attachment),.014,surface(shared,organShader,{leaf:{value:-1}}),24);
    stalk.renderOrder=11;
    const geo=patch(26,74,(u,v)=>{
      const w=u*2-1;
      const width=sin(PI*v**.83)**.92*(.182+.007*sin(18*PI*v));
      const l=i?.715:.52;
      const x=dir*l*v;
      const y=(i?.285:-.29)*v + (i?.05:.075)*sin(v*PI*1.72) + width*(w*w*.3+w*.1) + .017*w*sin(v*PI*3);
      return [x,y,w*width+.062*sin(v*PI)];
    });
    const leaf=new T.Mesh(geo,surface(shared,organShader,{leaf:{value:1}}));
    leaf.renderOrder=12;
    leaf.position.copy(attachment);
    leaf.rotation.x=i?.44:.64;
    pivot.add(stalk,leaf);
    root.add(pivot);
    return pivot;
  });

  const calyx=new T.Group();
  calyx.position.copy(path.getPointAt(1));
  root.add(calyx);
  const head=new T.Group();
  // Rotate about the flower's centre, leaving the pedicel at its base.
  head.position.y=-.09;
  calyx.add(head);
  const blades=[];
  for(let i=0;i<petals;i++){
    const layer=i/(petals-1);
    const blade=new T.Mesh(lamina(i,rand),surface(shared,petalShader,{layer:{value:layer}}));
    blade.renderOrder=20+i;
    const theta=i*2.39996+.94;
    head.add(blade);
    blades.push({blade,layer,theta});
  }
  const up=new T.Vector3(0,1,0);
  const flame=new T.Vector3();
  function update(age,time) {
    const g=ease(.75,3.14,age);
    stem.visible=g>0;
    stem.geometry.setDrawRange(0,Math.round(172*g)*12*6);
    tip.visible=g>0 && age<3.6;
    tip.quaternion.setFromUnitVectors(up,path.getTangentAt(g));
    tip.position.copy(path.getPointAt(g)).addScaledVector(path.getTangentAt(g),.067);
    flame.copy(path.getPointAt(g)).addScaledVector(path.getTangentAt(g),.14*ease(.65,.94,age));
    leaves.forEach((leaf,i)=>{
      const opening=ease(1.55+.55*i,2.53+.55*i,age);
      leaf.visible=opening>0;
      leaf.scale.setScalar(opening);
      leaf.rotation.z=(i?1:-1)*(.65*(1-opening)+.014*sin(time*.67+i));
    });
    calyx.visible=age>2.69;
    calyx.position.copy(path.getPointAt(g));
    calyx.rotation.set(.53*ease(2.9,5.7,age)+sin(time*.59)*.009,0,-.208+.013*sin(time*.44));
    for (const {blade,layer,theta} of blades){
      const bud=ease(2.70+layer*.51,4.40+layer*.46,age);
      const open=ease(3.37+layer*.86,5.24+layer*.94,age);
      const width=bud*(.42+.58*open);
      blade.visible=bud>0;
      blade.scale.set(width,bud*(1.09-.09*open),width);
      blade.rotation.y=theta+.31*(1-open);
      blade.rotation.x=-.25*(1-open)*layer;
    }
    return flame;
  }
  return {root,update};
}

