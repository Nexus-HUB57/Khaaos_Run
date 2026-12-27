import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newGait, advanceGait } from '../src/game3d/gait.js';
import { landingRoute } from '../src/shared/zuLanding.js';
const read=(p)=>readFileSync(new URL(p,import.meta.url),'utf8');
test('G100: sprint sim 30Hz render 60fps não congela fase',()=>{
 const g=newGait(); advanceGait(g,{x:0,z:0,dt:1/60});
 let x=0; for(let i=0;i<120;i++){ if(i%2===1)x+=7.38/30; advanceGait(g,{x,z:0,dt:1/60}); }
 assert.ok(g.phase>10,`phase=${g.phase}`); assert.ok(g.speed>1.2);
});
test('G100: rota naval nasce no mar e encalha no spawn',()=>{
 const r=landingRoute({x:-224,z:-134}); assert.equal(r.x1,-224); assert.ok(Math.hypot(r.x0,r.z0)>Math.hypot(r.x1,r.z1));
});
test('G100: sem paraquedas/montanha preta e filme devolve câmera',()=>{
 assert.match(read('../src/game3d/main3d.js'),/wantChute = .*&& !this\.#isLandingMode\(\)/);
 assert.match(read('../src/game3d/world3d.js'),/Ckesalth.*Arukheea.*return/);
 assert.match(read('../src/game3d/liveActionEntry3d.js'),/onDone\?\.\(\)/);
 assert.match(read('../src/game3d/worldmarks3d.js'),/const SEGS = 11/);
});
