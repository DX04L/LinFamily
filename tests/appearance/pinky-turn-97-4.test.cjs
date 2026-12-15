const test=require('node:test'), a=require('node:assert/strict');
const {ease,pose,direction,limbRotation,smallMenuShift,dockBottomClearance,dockTopClearance,pawPerspective,pickPart,interactionMotion,coordinatedAngle,shortPartClick}=require('../../js/pinky-appearance.v36.js');
test('approved D curve has no center dwell and collects 97 ordered poses',()=>{
 const seen=[];
 for(let i=0;i<=20000;i++){
   const t=i/20000,p=pose(ease(t)), k=p.mirror ? 96-p.tile : p.tile;
   if(k!==seen.at(-1)) seen.push(k);
 }
 a.deepEqual(seen,Array.from({length:97},(_,i)=>i));
 a.ok((ease(.51)-ease(.49))>(ease(.10)-ease(.08)));
 a.equal(pose(0).mirror,false);a.equal(pose(1).mirror,true);
 a.equal(pose(.5).tile,48);a.equal(pose(.5).tailAlpha,0);
 a.equal(pose(0).tailAlpha,1);a.equal(pose(1).tailAlpha,1);
});
test('crossing both directions from viewport center keeps continuity',()=>{
 const face=direction();a.equal(face(75,400,0,false),0);
 a.equal(face(400,400,1,false),0);
 a.equal(face(401,400,100,false),0);
 a.equal(face(600,400,1125,false),.5);
 a.equal(face(650,400,2150,false),1);
 a.equal(face(399,400,2200,false),1);
 a.equal(face(200,400,3225,false),.5);
 a.equal(face(100,400,4250,false),0);
});
test('reverse movement retargets at current pose and reduced-motion snaps',()=>{
 const face=direction();a.equal(face(75,400,0,false),0);
 face(401,400,100,false);const before=face(500,400,1200,false);
 a.equal(face(399,400,1200,false),before);
 a.ok(face(250,400,1500,false)<before);
 a.equal(face(200,400,1510,true),0);a.equal(face(600,400,1520,true),1);
});

test('one or two menu dots center on Pinky and clamp at viewport limits',()=>{
 a.equal(smallMenuShift(200,[139],36,470),61);
 a.equal(smallMenuShift(200,[139,200],36,470),30.5);
 a.equal(smallMenuShift(20,[36,97],36,470),0);
 a.equal(smallMenuShift(499,[360,421],36,470),49);
 a.equal(smallMenuShift(200,[100,140,180],36,470),0);
 a.equal(smallMenuShift(49,[20,81],36,47),0);
});
test('both paws only flick slightly and tail turns around its approved anatomical root',()=>{
 const angle=d=>[Math.cos(d*Math.PI/180),Math.sin(d*Math.PI/180)];
 a.deepEqual(Array.from(limbRotation('pawL',...angle(46))),[14,290,577]);
 a.deepEqual(Array.from(limbRotation('pawR',...angle(-46))),[-14,385,575]);
 a.ok(Math.abs(limbRotation('pawL',...angle(12))[0]-6)<1e-8);
 const [t,x,y]=limbRotation('tail',...angle(14));
 a.ok(Math.abs(t-14)<1e-8);
 a.deepEqual([x,y],[162,572]);
});

test('scoped visible part picking selects each paw and rejects hidden tail or transparent pixels',()=>{
 for(const part of ['pawL','pawR','tail','earL','earR','body','head']) a.equal(pickPart(k=>k===part,1),part);
 a.equal(pickPart(k=>k==='tail',.3),undefined);
 a.equal(pickPart(()=>false,1),undefined);
 a.equal(pickPart(k=>k==='pawL'||k==='body',1),'pawL');
 a.equal(pickPart(k=>k==='body'||k==='tail',1),'body');
});
test('perspective makes near paw larger, far paw smaller, with paired rightward offsets',()=>{
 a.ok(pawPerspective.pawL.scale>1.08 && pawPerspective.pawL.scale<=1.15);
 a.ok(pawPerspective.pawR.scale>=.86 && pawPerspective.pawR.scale<1);
 a.equal(pawPerspective.pawL.shift,pawPerspective.pawR.shift);
 a.ok(pawPerspective.pawL.shift>0 && pawPerspective.pawL.shift<18);
});

