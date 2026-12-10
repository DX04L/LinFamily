(function(R){'use strict';
const classic={blocks:[320,480],maze:[420,460],platform:[420,500],kong:[336,448],mario:[448,416],crossing:[364,476],grid:[420,480],vector:[480,360],racing:[480,360],paddle:[420,500],shooter:[380,480]};
function world(game,mode,w,h){if(mode==='original'){const a=classic[game.engine]||[420,480];return {w:a[0],h:a[1]}}w=Math.max(1,w);h=Math.max(1,h);const scale=Math.max(Math.min(1,Math.min(w,h)/480),Math.max(w,h)/2400);return {w:Math.max(1,Math.round(w/scale)),h:Math.max(1,Math.round(h/scale))}}
function resolution(mode,w,h,dpr,world){const scale=Math.min(w/world.w,h/world.h);const cw=Math.max(1,Math.round(world.w*scale)),ch=Math.max(1,Math.round(world.h*scale));const ratio=mode==='original'?Math.min(1,336/cw):Math.min(3,dpr||1);return {cw,ch,pw:Math.max(1,Math.round(cw*ratio)),ph:Math.max(1,Math.round(ch*ratio))}}
function storageKey(id,mode,w,h){return 'lf-retro-v1-'+id+'-'+mode+(mode==='super'||mode==='adaptive'?'-'+w+'x'+h:'')}
const api={world,resolution,storageKey};R.GameViewport=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);