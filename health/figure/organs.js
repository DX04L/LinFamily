// Schematic organs built from simple shapes and placed from landmarks on the model.
// Position and size are illustrative only; they are not anatomical data.
import * as THREE from 'three';
import {organPalette as palette} from './organ-palette.js';

function material(color,strength=1) {
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{c:{value:new THREE.Color(color)},s:{value:strength}},
    vertexShader:`varying vec3 n,v; void main(){vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=-m.xyz; gl_Position=projectionMatrix*m;}`,
    fragmentShader:`uniform vec3 c; uniform float s; varying vec3 n,v; void main(){float d=abs(dot(normalize(n),normalize(v)));
    gl_FragColor=vec4(c*(.06+.68*pow(1.-d,1.8))*s,1.);
    #include <colorspace_fragment>
    }`});
}
// An ellipsoid with a shaping function applied to each unit-sphere point.
function blob(rx,ry,rz,shape) {
  const g=new THREE.SphereGeometry(1,40,30), p=g.getAttribute('position'), v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);shape?.(v);p.setXYZ(i,v.x*rx,v.y*ry,v.z*rz);}
  g.computeVertexNormals(); return g;
}
const tube=(points,r,closed=false,seg=160)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),closed),seg,r,10,closed);

export function organs(a) {
  const root=new THREE.Group(), groups={}, anchors={};
  for(const k of ['brain','chest','digest','urinary','bones']){groups[k]=new THREE.Group();root.add(groups[k]);}
  // Torso cross-section at height y: centre and half sizes.
  const at=y=>{
    const s=a.slices; let i=0; while(i<s.length-2&&s[i+1][0]<y)i++;
    const t=THREE.MathUtils.clamp((y-s[i][0])/(s[i+1][0]-s[i][0]),0,1), m=k=>s[i][k]+(s[i+1][k]-s[i][k])*t;
    return {x:m(1),z:m(2),w:Math.min(m(3),.19),d:m(4)};
  };
  // Point inside the torso: x across (+ is the person's left), z from back (-1) to front (+1).
  const P=(y,x,z)=>{const s=at(y);return [s.x+x*s.w,y,s.z+z*s.d];};
  const add=(group,geometry,color,position,strength,rotation)=>{
    const m=new THREE.Mesh(geometry,material(color,strength)); m.renderOrder=3;
    if(position)m.position.set(...position); if(rotation)m.rotation.set(...rotation);
    groups[group].add(m); return m;
  };
  const N=a.notch[1], C=a.crotch[1];

  // The head is turned a little, so the brain is turned with it.
  const headZ=(a.ear[2]+a.top[2])/2, yaw=Math.atan2(a.nose[0]-a.top[0],a.nose[2]-headZ);
  groups.brain.position.set(a.top[0],a.top[1]-.062,headZ); groups.brain.rotation.y=yaw;
  for(const side of [-1,1]) add('brain',blob(.034,.038,.068,v=>{
    const w=1+.09*Math.sin(v.x*11+v.y*7)*Math.sin(v.y*13-v.z*9)*Math.sin(v.z*12+v.x*5); v.multiplyScalar(w);
    if(v.x*side<0)v.x*=.12;
  }),palette.brain,[side*.008,0,-.004],.48);

  for(const side of [-1,1]) add('chest',blob(.058,.118,.062,v=>{
    const taper=1-.45*Math.max(0,v.y); v.x*=taper; v.z*=taper;
    if(v.y<-.55)v.y=-.55-(v.y+.55)*.25-(v.x*side)*.12;
    if(v.x*side<0)v.x*=side>0?.35:.55;
  }),palette.lung,P(N-.13,side*.46,-.05),.38);
  const heart=P(N-.155,.14,.28);
  add('chest',blob(.047,.062,.042,v=>{const t=(1-v.y)/2; v.x*=1-.5*t*t; v.z*=1-.4*t*t; v.x+=.12*v.y*v.y;}),palette.heart,heart,1.05,[0,0,.55]);
  add('chest',tube([[heart[0]-.01,heart[1]+.035,heart[2]-.005],P(N-.085,0,.15),P(N-.075,.12,-.1),P(N-.13,.1,-.45),P(N-.3,.05,-.4),P(C+.21,.02,-.3)],.011),palette.heart,null,.65);
  add('chest',tube([P(N+.07,0,.2),P(N,0,.1),P(N-.07,0,-.05)],.01),palette.airway,null,.5);
  for(const side of [-1,1]) add('chest',tube([P(N-.07,0,-.05),P(N-.11,side*.3,-.05)],.007),palette.airway,null,.5);

  add('digest',blob(.092,.052,.06,v=>{v.y*=1-.55*(v.x+1)/2; v.y+=.25*v.x;}),palette.liver,P(N-.285,-.33,.18),.5);
  const stomach=P(N-.32,.36,.22);
  add('digest',tube([P(N-.25,.08,0),P(N-.28,.34,.1),P(N-.32,.5,.2),P(N-.365,.3,.3),P(N-.365,0,.3)],.027),palette.stomach,null,.6);
  add('digest',tube([P(N+.02,0,-.15),P(N-.12,0,-.2),P(N-.25,.08,0)],.008),palette.stomach,null,.5);
  const lo=C+.11, hi=N-.37;
  add('digest',tube([P(lo,-.5,.15),P((lo+hi)/2,-.62,.1),P(hi,-.55,.2),P(hi+.015,0,.45),P(hi,.55,.2),P((lo+hi)/2,.62,.05),P(lo,.45,0),P(lo-.04,.1,-.05),P(lo-.07,0,-.15)],.022,false,200),palette.bowel,null,.45);
  // Small intestine: a few well-spaced S-bends, so the additive glow does not pile up.
  const coil=[], rows=4, top=hi-.028, step=(top-lo-.004)/(rows-1);
  for(let r=0;r<rows;r++){const y=top-r*step, d=r%2?-1:1; coil.push(P(y,-.34*d,.2),P(y-.004,0,.34),P(y,.34*d,.2));}
  add('digest',tube(coil,.008,false,240),palette.intestine,null,.38);

  for(const side of [-1,1]){
    const y=N-.35+(side<0?-.012:0);
    add('urinary',blob(.028,.052,.022,v=>{if(v.x*side<0)v.x*=1-.45*(1-v.y*v.y);}),palette.urinary,P(y,side*.42,-.42),.56,[0,0,side*-.16]);
    add('urinary',tube([P(y-.03,side*.3,-.38),P(C+.19,side*.2,-.2),P(C+.11,side*.06,0)],.004),palette.urinary,null,.5);
  }
  add('urinary',blob(.03,.027,.028),palette.urinary,P(C+.095,0,.1),.36);

  const bone=palette.bone;
  for(let y=C+.13,i=0;y<a.chin[1]+.02;y+=.026,i++){
    const p=y<N+.02?P(y,0,-.55):[a.top[0]*.5,y,at(1.52).z-.025];
    add('bones',new THREE.CylinderGeometry(.017,.018,.018,14),bone,p,.36);
  }
  add('bones',tube([P(N-.01,0,.62),P(N-.09,0,.68),P(N-.19,0,.6)],.008),bone,null,.4);
  for(let i=0;i<9;i++){
    const y=N-.015-i*.027, front=i<6?.66:.58-(i-5)*.09, open=i<6?0:(i-5)*.16;
    for(const side of [-1,1]) add('bones',tube([P(y+.02,side*.06,-.5),P(y+.012,side*.5,-.55),P(y-.012,side*(.68+Math.min(i,3)*.03),-.05),P(y-.035,side*.55,.45),P(y-.045,side*(.12+open),front)],.0042,false,60),bone,null,.37);
  }
  for(const side of [-1,1]) add('bones',tube([P(C+.19,side*.08,-.45),P(C+.21,side*.62,-.3),P(C+.16,side*.66,.05),P(C+.08,side*.4,.2),P(C+.045,side*.05,.35)],.009),bone,null,.4);

  anchors.heart=heart; anchors.stomach=stomach;
  anchors.thigh=[a.crotch[0]-.115,C-.19,at(.84).z+.07];
  return {root,groups,anchors};
}
