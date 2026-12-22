import * as T from 'three';

export const ease = (a,b,x) => T.MathUtils.smoothstep(x,a,b);
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// A rectangular parameter domain shared by petal, vein and leaf surfaces.
export function patch(nx, ny, sample) {
  const geo = new T.PlaneGeometry(1,1,nx,ny);
  const {position,uv} = geo.attributes;
  for (let i=0; i<position.count; i++) {
    position.setXYZ(i,...sample(uv.getX(i),uv.getY(i)));
  }
  geo.computeVertexNormals();
  return geo;
}

export const uniforms = `
uniform float tm, age, power, rim, glass, galaxy, glow;
uniform sampler2D grain;
uniform vec3 petal, light, edge;
float sq(float x){ return x*x; }
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float mist(vec2 p){return texture2D(grain,p).r;}
`;

export const vertex = `
varying vec2 st;
varying vec3 N, eye, pos;
void main() {
  st=uv;
  N=normalMatrix*normal;
  pos=position;
  vec4 mv=modelViewMatrix*vec4(position,1.);
  eye=-mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;

export function surface(shared, body, extra={}, opts={}) {
  return new T.ShaderMaterial({
    uniforms:{...shared, ...extra},
    vertexShader:vertex,
    fragmentShader:uniforms+`
      varying vec2 st;
      varying vec3 N, eye, pos;
    `+body,
    side:T.DoubleSide,
    transparent:true,
    forceSinglePass:true,
    ...opts,
  });
}

