// Shared 3D body illustration engine. Build-time consumer supplies mesh data and metadata.
// The figure is a fixed illustration: it never changes with the user's data.
import * as THREE from 'three';
import {LineSegments2} from 'three/examples/jsm/lines/LineSegments2.js';
import {LineSegmentsGeometry} from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import {LineMaterial} from 'three/examples/jsm/lines/LineMaterial.js';
import {organs} from './organs.js';

// Camera zoom is inverse: factor below 1 enlarges the figure. Keep finite bounded values.
export function clampBodyZoom(current,factor,immersive=false) {
  return Number.isFinite(factor)&&factor>0?THREE.MathUtils.clamp(current*factor,.2,immersive?1.8:1.15):current;
}
export async function createBody(host,{data,meta,fit=1.16}) {
  if(typeof DecompressionStream==='undefined')throw Error('no gzip');
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),20000);
  let CFG, raw;
  try {
    const [metaRes,res]=await Promise.all([fetch(meta,{signal:controller.signal}),fetch(data,{signal:controller.signal})]);
    if(!metaRes.ok||!res.ok)throw Error('model '+metaRes.status+'/'+res.status);
    [CFG,raw]=await Promise.all([metaRes.json(),res.arrayBuffer()]);
  } finally {clearTimeout(timer);}
  // A server may already have undone the gzip layer.
  if(new Uint8Array(raw,0,2).join()==='31,139')raw=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const get=(k,T)=>new T(raw.slice(CFG.meta[k][0],CFG.meta[k][0]+CFG.meta[k][1]));
  const pos=k=>{const q=get(k,Uint16Array),o=new Float32Array(q.length);for(let i=0;i<q.length;i++)o[i]=q[i]/CFG.s+CFG.lo[i%3];return o;};

  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setClearColor(0,0);
  const canvas=renderer.domElement; canvas.className='fig-canvas';
  canvas.setAttribute('role','img'); canvas.setAttribute('aria-label','3D 人形示意，左右拖曳可旋轉');
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(20,1,.05,60);

  const VS=`attribute float cr; varying vec3 n,v; varying float c; void main(){vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=-m.xyz; c=cr; gl_Position=projectionMatrix*m;}`;
  const fill=new THREE.ShaderMaterial({vertexShader:VS,transparent:true,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,uniforms:{op:{value:.93}},
    fragmentShader:`uniform float op; varying vec3 n,v; void main(){float d=abs(dot(normalize(n),normalize(v))); float l=max(dot(normalize(n),normalize(vec3(-.35,.45,.8))),0.);
    vec3 solid=vec3(.0018,.026,.033)+vec3(.001,.048,.055)*l*l+vec3(.001,.035,.04)*(1.-d);
    // Bright cyan glass only when the skin is translucent; the original opaque skin and organs are unchanged.
    vec3 glass=vec3(.025,.20,.27)+vec3(.012,.14,.16)*l*l+vec3(.02,.10,.13)*(1.-d);
    gl_FragColor=vec4(mix(glass,solid,smoothstep(.30,.86,op)),op);
    #include <colorspace_fragment>
    }`});
  const rim=new THREE.ShaderMaterial({vertexShader:VS,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{k:{value:1}},
    fragmentShader:`uniform float k; varying vec3 n,v; varying float c; void main(){float d=abs(dot(normalize(n),normalize(v)));
    vec3 col=vec3(.03,.80,.76)*pow(1.-d,2.6)*.6+vec3(.35,1.,.95)*pow(1.-d,7.)*.3+vec3(.04,.62,.60)*c*c*.45; gl_FragColor=vec4(col*k,1.);
    #include <colorspace_fragment>
    }`});

  const skin=new THREE.Group(), muscle=new THREE.Group(), grid=new THREE.Group(); scene.add(skin,muscle,grid);
  function mesh(p,i,cr,dim) {
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(p,3));
    g.setAttribute('cr',new THREE.BufferAttribute(cr||new Uint8Array(p.length/3),1,true)); g.setIndex(new THREE.BufferAttribute(i,1)); g.computeVertexNormals();
    let edge=rim; if(dim){edge=rim.clone();edge.uniforms.k.value=.25;}
    const a=new THREE.Mesh(g,fill),b=new THREE.Mesh(g,edge); a.renderOrder=1; b.renderOrder=4; skin.add(a,b);
  }
  mesh(pos('pos'),get('idx',Uint32Array),get('cr',Uint8Array));
  mesh(pos('epos'),get('eidx',Uint32Array),null,true);
  const lines=[];
  function fat(group,key,color,width,opacity) {
    const g=new LineSegmentsGeometry(); g.setPositions(pos(key));
    const m=new LineMaterial({color,linewidth:width,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false});
    const l=new LineSegments2(g,m); l.renderOrder=5; l.userData={width,opacity}; group.add(l); lines.push(l);
  }
  fat(muscle,'edge',0x40e8dc,1.15,.34); fat(muscle,'fib',0x1cc4c0,.75,.22); fat(muscle,'fine',0x18b4b4,.55,.15);
  fat(muscle,'face',0x58f4e6,.9,.4); fat(grid,'grid',0x12a0a0,.6,.09);
  const inner=organs(CFG.anchors); scene.add(inner.root); inner.root.visible=false;

  const H=CFG.height, ref=Math.atan2(CFG.cam.pos[0],CFG.cam.pos[2]);
  const views={ref:[ref,H/2,1],front:[0,H/2,1],side:[-Math.PI/2,H/2,1],back:[Math.PI,H/2,1],face:[-.45,H-.14,.2]};
  let az=ref, ty=H/2, zoom=1, spin=false, moving=false, last=0, idle=0, raf=0, dead=false, skinOpacity=.93, slow=false, frames=0, spent=0;
  const listeners=[];
  let immersive=false, previousView=null;
  const zoomBy=factor=>{zoom=clampBodyZoom(zoom,factor,immersive);nudge();};
  function draw(now) {
    raf=0; if(dead)return;
    const dt=last?Math.min((now-last)/1000,.1):0; last=now;
    if(spin)az+=dt*.65;                       // about ten seconds a turn, whatever the frame rate
    const active=spin||now<idle;
    // Same picture while turning. Only a device averaging under 30 fps draws fewer pixels; lines and grid never hide.
    if(!active)frames=spent=0;else{spent+=dt;if(++frames===20){if(spent>.68)slow=true;frames=spent=0;}}
    const low=active&&slow; if(low!==moving){moving=low;resize(false);}
    const w=host.clientWidth,h=host.clientHeight; if(!w||!h)return;
    const span=H*THREE.MathUtils.clamp(fit,1.05,1.3)*zoom, dist=span/2/Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    camera.position.set(Math.sin(az)*dist,ty,Math.cos(az)*dist); camera.lookAt(0,ty,0); camera.updateMatrixWorld();
    try {renderer.render(scene,camera);} catch(error) {api.onlost?.(error);return;}
    listeners.forEach(f=>f());
    if(active)queue();else last=0;
  }
  function queue(){if(!raf&&!dead)raf=requestAnimationFrame(draw);}
  function nudge(ms=200){idle=performance.now()+ms;queue();}
  function resize(redraw=true) {
    const w=host.clientWidth,h=host.clientHeight; if(!w||!h)return;
    const pr=Math.min(devicePixelRatio,moving?1.25:2);
    renderer.setPixelRatio(pr); renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
    const k=THREE.MathUtils.clamp(h/900,.55,1.2);
    for(const l of lines){l.material.resolution.set(w,h);l.material.linewidth=l.userData.width*k;}
    if(redraw)queue();
  }

  // Sideways drag turns, two fingers zoom. In immersive mode vertical drag pans the view;
  // outside it vertical swipes remain page scrolls.
  const touch=new Map(); let pinch=0;
  canvas.addEventListener('pointerdown',e=>{touch.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId);pinch=0;});
  canvas.addEventListener('pointermove',e=>{
    const p=touch.get(e.pointerId); if(!p)return;
    if(touch.size===1){
      az-=(e.clientX-p[0])*.012;
      if(immersive&&host.clientHeight)ty=THREE.MathUtils.clamp(ty+(e.clientY-p[1])*H*fit*zoom/host.clientHeight,-.1*H,1.1*H);
    }
    touch.set(e.pointerId,[e.clientX,e.clientY]);
    if(touch.size===2){const [a,b]=[...touch.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch&&d>0)zoom=clampBodyZoom(zoom,pinch/d,immersive);pinch=d;}
    nudge();
  });
  for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,e=>{touch.delete(e.pointerId);pinch=0;});
  canvas.addEventListener('wheel',e=>{
    if(!immersive)return;
    e.preventDefault();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?host.clientHeight:1);
    zoomBy(Math.exp(THREE.MathUtils.clamp(delta,-250,250)*.002));
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(!immersive)return;
    if(e.key==='+'||e.key==='=')zoomBy(.88);
    else if(e.key==='-'||e.key==='_')zoomBy(1.14);
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){az+=(e.key==='ArrowLeft'?1:-1)*.18;nudge();}
    else if(e.key==='ArrowUp'||e.key==='ArrowDown'){ty=THREE.MathUtils.clamp(ty+(e.key==='ArrowUp'?-1:1)*.05*H,-.1*H,1.1*H);nudge();}
    else return;
    e.preventDefault();
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();api.onlost?.();});

  function fade() {
    const shown=inner.root.visible, o=shown?Math.min(skinOpacity,.22):skinOpacity;
    fill.uniforms.op.value=o; fill.depthWrite=o>.6; rim.uniforms.k.value=(.45+.55*o)*(shown?.8:1);
    for(const l of lines)l.material.opacity=l.userData.opacity*(shown?.4:1);
  }
  host.append(canvas);
  const observer=new ResizeObserver(()=>resize()); observer.observe(host);
  const api={
    canvas,
    view(name){if(views[name]){[az,ty,zoom]=views[name];queue();}},
    setImmersive(on){
      on=!!on;if(on===immersive)return;
      if(on){previousView=[az,ty,zoom];canvas.tabIndex=0;canvas.setAttribute('aria-label','3D 人形示意，拖曳旋轉與上下移動，雙指或滾輪縮放');}
      else{if(previousView)[az,ty,zoom]=previousView;previousView=null;canvas.removeAttribute('tabindex');canvas.setAttribute('aria-label','3D 人形示意，左右拖曳可旋轉');}
      immersive=on;touch.clear();pinch=0;resize();
    },
    zoomBy,
    spin(on){spin=on;last=0;queue();},
    layer(name,on){({skin,muscle,grid,organs:inner.root})[name].visible=on;fade();queue();},
    organ(name,on){inner.groups[name].visible=on;queue();},
    skin(value){skinOpacity=value;fade();nudge();},
    anchor(name){
      const p=new THREE.Vector3(...inner.anchors[name]).project(camera);
      return {x:(p.x+1)/2*host.clientWidth,y:(1-p.y)/2*host.clientHeight};
    },
    onframe(f){listeners.push(f);queue();},
    dispose(){if(dead)return;dead=true;if(raf)cancelAnimationFrame(raf);observer.disconnect();renderer.dispose();canvas.remove();}
  };
  resize();
  return api;
}