test('accepted paw hover emphasizes only that rooted paw while holding torso calmer',()=>{
 const left=interactionMotion('pawL',.15),right=interactionMotion('pawR',.15);
 a.ok(left.accent<-13&&right.accent>13&&left.body<=.14&&right.body<=.14);
 a.equal(coordinatedAngle('pawL',4,5,'pawL',left.accent),left.accent);
 a.ok(Math.abs(coordinatedAngle('pawR',4,5,'pawL',left.accent))<2);
 a.equal(interactionMotion('pawL',1).accent,0);
 a.equal(interactionMotion('pawL',1).body,interactionMotion('body',0).body);
});
test('a body-wide beat coordinates both paws subtly without changing tail or paw anatomical pivots',()=>{
 const l=coordinatedAngle('pawL',0,5,'',0),r=coordinatedAngle('pawR',0,5,'',0);
 a.ok(l>0&&l<2&&r<0&&r>-2);
 a.ok(coordinatedAngle('pawL',14,8,'',0)<=14);
 a.deepEqual(Array.from(limbRotation('tail',1,0)),[0,162,572]);
 a.ok(pawPerspective.pawR.scale>.91&&pawPerspective.pawR.scale<1&&pawPerspective.pawL.scale>1);
});

test('only hover can forgive nearby paw edges without stealing exact parts',()=>{
 const body = k=>k==='body', nearL = k=>k==='pawL', tail = k=>k==='tail';
 a.equal(pickPart(body,1), 'body');
 a.equal(pickPart(body,1,nearL), 'pawL');
 a.equal(pickPart(k=>k==='earL'||body(k),1,nearL), 'earL');
 a.equal(pickPart(k=>k==='pawR'||body(k),1,nearL), 'pawR');
 a.equal(pickPart(tail,1,nearL), 'tail');
 a.equal(pickPart(body,1,()=>true), 'body');
 a.equal(pickPart(()=>false,1,()=>false), undefined);
});

test('LF local click flick exceeds hover without changing either paw pivot',()=>{
 for (const k of ['pawL','pawR']) {
  const hover=interactionMotion(k,.15),click=interactionMotion(k,.15,'click');
  a.ok(Math.abs(hover.accent)>16 && Math.abs(hover.accent)<=17);
  a.ok(Math.abs(click.accent)>21 && Math.abs(click.accent)<=22);
  a.equal(Math.sign(click.accent),Math.sign(hover.accent));
  a.equal(coordinatedAngle(k,0,5,k,click.accent),click.accent);
  a.ok(Math.abs(coordinatedAngle(k,14,5,k==='pawL'?'pawR':'pawL',0))<2.5);
 }
 for (const k of ['tail','earL','earR','head','body']) {
  a.equal(interactionMotion(k,.15).accent,0);
  a.ok(Math.abs(interactionMotion(k,.15,'click').accent)>4);
 }
 a.equal(interactionMotion('pawL',1,'click').accent,0);
});
test('only a short same-pointer non-drag gesture qualifies for a mapped part',()=>{
 const down={id:1,x:10,y:20,at:100,part:'pawL',type:'mouse'};
 const up={id:1,x:14,y:23,at:230};
 a.ok(shortPartClick(down,up));
 a.ok(!shortPartClick(down,{...up,id:2}));
 a.ok(!shortPartClick(down,{...up,x:21}));
 a.ok(!shortPartClick({...down,cancelled:true},up));
 a.ok(!shortPartClick({...down,type:'touch'},{...up,at:400}));
 a.ok(shortPartClick({...down,type:'touch'},{...up,x:18}));
 a.ok(!shortPartClick({...down,part:'hindFoot'},up));
 a.ok(!shortPartClick(null,up));
});

test('edge docking reserves the entire native fan and no more than one rounding pixel',()=>{
 const c=dockBottomClearance();
 for(const height of [380,640,820,1080])for(const safe of [0,16,34]){
   const maxTop=height-c-safe;
   for(const requestedTop of [45,height-60,height-8]){
     const placedTop=Math.min(requestedTop,maxTop);
     const bottomDot=placedTop+24+88*Math.sin(3*Math.asin(69/(2*88)));
     a.ok(bottomDot<=height-52-safe);
     if(requestedTop<=maxTop) a.equal(placedTop,requestedTop);
     else a.ok(bottomDot>height-53-safe);
   }
 }
});

test('upper and lower docking limits preserve the full four-dot arc and valid positions',()=>{
 const reach=88*Math.sin(3*Math.asin(69/176));
 for(const height of [280,380,640,820,1080])for(const safe of [0,16,34]){
  const lo=dockTopClearance(),hi=height-dockBottomClearance()-safe;
  for(const raw of [8,20,45,95,130,height/2,height-60,height-8]){
   const top=Math.max(8,Math.min(Math.max(raw,lo),hi));
   a.ok(top>=8);
   if(hi<lo) continue; // Full-size arc cannot fit in this viewport.
   a.ok(top+24-reach>=36 && top+24+reach<=height-52-safe);
   if(raw>=lo && raw<=hi) a.equal(top,raw);
   if(raw<lo) a.equal(top,lo);
   if(raw>hi) a.equal(top,hi);
  }
 }
});
