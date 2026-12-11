const test=require('node:test'), a=require('node:assert/strict');
const {ease,pose,direction}=require('../../js/pinky-appearance.v36.js');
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
