// Execute the actual pure date functions extracted from QT/index.html; no DOM or network.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function fn(name){const start=source.indexOf('function '+name+'(');const end=source.indexOf('\n}',start);return source.slice(start,end+2)}
const build=new Function('recent','$',fn('weekStart')+'\n'+fn('adjacentDate')+'\nreturn {weekStart,adjacentDate}');
test('Sunday starts week, Monday same week',()=>{const f=build([],()=>({dateTime:''}));assert.equal(f.weekStart('2026-12-13'),'2026-12-13');assert.equal(f.weekStart('2026-12-14'),'2026-12-13');assert.equal(f.weekStart('2027-01-01'),'2026-12-27')});
test('missing today and missing middle date navigate across weeks',()=>{let date='2026-12-14';const f=build(['2026-12-13','2026-12-11','2026-12-07'].map(date=>({date})),()=>({dateTime:date}));assert.equal(f.adjacentDate(-1).date,'2026-12-13');assert.equal(f.adjacentDate(1),undefined);date='2026-12-12';assert.equal(f.adjacentDate(-1).date,'2026-12-11');assert.equal(f.adjacentDate(1).date,'2026-12-13');date='2026-12-07';assert.equal(f.adjacentDate(-1),undefined)});
