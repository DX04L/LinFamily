// The personal-Worker launcher is the only Brain Dump entry on LF; retired DX/diagnostic paths stay gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, access} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
test('index.html loads only the native Pinky launcher, on the canonical LF origin',async()=>{
 const index=await read('index.html');
 assert.equal(index.match(/brain-dump\/pinky-launcher\.js\?v=\d+/g)?.length,1);
 assert.match(index,/location\.origin === 'https:\/\/linfamily\.pages\.dev' \? '\/brain-dump\/pinky-launcher\.js/);
 for(const old of ['lf-dump.js','lf-brain-dump-probe.js','lf-brain-dump-auth.js','dump=probe','dump-auth'])assert.ok(!index.includes(old),old);
});
test('launcher talks only to the LF gateway, never to DX',async()=>{
 const launcher=await read('brain-dump/pinky-launcher.js');
 assert.match(launcher,/fetch\('\/api\/brain-dump-text'/);
 assert.ok(!launcher.includes('clc-dx04'));
 assert.ok(!/\/api\/dump\b/.test(launcher));
});
test('retired Brain Dump files are not served',async()=>{
 for(const path of ['js/lf-dump.js','js/lf-brain-dump-probe.js','js/lf-brain-dump-auth.js','functions/api/brain-dump.js','functions/api/brain-dump-auth.js','brain-dump/index.html','brain-dump/pinky-text.js'])
  await assert.rejects(access(new URL(path,root)),path);
});
