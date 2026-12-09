const assert=require('node:assert/strict'),E=require('./engine.js');
let s=E.create(480);s.spawn=999;const step=(keys,n=1)=>{for(let i=0;i<n;i++)E.step(s,1/60,keys)};
step({right:true},30);assert(s.p.x>48);step({jump:true},10);assert(s.p.y<E.Y[0]);step({},65);assert.equal(s.p.floor,0);
s.p.x=E.ladder(s,0);step({up:true},65);assert.equal(s.p.floor,1);
const x=s.p.x;E.resize(s,700);assert(Math.abs(s.p.x-x*700/480)<1e-6);
s.p.floor=4;s.p.y=E.Y[4];s.p.x=s.w*.8;step({});assert.equal(s.event,'next');assert(s.score>=500);
s=E.create();s.spawn=999;s.barrels.push({x:s.p.x,y:s.p.y-E.R,floor:0,dir:1,vy:0});step({});assert.equal(s.event,'lost');
s=E.create();for(let i=0;i<1200;i++)E.step(s,1/60,{});assert(s.barrels.length>0||s.event==='lost');
console.log('Donkey Kong engine smoke passed');

// Traverse all four ladders and reach the rescue target without obstacles.
s=E.create(480);s.spawn=999;for(let i=0;i<4;i++){s.p.x=E.ladder(s,i);step({up:true},60);assert.equal(s.p.floor,i+1)}s.p.x=s.w*.75;step({right:true},15);assert.equal(s.event,'next');

const geometry={height:920,ys:[878,780,682,584,486,388,290,192,94]};s=E.create(1400,1,geometry);s.spawn=999;assert.equal(s.ys.length,9);for(let i=0;i<s.ys.length-1;i++){s.p.x=E.ladders(s,i)[0];for(let j=0;j<100&&s.p.floor!==i+1;j++)step({up:true});assert.equal(s.p.floor,i+1)}s.p.x=s.w*.80;step({});assert.equal(s.event,'next');console.log('SuperGame floors reachable');
