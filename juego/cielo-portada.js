/* Cielo de la portada: anochecer con luna, estrellas que titilan y nubes que pasan. Un solo rectángulo detrás de todo; se quita al jugar */
import * as THREE from 'three';
export function crearCielo(scene) {
  const col = c => ({ value: new THREE.Color(c) }), u = { t: { value: 0 }, asp: { value: 1.7 }, a: col('#30247c'), b: col('#8f4fc4'), c: col('#ff8f70'), d: col('#ffd9a0'), nube: col('#ffb7a6'), sombra: col('#7a4bb0'), luna: { value: new THREE.Vector2(0.86, 0.83) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, fog: false, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy*2.,1.,1.);}',
    fragmentShader: `varying vec2 q;uniform float t,asp;uniform vec3 a,b,c,d,nube,sombra;uniform vec2 luna;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float estrella(vec2 p,float e){vec2 i=floor(p*e),f=fract(p*e)-.5;float k=h(i);if(k<.86)return 0.;vec2 o=(vec2(h(i+3.),h(i+7.))-.5)*.6;float r=length(f-o),br=.45+.55*sin(t*(1.2+k*3.)+k*90.);return smoothstep(.09,.0,r)*br+smoothstep(.3,.0,abs(f.x-o.x)+abs(f.y-o.y)*6.)*.3*br*step(.96,k)+smoothstep(.3,.0,abs(f.y-o.y)+abs(f.x-o.x)*6.)*.3*br*step(.96,k);}
void main(){float y=q.y;vec3 s=mix(d,c,smoothstep(.16,.36,y));s=mix(s,b,smoothstep(.32,.64,y));s=mix(s,a,smoothstep(.6,1.,y));vec2 p=vec2(q.x*asp,q.y);
s+=vec3(1.,.95,.8)*(estrella(p,13.)+estrella(p+4.3,22.)*.7)*smoothstep(.5,.75,y);
vec2 l=p-vec2(luna.x*asp,luna.y);float r=length(l);s+=vec3(1.,.82,.55)*.42*exp(-r*5.)*(.92+.08*sin(t*.9));float cr=n(l*26.)*.5+n(l*60.)*.2;s=mix(s,vec3(1.,.93,.74)-cr*.13,smoothstep(.082,.079,r));
for(int k=0;k<2;k++){float z=float(k);vec2 w=vec2(p.x*(1.5+z)+t*(.035+.03*z),y*(5.2+z*2.)-z*3.);float g=n(w)*.6+n(w*2.3+1.7)*.3+n(w*5.1)*.13;float f=smoothstep(.56,.74,g)*smoothstep(.42,.6,y)*smoothstep(1.05,.8,y)*(.62-.2*z);s=mix(s,mix(sombra,nube,smoothstep(.55,.95,g+(1.-y)*.35)),f);}
gl_FragColor=vec4(s,1.);
#include <colorspace_fragment>
}` });
  const M = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); M.frustumCulled = false; M.renderOrder = -1000; scene.add(M);
  return { mover(t, asp) { u.t.value = t; u.asp.value = asp; u.luna.value.set(asp < 1 ? 0.8 : 0.88, asp < 1 ? 0.93 : 0.84); }, quitar() { scene.remove(M); M.geometry.dispose(); m.dispose(); } };
}
