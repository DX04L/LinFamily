/*! Pinky-L 3.6 / D「正面不停頓（97 姿勢）」. LF desktop visual adapter.
 * Source: pinky-l-3.6-turn-test-i.html. Does not own menus, drag, docking, or visibility.
 */
(function (root) {
  'use strict';
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const inRange = (x, a, b) => smooth((x - a) / (b - a));
  function ease(t) {
    const ramp = .22, vmax = 1 / (1 - ramp);
    t = clamp(t);
    if (t > 1 - ramp) return 1 - ease(1 - t);
    if (t < ramp) {
      const u = t / ramp;
      return vmax * ramp * (u * u * u - .5 * u * u * u * u);
    }
    return vmax * (t - ramp / 2);
  }
  function pose(v) {
    v = clamp(v);
    const mirror = v > .5;
    const half = mirror ? 2 * (1 - v) : 2 * v;
    const inv = .5 - Math.sin(Math.asin(1 - 2 * clamp(half)) / 3);
    const phase = half + (inv - half) * .7 * smooth((half - .35) / .45);
    return { mirror, half, tile: Math.round(phase * 48), body: clamp((half - .07) / .93), tailAlpha: 1 - inRange(half, .42, .76) };
  }
  // Keep cat reactions driven by the stock engine; retain only endpoint rotations.
  const limbPivots = { pawL: [290,577], pawR: [385,575], tail: [162,572] };
  function limbRotation(name, a, b) {
    let degrees = Math.atan2(b,a)*180/Math.PI;
    if (name !== 'tail') degrees = Math.max(-14,Math.min(14,degrees*.50));
    return [degrees,...limbPivots[name]];
  }
  function smallMenuShift(anchor, centres, lo, hi) {
    if (!centres.length || centres.length>2 || !centres.every(Number.isFinite)) return 0;
    const first = Math.min(...centres), last = Math.max(...centres);
    const shift = anchor - (first+last)/2;
    if (last-first>hi-lo) return 0; // Let the original layout handle impossibly small viewports.
    return Math.max(lo-first,Math.min(hi-last,shift));
  }
  function direction() {
    let from = 0, to = 0, value = 0, at = 0, duration = 0, ready = false;
    return (x, middle, now, still) => {
      if (!ready) { ready = true; from = to = value = x > middle ? 1 : 0; }
      if (duration) value = from + (to - from) * ease((now - at) / duration);
      const next = x === middle ? to : Number(x > middle);
      if (next !== to) {
        from = value; to = next; at = now; duration = Math.max(650, 2050 * Math.abs(to - from));
      }
      if (still) { value = from = to; duration = 0; }
      return value;
    };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { ease, pose, direction, limbRotation, smallMenuShift }; return; }
  const script = document.currentScript;
  if (!script || root.__lfPinky36Installed) return;
  root.__lfPinky36Installed = true;
  const base = new URL('pinky-36/', script.src);
  const ns = 'http://www.w3.org/2000/svg';
  const atlases = {
    head: [320, 220], body: [240, 160], ear: [144, 170], paw: [100, 99]
  };
  const headFiles = ['head-atlas.webp','ear-atlas.webp','ear-left.webp'];
  const bodyFiles = ['body-atlas.webp','paw-atlas.webp','tail.webp','paw-left.webp'];
  const asset = name => new URL(name, base).href;
  const reduced = root.matchMedia('(prefers-reduced-motion: reduce)');
  const originalCat = root.PinkyCat;
  const motion = direction();
  const visuals = new WeakMap();
  let seq = 0, headReady = false, bodyReady = false, headLoading = false, bodyLoading = false, frameId = 0, main = null, aim = 0;
  let mainObserver, safeProbe, shortArc;
  function element(name, attrs, parent) {
    const n = document.createElementNS(ns, name);
    for (const [a, v] of Object.entries(attrs || {})) n.setAttribute(a, v);
    if (parent) parent.appendChild(n);
    return n;
  }
  const pivot = (node, x, y, sx, sy, dx = 0, dy = 0) =>
    node.setAttribute('transform', 'translate(' + dx + ' ' + dy + ') translate(' + x + ' ' + y + ') scale(' + sx + ' ' + sy + ') translate(' + -x + ' ' + -y + ')');
  function raster(parent, file, x, y, w, h) {
    return element('image', { href: asset(file), x, y, width:w, height:h, preserveAspectRatio:'none' }, parent);
  }
  function texture(parent, name, x, y, w, h) {
    const [tw, th] = atlases[name];
    const node = element('svg', { x, y, width:w, height:h, overflow:'hidden', preserveAspectRatio:'none', viewBox:'0 0 ' + tw + ' ' + th }, parent);
    raster(node, name + '-atlas.webp', 0, 0, tw * 7, th * 7);
    return { node, tw, th };
  }
  function setTile(texture, idx) {
    const { node, tw, th } = texture;
    node.setAttribute('viewBox', [(idx % 7) * tw, Math.floor(idx / 7) * th, tw, th].join(' '));
  }
  function scene(svg, folded) {
    if (visuals.has(svg)) return visuals.get(svg);
    const tag = 'p36-' + (++seq);
    const visible = Array.from(svg.children).filter(n => n.tagName.toLowerCase() !== 'defs');
    const layer = element('g', {'data-pinky36-art':'', 'pointer-events':'none', 'aria-hidden':'true'}, svg);
    const m = folded ? new DOMMatrix([.242,0,0,.242,-9.575,-4.4]) : new DOMMatrix([1.8,0,0,1.8,23,7]);
    const mapped = element('g', {transform:m.toString()}, layer);
    const defs = element('defs', {}, mapped);
    const scan = element('pattern', {id:tag+'scan', width:5, height:6, patternUnits:'userSpaceOnUse'}, defs);
    element('rect',{width:5,height:3.8,fill:'#ff83d5'},scan);
    element('rect',{width:5,height:1.1,fill:'#fff0fa'},scan);
    const glow = element('filter',{id:tag+'glow',x:'-60%',y:'-70%',width:'220%',height:'240%'},defs);
    element('feGaussianBlur',{stdDeviation:5},glow);
    const groups = {}; const textures = [];
    function group(id, p) { const g = element('g', {}, p);groups[id] = g;return g; }
    function part(id, p) { return group(id + 'Motion', group(id,p)); }
    const orientation = group('orientation', mapped);
    const rig = group('rigMotion', orientation);
    if (!folded) {
      const body = group('bodyMotion',rig);
      raster(part('tail',body),'tail.webp',19,391,161.365,197);
      textures.push(texture(group('torso',body),'body',147,455,281,187));
      raster(part('pawL',body),'paw-left.webp',253,559,78,72);
      textures.push(texture(part('pawR',body),'paw',350,558,73,72));
    }
    const head = group('headMotion',rig);
    const left = part('earL',head), right = part('earR',head);
    for (const [side, p, d] of [
      ['l',left,'M82 213 Q115 187 150 161 L200 142 Q219 150 217 177 L174 254 Q151 278 119 287 Q89 293 86 261Z'],
      ['r',right,'M335 139 Q376 157 410 183 L459 214 Q476 240 454 268 Q432 290 402 273 L348 221 Q322 184 335 139Z']
    ]) {
      const g=element('linearGradient',{id:tag+'root'+side,x1:side==='l'?0:1,y1:0,x2:side==='l'?1:0,y2:1},defs);
      [['0','#eee0f4'],['.6','#c8a9d2'],['1','#a88aaf']].forEach(([offset,color])=>element('stop',{offset,'stop-color':color},g));
      element('path',{d,fill:'url(#'+tag+'root'+side+')'},p);
    }
    raster(left,'ear-left.webp',45,54,176,226);
    textures.push(texture(right,'ear',311,48,176,226));
    textures.push(texture(group('shell',head),'head',43,114,477,326));
    const gaze = group('gaze',head);
    function eye(which, x) {
      const outer=group(which+'Offset',gaze), eye=group(which,outer);
      outer.setAttribute('transform','translate('+x+' 300)');
      const halo=element('path',{fill:'#ff37ac',filter:'url(#'+tag+'glow)'},eye);
      const ink=element('path',{fill:'url(#'+tag+'scan)'},eye);
      return {halo,ink};
    }
    const eyeL=eye('eyeL',211),eyeR=eye('eyeR',364);
    for (const old of visible) old.style.opacity = '0';
    svg.dataset.pinky36 = folded ? 'head' : 'body';
    if (folded) svg.style.setProperty('--cab-facing', '1');
    const native = {};
    const select = (id, foldedId) => svg.querySelector(folded ? '[data-e="'+foldedId+'"]' : '[data-n="'+id+'"]');
    Object.assign(native, {rig: select('rig','unused'), head:select('head','head'), body:select('bodyRig','unused'),
      tail:select('tail','unused'), earL:select('leftEar','l'), earR:select('rightEar','r'), pawL:select('leftHand','unused'), pawR:select('rightHand','unused'),
      gaze:select('gaze','eyes'), eyeL:select('leftEye','le'), eyeR:select('rightEye','re')});
    const attrs = new WeakMap();
    function matrix(node) {
      const a=node?.transform?.baseVal;
      let t=new DOMMatrix();
      if (a) for(let i=0;i<a.numberOfItems;i++) t=t.multiply(a.getItem(i).matrix);
      return t;
    }
    function update(nativeNode, target, make) {
      if (!nativeNode || !target) return;
      const v=nativeNode.getAttribute('transform')||'';
      if (attrs.get(target) === v) return;
      attrs.set(target,v); target.setAttribute('transform',make(matrix(nativeNode)));
    }
    const inv=m.inverse(), map=t=>inv.multiply(t).multiply(m).toString();
    const skills = { rig:groups.rigMotion, body:groups.bodyMotion, head:groups.headMotion, tail:groups.tailMotion,
      earL:groups.earLMotion, earR:groups.earRMotion,pawL:groups.pawLMotion,pawR:groups.pawRMotion };
    const foldPivot = { head:[287.5,251],earL:[150,217],earR:[406,211] };
    function moveEye(name, to) {
      const src = native[name], target = groups[name]; if(!src) return;
      const path = src.querySelector('path'), d=path?.getAttribute('d');if(!d)return;
      if (to.ink.getAttribute('d') !== d) { to.ink.setAttribute('d',d);to.halo.setAttribute('d',d); }
      update(src,target,t=>{const z=folded ? 2.85 : .95;return new DOMMatrix([t.a*z,t.b*z,t.c*z,t.d*z,0,0]).toString();});
    }
    let index=-1,lastPose=-1,lastMirror=null;
    const view = {m,svg,paint(v){
      const p=pose(v);
      if (lastPose !== v) { lastPose=v;
      groups.orientation.setAttribute('transform',p.mirror?'translate(575 0) scale(-1 1)':'');
      if (index!==p.tile) { index=p.tile; textures.forEach(t=>setTile(t,index)); }
      pivot(groups.shell,287.5,285,1,1,6*p.half,0);
      pivot(groups.earL,150,217,1,1,16*p.half,-2*p.half);
      pivot(groups.earR,406,211,1,1,27*p.half,4*p.half);
      if (!folded) {
        pivot(groups.tail,162,572,1-.18*p.body,1-.18*p.body,173*p.body,88*p.body);
        groups.tail.setAttribute('opacity',String(p.tailAlpha));
        pivot(groups.pawL,304,597,1,1,-59*p.body);
        pivot(groups.pawR,398,597,1+.113*p.body,1+.042*p.body,-68*p.body,3*p.body);
      }
      }
      for (const [k,node] of Object.entries(skills)) update(native[k],node,t=>{
        if (!folded && Object.hasOwn(limbPivots,k)) return 'rotate('+limbRotation(k,t.a,t.b).join(' ')+')';
        if (!folded) return map(t);
        const a=foldPivot[k]; if(!a)return '';
        const dx=k==='head'?t.e-60:0, dy=k==='head'?t.f-56:0;
        return new DOMMatrix().translate(dx*2.85,dy*2.85).translate(...a).multiply(new DOMMatrix([t.a,t.b,t.c,t.d,0,0])).translate(-a[0],-a[1]).toString();
      });
      // Native full-body gaze follows screen X; undo the artwork mirror on that offset.
      if (lastMirror !== p.mirror) { lastMirror=p.mirror; attrs.delete(gaze); }
      update(native.gaze,gaze,t=>'translate('+t.e*(folded?2.2:(p.mirror?-1.08:1.08))+' '+t.f*(folded?2.2:1.08)+')');
      moveEye('eyeL',eyeL);moveEye('eyeR',eyeR);
    }};
    visuals.set(svg,view);return view;
  }
  function hit(view,x,y) {
    const svg=view.svg;
    const m=svg.getScreenCTM();
    if (!m) return [x,y];
    const global=new DOMPoint(x,y);
    const pt=global.matrixTransform(m.inverse()).matrixTransform(view.m.inverse());
    const p=pose(aim);
    const px=p.mirror?575-pt.x:pt.x, py=pt.y;
    // Map visible 3.6 anatomy to the stock renderer's native pet/hover targets.
    // Only coordinates are remapped; the original handler and its priorities/timers remain.
    const within=(l,t,r,b)=>px>=l&&px<=r&&py>=t&&py<=b;
    let target;
    if (within(85,130,477,430)) target=[490,455];
    else if (within(47,54,204,236)) target=[182,160];
    else if (within(312,49,480,225)) target=[836,160];
    else if (within(245-59*p.body,557,333-59*p.body,638)) target=[318,930];
    else if (within(345-68*p.body,552,432-67*p.body,638)) target=[662,930];
    else if (p.tailAlpha>.35&&within(19+173*p.body,390+88*p.body,181+173*p.body,590+88*p.body)) target=[920,700];
    else if (within(148,454,428,641)) target=[480,1040];
    if (!target) {
      const rect=svg.getBoundingClientRect();
      return [rect.left-40,rect.top-40];
    }
    const rect=svg.getBoundingClientRect();
    return [rect.left+(target[0]-40)/1006*rect.width,rect.top+(target[1]-30)/1400*rect.height];
  }
  // Entrypoint supplied by the stock DX widget; returns exactly its usual API/button lifecycle.
  if (originalCat?.make) {
    const nativeMake = originalCat.make.bind(originalCat);
    originalCat.make = function (...args) {
      const cat=nativeMake(...args);
      for (const method of ['press','hover']) {
        const original=cat[method];
        cat[method]=function (x,y,...rest) {
          const view=visuals.get(cat.el);
          return original.apply(this,[...(view?hit(view,x,y):[x,y]),...rest]);
        };
      }
      return cat;
    };
  }
  function placeShortArc({items, dy, centre}) {
    for (const item of items) {
      if (!item.isConnected) continue;
      const offset='0px '+dy+'px';
      if (item.style.translate !== offset) item.style.translate=offset;
      const x=item.style.transformOrigin.split(' ')[0];
      const top=parseFloat(item.style.top);
      // CSS translate would otherwise carry the old transform pivot along with the item.
      // Keep the native horizontal pivot and the visual rail's vertical centre on enter/exit.
      if (x.endsWith('px') && Number.isFinite(top)) {
        const origin=x+' '+Math.round((centre-top-dy)*10)/10+'px';
        if (item.style.transformOrigin !== origin) item.style.transformOrigin=origin;
      }
    }
  }
  function centerExistingMenu(rect) {
    // DX already centers a three/four-slot arc and clamps it at the edges.
    // A short menu fills the top of that virtual arc; translate just those dots.
    // Native top positions, handlers, hit targets, item ordering and animation stay in DX.
    if (main.getAttribute('aria-expanded') !== 'true') {
      if (shortArc) { placeShortArc(shortArc); shortArc=null; }
      return false;
    }
    const items=Array.from(document.querySelectorAll('button.cab-item.cab-in'));
    if (!items.length || items.length>2) return true;
    if (!safeProbe) {
      safeProbe=document.createElement('div');
      safeProbe.setAttribute('aria-hidden','true');
      safeProbe.style.cssText='position:fixed;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none';
      document.body.appendChild(safeProbe);
    }
    const centres=items.map(item => parseFloat(item.style.top)+22);
    if (!centres.every(Number.isFinite)) return true;
    const dy=Math.round(smallMenuShift(rect.top + rect.height/2,centres,36,root.innerHeight-52-(safeProbe.offsetHeight||0))*10)/10;
    shortArc={items,dy,centre:(Math.min(...centres)+Math.max(...centres))/2+dy};
    placeShortArc(shortArc);
    return true;
  }
  function tick(now) {
    frameId=0;
    if (!main?.isConnected || main.hidden || document.hidden) return;
    const b=main.getBoundingClientRect();
    if (!b.width || !b.height) return;
    const menuOpen=centerExistingMenu(b);
    if (!headReady) { if (menuOpen) frameId=requestAnimationFrame(tick); return; }
    aim=motion(b.left+b.width/2,root.innerWidth/2,now,reduced.matches);
    for (const svg of main.querySelectorAll('svg.cab-eve,svg.cab-cat-svg')) {
      if (svg.closest('span')?.style.display==='none' || svg.style.display==='none') continue;
      const folded=svg.classList.contains('cab-eve');
      if (folded || bodyReady) scene(svg,folded).paint(aim);
    }
    if (!reduced.matches || menuOpen) frameId=requestAnimationFrame(tick);
  }
  function preload(files){return Promise.all(files.map(name=>{const image=new Image();return new Promise((ok,fail)=>{image.onload=()=>image.decode ? image.decode().then(ok,fail) : ok();image.onerror=fail;image.src=asset(name);});}));}
  const wake = () => { if (!frameId && (headReady || main?.getAttribute('aria-expanded')==='true') && !document.hidden) frameId=requestAnimationFrame(tick); };
  function check() {
    if (main.hidden) return;
    if (!headLoading) { headLoading=true; preload(headFiles).then(()=>{headReady=true;wake();},()=>{}); }
    if (!bodyLoading && (main.classList.contains('cab-lift') || main.classList.contains('cab-free') || main.classList.contains('cab-cat'))) {
      bodyLoading=true; preload(bodyFiles).then(()=>{bodyReady=true;wake();},()=>{});
    }
    wake();
  }
  function observe(candidate) {
    if (!candidate || candidate===main) return;
    mainObserver?.disconnect();main=candidate;
    mainObserver=new MutationObserver(check);
    mainObserver.observe(main,{attributes:true,attributeFilter:['hidden','class','style'],childList:true});
    check();
  }
  const insertion=new MutationObserver(records=>{
    if (main?.isConnected) return;
    for (const r of records) for (const node of r.addedNodes) {
      if (node.nodeType!==1) continue;
      const candidate=node.matches('.cab-main')?node:node.querySelector('.cab-main');
      if(candidate){observe(candidate);return;}
    }
  });
  insertion.observe(document.body,{childList:true,subtree:true});
  observe(document.querySelector('.cab-main'));
  document.addEventListener('visibilitychange',wake);
  reduced.addEventListener?.('change',wake);
})(typeof window === 'undefined' ? globalThis : window);
