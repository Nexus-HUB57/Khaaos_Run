import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { AuthService, hashPassword, hasRole } from '../server/auth.js';
import { DurableJsonStore } from '../server/store.js';
import { DistributedRateLimiter, SharedMemoryRateStore } from '../server/rateLimit.js';
import { chooseRegion, chooseRoom } from '../server/matchmaking.js';
import { createAuthoritativeServer } from '../server/server.js';

// Guarda anti-hang (baseline 12/12/2026): sem timeout, uma promise de
// match_found/resumed pendente travou o arquivo por 534s e esticou a
// suíte para 11,6 min. Espera com prazo + diagnóstico do que chegou.
function waitForWsMessage(ws, type, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const seen = [];
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`timeout ${timeoutMs}ms aguardando '${type}'; recebidas: [${seen.join(', ')}]`));
    }, timeoutMs);
    const onMessage = (raw) => {
      const m = JSON.parse(raw);
      seen.push(m.type);
      if (m.type === type) { cleanup(); resolve(m); }
    };
    const onError = (err) => { cleanup(); reject(err); };
    const onClose = (code) => { cleanup(); reject(new Error(`ws fechou (code ${code}) aguardando '${type}'; recebidas: [${seen.join(', ')}]`)); };
    const cleanup = () => {
      clearTimeout(timer);
      ws.off('message', onMessage);
      ws.off('error', onError);
      ws.off('close', onClose);
    };
    ws.on('message', onMessage);
    ws.on('error', onError);
    ws.on('close', onClose);
  });
}

test('auth: senha, token assinado e RBAC',()=>{const auth=new AuthService({secret:'secret',users:[{id:'1',username:'admin',role:'admin',region:'sa-east',passwordHash:hashPassword('pw','fixed')} ]});const bad=auth.login('admin','no');assert.equal(bad,null);const logged=auth.login('admin','pw');assert.ok(logged.token);const user=auth.verify(logged.token);assert.equal(user.username,'admin');assert.equal(hasRole(user,'admin'),true);assert.equal(hasRole({...user,role:'player'},'admin'),false);});
test('persistência: sessão sobrevive à recriação do store',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kr-store-'));const file=path.join(dir,'state.json');const a=new DurableJsonStore(file);a.setSession('resume-1',{userId:'u1',roomId:'r1',expiresAt:Date.now()+10000});const b=new DurableJsonStore(file);assert.equal(b.getSession('resume-1').roomId,'r1');fs.rmSync(dir,{recursive:true,force:true});});
test('rate limit: duas instâncias compartilham contador atômico',()=>{const shared=new SharedMemoryRateStore();const a=new DistributedRateLimiter({store:shared,limit:3,windowMs:10000,prefix:'test'});const b=new DistributedRateLimiter({store:shared,limit:3,windowMs:10000,prefix:'test'});assert.equal(a.allow('player').allowed,true);assert.equal(b.allow('player').allowed,true);assert.equal(a.allow('player').allowed,true);assert.equal(b.allow('player').allowed,false);});
test('matchmaking: escolhe região e sala compatível',()=>{assert.equal(chooseRegion('eu-west',{ 'eu-west':220,'us-east':80 }),'us-east');const rooms=new Map([['r',{region:'sa-east',players:new Map([['p',{}]]),capacity:4,started:false}]]);assert.equal(chooseRoom(rooms,'sa-east',4).region,'sa-east');});
test('healthz e readyz: liveness e readiness sem autenticação',{timeout:20000},async()=>{const app=createAuthoritativeServer({port:0,adminToken:'legacy'});await new Promise(r=>app.server.listen(0,r));const port=app.server.address().port;const response=await fetch(`http://127.0.0.1:${port}/healthz`);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');const body=await response.json();assert.equal(body.status,'ok');assert.equal(typeof body.uptimeMs,'number');assert.equal(typeof body.ticks,'number');assert.equal(typeof body.rooms,'number');assert.equal('token' in body,false);const readiness=await fetch(`http://127.0.0.1:${port}/readyz`);assert.equal(readiness.status,200);const readyBody=await readiness.json();assert.equal(readyBody.status,'ready');assert.equal(readyBody.checks.sessionStore,true);assert.equal(readyBody.checks.rateStore,true);assert.equal(typeof readyBody.latencyMs.sessionStore,'number');assert.equal(typeof readyBody.latencyMs.rateStore,'number');await app.close();});
test('integração: login HTTP, RBAC admin, websocket autenticado e reconexão',{timeout:20000},async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kr-auth-'));const auth=new AuthService({secret:'integration-secret',users:[{id:'u1',username:'player',role:'player',region:'us-east',passwordHash:hashPassword('pass','salt')},{id:'a1',username:'admin',role:'admin',region:'us-east',passwordHash:hashPassword('admin','salt')} ]});const app=createAuthoritativeServer({port:0,auth,store:new DurableJsonStore(path.join(dir,'state.json')),adminToken:'legacy'});await new Promise(resolve=>app.server.listen(0,resolve));const port=app.server.address().port;const login=await fetch(`http://127.0.0.1:${port}/auth/login`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'player',password:'pass'})});assert.equal(login.status,200);const {token}=await login.json();const adminToken=auth.login('admin','admin').token;const adminMetrics=await fetch(`http://127.0.0.1:${port}/admin/metrics`,{headers:{authorization:`Bearer ${adminToken}`}});assert.equal(adminMetrics.status,200);const first=new WebSocket(`ws://127.0.0.1:${port}/ws?token=${token}`);const found=await waitForWsMessage(first,'match_found');assert.ok(found.resumeToken);first.close();await new Promise(r=>setTimeout(r,30));const resumed=new WebSocket(`ws://127.0.0.1:${port}/ws?token=${token}&resume=${found.resumeToken}`);const resumedMessage=await waitForWsMessage(resumed,'resumed');assert.equal(resumedMessage.roomId,found.roomId);resumed.close();await app.close();fs.rmSync(dir,{recursive:true,force:true});});

test('horizontal: duas réplicas compartilham rate limit por identidade',{timeout:20000},async()=>{const shared=new SharedMemoryRateStore();const auth=new AuthService({secret:'horizontal',users:[{id:'u1',username:'load',role:'player',region:'sa-east',passwordHash:hashPassword('pass','salt')} ]});const a=createAuthoritativeServer({port:0,auth,rateStore:shared,adminToken:'legacy'}),b=createAuthoritativeServer({port:0,auth,rateStore:shared,adminToken:'legacy'});await Promise.all([new Promise(r=>a.server.listen(0,r)),new Promise(r=>b.server.listen(0,r))]);const token=auth.login('load','pass').token;const pa=a.server.address().port,pb=b.server.address().port;const one=new WebSocket(`ws://127.0.0.1:${pa}/ws?token=${token}`),two=new WebSocket(`ws://127.0.0.1:${pb}/ws?token=${token}`);await Promise.all([waitForWsMessage(one,'match_found'),waitForWsMessage(two,'match_found')]);for(let i=0;i<20;i++){one.send(JSON.stringify({type:'input',input:{seq:i+1,dx:0,dy:0,aimX:550,aimY:330}}));two.send(JSON.stringify({type:'input',input:{seq:i+1,dx:0,dy:0,aimX:550,aimY:330}}));}await new Promise(r=>setTimeout(r,100));assert.ok(a.metrics.rateLimited+b.metrics.rateLimited>0);one.close();two.close();await Promise.all([a.close(),b.close()]);});
