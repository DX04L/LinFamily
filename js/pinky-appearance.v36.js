/*! Pinky-L 3.6 / D「正面不停頓（97 姿勢）」. LF desktop visual adapter.
 * Source: pinky-l-3.6-turn-test-i.html. Preserves native menu, drag and visibility handlers.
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
  const pawPerspective = { pawL: { scale:1.12, shift:12 }, pawR: { scale:.97, shift:12 } };
  const stockTargets = {
    head:[490,455], earL:[182,160], earR:[836,160],
    pawL:[318,930], pawR:[662,930], body:[480,1040], tail:[920,700]
  };
  function pickPart(matches, tailAlpha, pawPadding) {
    const exact = ['head','earL','earR','pawL','pawR'].find(matches);
    if (exact) return exact;
    const onBody = matches('body');
    if (!onBody && tailAlpha>.35 && matches('tail')) return 'tail';
    if (pawPadding) {
      const l=pawPadding('pawL'), r=pawPadding('pawR');
      if (l!==r) return l ? 'pawL' : 'pawR';
    }
    return onBody ? 'body' : undefined;
  }
  function limbRotation(name, a, b) {
    let degrees = Math.atan2(b,a)*180/Math.PI;
    if (name !== 'tail') degrees = Math.max(-14,Math.min(14,degrees*.50));
    return [degrees,...limbPivots[name]];
  }
  // Reserve all four native wheel slots, even when a shortcut is temporarily hidden.
  // Native R=88, chord=69, and bottom padding=52; head half-height=24.
  function dockBottomClearance() {
    const reach=88*Math.sin(3*Math.asin(69/(2*88)));
    return Math.ceil(24+52+reach);
  }
  // The uppermost dot needs 36px of centre clearance; the dock top is 24px above its centre.
  function dockTopClearance() {
    const reach=88*Math.sin(3*Math.asin(69/(2*88)));
    return Math.ceil(36+reach-24);
  }
  function smallMenuShift(anchor, centres, lo, hi) {
    if (!centres.length || centres.length>2 || !centres.every(Number.isFinite)) return 0;
    const first = Math.min(...centres), last = Math.max(...centres);
    const shift = anchor - (first+last)/2;
    if (last-first>hi-lo) return 0; // Let the original layout handle impossibly small viewports.
    return Math.max(lo-first,Math.min(hi-last,shift));
  }
  // The stock engine intentionally moves the body on a paw touch. Keep that reaction's
  // state, timings and cooldown; distinguish its visible support from the selected limb.
  const supportWeight = .58;
  const clickParts={pawL:-22,pawR:22,tail:29,earL:-9,earR:9,head:-7,body:5};
  const clickSlop=type=>type==='mouse'?6:10;
  function shortPartClick(press, release) {
    if (!press || press.id!==release.id || press.cancelled || !Object.hasOwn(clickParts,press.part)) return false;
    const dt=release.at-press.at;
    return dt>=0 && dt<(press.type==='mouse'?700:300) &&
      Math.hypot(release.x-press.x,release.y-press.y)<=clickSlop(press.type);
  }
  function interactionMotion(part, t, kind='hover') {
    const paw = part==='pawL'||part==='pawR';
    if (!(paw || part==='tail' || kind==='click'&&Object.hasOwn(clickParts,part)) || t<0 || t>1) return {body:supportWeight, accent:0};
    const body=.13+(supportWeight-.13)*smooth((t-.72)/.28);
    const p=t*1.9; // Anchored flick and small spring-back.
    const peak=kind==='click'?clickParts[part]:paw?(part==='pawL'?-17:17):0;
    const accent=peak*(p<.57 ? Math.sin(Math.PI*p/.57) : p<1 ? -.20*Math.sin(Math.PI*(p-.57)/.43) : 0);
    return {body,accent:accent||0};
  }
  function coordinatedAngle(part, nativeAngle, torsoAngle, localPart, accent) {
    const near = part==='pawL', tail=part==='tail';
    if (localPart===part && !tail && accent) return accent;
    const w=localPart && localPart!==part ? .15 : 1;
    const beat=localPart ? 0 : torsoAngle*(tail ? -.24 : near ? .26 : -.22);
    const angle=nativeAngle*w+beat;
    return Math.max(tail?-25:-14,Math.min(tail?25:14,angle));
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
  if (typeof module !== 'undefined' && module.exports) { module.exports = { ease, pose, direction, limbRotation, smallMenuShift, dockBottomClearance, dockTopClearance, pawPerspective, pickPart, interactionMotion, coordinatedAngle, shortPartClick }; return; }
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
    const groups = {}; const textures = [], hitShapes = {};
    function group(id, p) { const g = element('g', {}, p);groups[id] = g;return g; }
    function part(id, p) { return group(id + 'Motion', group(id,p)); }
    function paw(id, parent) {
      const p=group(id+'Perspective',group(id,parent));
      return group(id+'Motion',p);
    }
    function hitShape(id, d, parent, transform) {
      if (folded) return;
      const n=element('path', {d, fill:'transparent', 'pointer-events':'none', 'data-pinky36-hit':id}, parent);
      // Pointer events still belong to the native button. Only the hover hit test
      // reads this invisible halo (~6 CSS px beyond the paw at resting size).
      if (id==='pawL'||id==='pawR') {
        n.setAttribute('stroke','transparent');
        n.setAttribute('stroke-width','48');
        n.setAttribute('stroke-linejoin','round');
      }
      if (transform) n.setAttribute('transform',transform);
      hitShapes[id]=n;
    }
    const orientation = group('orientation', mapped);
    const rig = group('rigMotion', orientation);
    if (!folded) {
      const body = group('bodyMotion',rig);
      const tail=part('tail',body), torso=group('torso',body), near=paw('pawL',body), far=paw('pawR',body);
      raster(tail,'tail.webp',19,391,161.365,197);
      hitShape('tail','M180 580 C118 573 99 540 92 489 C87 459 65 447 44 441 C21 432 27 402 49 398 C102 391 137 432 137 470 C137 528 139 540 180 550Z',tail);
      textures.push(texture(torso,'body',147,455,281,187));
      hitShape('body','M151 551 C154 506 210 457 286 460 C370 457 423 508 423 553 C420 603 360 645 284 644 C211 643 153 599 151 551Z',torso);
      raster(near,'paw-left.webp',253,559,78,72);
      hitShape('pawL','M247 579 Q259 555 284 564 Q321 573 322 606 Q318 632 291 632 Q256 624 247 579Z',near,'translate(9 -2)');
      textures.push(texture(far,'paw',350,558,73,72));
      hitShape('pawR','M350 584 Q360 557 384 560 Q419 565 422 602 Q420 630 384 630 Q354 625 350 584Z',far);
    }
    const head = group('headAccent',group('headMotion',rig));
    const left = group('earLAccent',part('earL',head)), right = group('earRAccent',part('earR',head));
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
    const shell=group('shell',head);
    textures.push(texture(shell,'head',43,114,477,326));
    hitShape('earL','M48 123 C49 83 64 59 94 63 C139 66 182 105 211 145 C155 165 108 223 78 284 C55 249 41 169 48 123Z',left);
    hitShape('earR','M307 129 C343 92 401 51 429 51 C464 51 476 91 472 148 C471 199 464 228 451 249 C409 190 362 156 307 129Z',right);
    hitShape('head','M45 332 C45 292 83 237 119 199 C170 146 224 116 286 116 C348 116 404 153 452 211 C490 257 516 307 516 337 C516 403 429 437 282 438 C135 438 45 403 45 332 Z',shell);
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
    let index=-1,lastPose=-1,lastMirror=null,reaction=null;
    const view = {m,svg,hitShapes,
      react(part, now, kind='hover') {
        if (reduced.matches || !(kind==='click'?Object.hasOwn(clickParts,part):['pawL','pawR','tail'].includes(part))) return;
        const until=kind==='click'?1100:part==='tail'?2600:1800;
        if (kind==='click' || !reaction || reaction.part!==part || now-reaction.at>=reaction.until) reaction={part,at:now,until,kind};
      },
      clearReaction() { reaction=null; },
      paint(v,now){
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
        // Perspective is strongest at either resting three-quarter view, neutral straight on.
        // Apply it outside the limb motion so its attachment point moves with the artwork.
        for (const [id,look] of Object.entries(pawPerspective)) {
          const [x,y]=limbPivots[id], weight=1-p.body;
          const scale=1+(look.scale-1)*weight;
          pivot(groups[id+'Perspective'],x,y,scale,scale,look.shift*weight,0);
        }
      }
      }
      for (const [k,node] of Object.entries(skills)) {
        if (!folded && (k==='body'||Object.hasOwn(limbPivots,k))) continue;
        update(native[k],node,t=>{
        if (!folded) return map(t);
        const a=foldPivot[k]; if(!a)return '';
        const dx=k==='head'?t.e-60:0, dy=k==='head'?t.f-56:0;
        return new DOMMatrix().translate(dx*2.85,dy*2.85).translate(...a).multiply(new DOMMatrix([t.a,t.b,t.c,t.d,0,0])).translate(-a[0],-a[1]).toString();
        });
      }
      if (!folded) {
        if (reaction && (now-reaction.at>=reaction.until || reduced.matches)) reaction=null;
        const local=reaction?.part||'';
        const beat=interactionMotion(local,reaction?(now-reaction.at)/reaction.until:1,reaction?.kind);
        const click= reaction?.kind==='click';
        const clickAngle=part=>click&&local===part?beat.accent:0;
        for(const [part,[x,y]] of Object.entries({head:[287.5,285],earL:[150,217],earR:[406,211]})) {
          const node=groups[part+'Accent'], value='rotate('+clickAngle(part)+' '+x+' '+y+')';
          if (node.getAttribute('transform')!==value) node.setAttribute('transform',value);
        }
        const b=matrix(native.body), w=beat.body;
        const bodyAngle=Math.atan2(b.b,b.a)*180/Math.PI;
        const transform=(node,css)=>{if (node.getAttribute('transform')!==css) node.setAttribute('transform',css);};
        transform(groups.bodyMotion,map(new DOMMatrix([
          1+(b.a-1)*w,b.b*w,b.c*w,1+(b.d-1)*w,b.e*w,b.f*w
        ]))+' rotate('+clickAngle('body')+' 285 543)');
        for (const [part,node] of Object.entries({pawL:groups.pawLMotion,pawR:groups.pawRMotion,tail:groups.tailMotion})) {
          const old=matrix(native[part]), [a,x,y]=limbRotation(part,old.a,old.b);
          const value=part==='tail'
            ? (click && local==='tail' && beat.accent ? beat.accent : a + (local ? 0 : bodyAngle*-.24))
            : coordinatedAngle(part,a,bodyAngle,local,beat.accent);
          // Keep the existing anatomical pivot; never translate either paw or tail.
          transform(node,'rotate('+value+' '+x+' '+y+')');
        }
        if (svg.dataset.pinky36Reaction!==local) svg.dataset.pinky36Reaction=local;
        const reactionKind=reaction?.kind||'';
        if (svg.dataset.pinky36ReactionKind!==reactionKind) svg.dataset.pinky36ReactionKind=reactionKind;
      }
      // Native full-body gaze follows screen X; undo the artwork mirror on that offset.
      if (lastMirror !== p.mirror) { lastMirror=p.mirror; attrs.delete(gaze); }
      update(native.gaze,gaze,t=>'translate('+t.e*(folded?2.2:(p.mirror?-1.08:1.08))+' '+t.f*(folded?2.2:1.08)+')');
      moveEye('eyeL',eyeL);moveEye('eyeR',eyeR);
    }};
    visuals.set(svg,view);return view;
  }
  function hit(view,x,y,hover) {
    const global = new DOMPoint(x,y);
    // Follow the painted SVG path through perspective, mirroring, and its live motion.
    // Keep the transparent art pointer-events off; the native button still controls all gestures.
    const within=(name,mode)=>{
      const path=view.hitShapes[name], matrix=path?.getScreenCTM();
      if (!matrix || typeof path[mode] !== 'function') return false;
      return path[mode](global.matrixTransform(matrix.inverse()));
    };
    const key=pickPart(name=>within(name,'isPointInFill'),pose(aim).tailAlpha,
      hover ? name=>within(name,'isPointInStroke') : null);
    const rect=view.svg.getBoundingClientRect();
    if (!key) return { point:[rect.left-40,rect.top-40] };
    const [tx,ty]=stockTargets[key];
    return { key, point:[rect.left+(tx-40)/1006*rect.width,rect.top+(ty-30)/1400*rect.height] };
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
          const target=view?hit(view,x,y,method==='hover'):{point:[x,y]};
          const result=original.apply(this,[...target.point,...rest]);
          // Use the native reaction state as acceptance, preserving each part cooldown.
          const k=target.key;
          if (method==='hover'&&view&&['pawL','pawR','tail','body'].includes(k)) {
            const state=cat.state();
            if ((k==='pawL'&&state.handL==='wave')||(k==='pawR'&&state.handR==='wave')||(k==='tail'&&state.tailMode==='tickle')) view.react(k,performance.now());
            // An accepted torso hover takes over immediately, rather than waiting for
            // the preceding paw/tail's native effect to expire on its own.
            if (k==='body'&&state.bodyMode==='wiggle'&&state.headMode==='bounce') view.clearReaction();
          }
          return result;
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
      if (folded || bodyReady) scene(svg,folded).paint(aim,now);
    }
    if (!reduced.matches || menuOpen) frameId=requestAnimationFrame(tick);
  }
  function preload(files){return Promise.all(files.map(name=>{const image=new Image();return new Promise((ok,fail)=>{image.onload=()=>image.decode ? image.decode().then(ok,fail) : ok();image.onerror=fail;image.src=asset(name);});}));}
  const wake = () => { if (!frameId && (headReady || main?.getAttribute('aria-expanded')==='true') && !document.hidden) frameId=requestAnimationFrame(tick); };
  // Constrain both vertical limits of the docked visual top. Keep the native inline top and saved
  // fraction as the source of truth; free/dragged positions are untouched.
  const dockStyles=document.createElement('style');
  const dockSelector='.cab-main:is(.cab-l,.cab-r):not(.cab-lift)[data-lf-pinky-dock]';
  dockStyles.textContent=dockSelector+'{top:max(8px,min(max(var(--lf-pinky-native-top),'+dockTopClearance()+'px),calc(100% - '+dockBottomClearance()+'px - env(safe-area-inset-bottom,0px))))!important}'
    +dockSelector+'.cab-open{transition-property:width,border-radius,left,transform}';
  document.head.appendChild(dockStyles);
  function syncDockTop() {
    const top=main?.style.top;
    if (!top || !Number.isFinite(parseFloat(top))) return;
    if (main.style.getPropertyValue('--lf-pinky-native-top') !== top) main.style.setProperty('--lf-pinky-native-top',top);
    if (!main.hasAttribute('data-lf-pinky-dock')) main.setAttribute('data-lf-pinky-dock','');
  }
  root.addEventListener('resize',()=>{
    // Stock resize lays out synchronously after writing a new inline top.
    // Reflow an already-open edge menu once the mirrored top is current.
    if (main?.getAttribute('aria-expanded')!=='true' || !main.matches(dockSelector)) return;
    requestAnimationFrame(()=>{
      if (main?.getAttribute('aria-expanded')!=='true' || !main.matches(dockSelector)) return;
      syncDockTop();
      const api=root.CLCAssist?.get();
      if (api?.el===main) api.update('copy-link',{});
    });
  });
  function check() {
    syncDockTop();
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
    candidate.addEventListener('pointerenter',syncDockTop,true);
    candidate.addEventListener('click',syncDockTop,true);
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
  // Listen without taking over native click, menu, double-click, drag or focus.
  // The trusted click must follow a matching short pointer gesture on a visible full-body part.
  let partDown=null, partUp=null;
  const pointEvent=e=>({id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now()});
  document.addEventListener('pointerdown',e=>{
    if (!e.isTrusted || !e.isPrimary) return;
    partDown=partUp=null;
    if (!main || e.button!==0 || !main.contains(e.target)) return;
    const svg=main.querySelector('svg.cab-cat-svg[data-pinky36="body"]'), view=visuals.get(svg);
    if (!view || !svg.getClientRects().length || svg.getBoundingClientRect().width===0) return;
    const part=hit(view,e.clientX,e.clientY,false).key;
    if (part) partDown={...pointEvent(e),part,type:e.pointerType,view};
  },true);
  document.addEventListener('pointermove',e=>{
    if (e.isTrusted && partDown?.id===e.pointerId && Math.hypot(e.clientX-partDown.x,e.clientY-partDown.y)>clickSlop(partDown.type)) partDown.cancelled=true;
  },true);
  document.addEventListener('pointercancel',e=>{
    if(e.isTrusted && partDown?.id===e.pointerId) partDown=partUp=null;
  },true);
  document.addEventListener('pointerup',e=>{
    if (!e.isTrusted || partDown?.id!==e.pointerId) return;
    const up=pointEvent(e);
    partUp=shortPartClick(partDown,up) ? {...partDown, releaseAt:up.at} : null;
    partDown=null;
  },true);
  document.addEventListener('click',e=>{
    if (!e.isTrusted) return;
    const take=partUp;
    partUp=null;
    if (!take || e.detail!==1 || !main?.contains(e.target) || performance.now()-take.releaseAt>500 ||
        typeof e.pointerId==='number' && e.pointerId!==take.id || !take.view.svg.isConnected) return;
    take.view.react(take.part,performance.now(),'click');
  },true);
  document.addEventListener('visibilitychange',wake);
  reduced.addEventListener?.('change',wake);
})(typeof window === 'undefined' ? globalThis : window);
