import http from 'node:http';
import { AuthService, PostgresStore, cookieConfig, sessionCookie, validateMutationSecurity } from './auth.js';

export function createHttpServer({auth, origins=[], cookieConfig:ck=cookieConfig(process.env), env=process.env, logger=console}={}) {
 if(!auth)throw new Error('auth_required');
 const cookie=(token,maxAge)=>sessionCookie(token,ck,maxAge);
 const json=(res,status,obj,headers={})=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers});res.end(JSON.stringify(obj));};
 const empty=(res,status,headers={})=>{res.writeHead(status,{'cache-control':'no-store',...headers});res.end();};
 async function body(req){let s='';for await(const c of req){s+=c;if(Buffer.byteLength(s)>16384)throw new Error('bad_json');}if(!s)return {};try{const b=JSON.parse(s);if(!b||typeof b!=='object'||Array.isArray(b))throw 0;return b;}catch{throw new Error('bad_json');}}
 const tokenFrom=req=>{const m=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(ck.name+'='));return m?decodeURIComponent(m.slice(ck.name.length+1)):null;};
 const server=http.createServer(async(req,res)=>{try{
  const origin=req.headers.origin,allowed=Boolean(origin&&origins.includes(origin));
  if(req.method==='OPTIONS'){
   if(!allowed){empty(res,204,{'vary':'Origin'});return;}
   res.writeHead(204,{'access-control-allow-origin':origin,'access-control-allow-credentials':'true','access-control-allow-methods':'GET, POST, DELETE, OPTIONS','access-control-allow-headers':'Content-Type, X-CSRF-Token','access-control-max-age':'600','vary':'Origin','cache-control':'no-store'});res.end();return;
  }
  const cors=allowed?{'access-control-allow-origin':origin,'access-control-allow-credentials':'true','vary':'Origin'}:{'vary':'Origin'};
  const url=new URL(req.url,'http://localhost'),mut=['POST','PUT','PATCH','DELETE'].includes(req.method);
  if(mut&&!validateMutationSecurity({origin,allowedOrigins:origins,contentType:req.headers['content-type']||'',csrfHeader:req.headers['x-csrf-token']})){json(res,403,{error:'origin_or_csrf_rejected'},cors);return;}
  if(req.method==='GET'&&url.pathname==='/health'){json(res,200,{ok:true},cors);return;}
  if(req.method==='POST'&&url.pathname==='/v1/register'){const b=await body(req);await auth.register(b);json(res,202,{accepted:true},cors);return;}
  if(req.method==='POST'&&url.pathname==='/v1/login'){const b=await body(req),r=await auth.login(b.email,b.password);if(!r.ok){json(res,401,{error:'invalid_credentials'},cors);return;}json(res,200,{user:r.user},{...cors,'set-cookie':cookie(r.token,Math.floor(auth.sessionTtl()/1000))});return;}
  if(req.method==='POST'&&url.pathname==='/v1/logout'){await auth.logout(tokenFrom(req));empty(res,204,{...cors,'set-cookie':cookie('',0)});return;}
  if(req.method==='GET'&&url.pathname==='/v1/session'){const u=await auth.current(tokenFrom(req));json(res,u?200:401,u?{user:{id:u.id,email:u.email,name:u.name}}:{error:'unauthenticated'},cors);return;}
  if(req.method==='POST'&&url.pathname==='/v1/email/verification/request'){const b=await body(req);await auth.requestVerification(b.email);json(res,202,{accepted:true},cors);return;}
  if(req.method==='POST'&&url.pathname==='/v1/email/verify'){const b=await body(req);json(res,200,{verified:await auth.consumeEmail(b.token)},cors);return;}
  if(req.method==='POST'&&url.pathname==='/v1/password/recovery'){const b=await body(req);await auth.requestRecovery(b.email);json(res,202,{accepted:true},cors);return;}
  if(req.method==='POST'&&url.pathname==='/v1/password/reset'){const b=await body(req);json(res,200,{updated:await auth.resetPassword(b.token,b.password)},cors);return;}
  if(req.method==='DELETE'&&url.pathname==='/v1/account'){const u=await auth.current(tokenFrom(req));if(!u){json(res,401,{error:'unauthenticated'},cors);return;}await auth.deleteAccount(u.id);empty(res,204,{...cors,'set-cookie':cookie('',0)});return;}
  if(req.method==='POST'&&url.pathname==='/v1/oidc/google/start'){const b=await body(req);const r=await auth.oidcStart(b);json(res,200,{authorizationUrl:r.url},{...cors,'set-cookie':`khaaos_oidc_state=${r.state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`});return;}
  if(req.method==='GET'&&url.pathname==='/v1/oidc/google/callback'){const state=url.searchParams.get('state'),saved=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('khaaos_oidc_state='))?.split('=').slice(1).join('=');if(!state||state!==saved){json(res,400,{error:'oidc_rejected'},cors);return;}const r=await auth.oidcCallback({code:url.searchParams.get('code'),state});res.writeHead(303,{'location':env.OIDC_SUCCESS_REDIRECT||'/','cache-control':'no-store',...cors,'set-cookie':[cookie(r.token,Math.floor(auth.sessionTtl()/1000)),'khaaos_oidc_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0']});res.end();return;}
  json(res,404,{error:'not_found'},cors);
 }catch(e){const origin=req.headers.origin,errCors=origin&&origins.includes(origin)?{'access-control-allow-origin':origin,'access-control-allow-credentials':'true','vary':'Origin'}:{'vary':'Origin'};if(e.message==='bad_json'){json(res,400,{error:'invalid_json'},errCors);return;}const status=e.message==='registration_closed'||e.message==='mail_unavailable'?503:['age_confirmation_required','current_acceptance_required','invalid_input','invalid_password'].includes(e.message)?400:500;if(status===500)logger.error?.('platform_auth_error',e.message);json(res,status,{error:status===500?'internal_error':e.message},errCors);}});return server;
}

if(process.env.NODE_ENV!=='test'&&import.meta.url===`file://${process.argv[1]}`){
 const env=process.env,origins=(env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean);
 if(!env.DATABASE_URL)throw new Error('DATABASE_URL is required');
 const {Pool}=await import('pg');const ck=cookieConfig(env),pool=new Pool({connectionString:env.DATABASE_URL,ssl:env.PGSSL==='disable'?false:{rejectUnauthorized:true}});
 const cfg={termsVersion:env.TERMS_VERSION,privacyVersion:env.PRIVACY_VERSION,sessionTtlMs:Number(env.SESSION_TTL_MS)||undefined,google:{clientId:env.GOOGLE_CLIENT_ID,clientSecret:env.GOOGLE_CLIENT_SECRET,redirectUri:env.GOOGLE_REDIRECT_URI}};
 const mailer=env.MAILER_MODULE?await import(new URL(env.MAILER_MODULE,'file://'+process.cwd()+'/').href).then(m=>m.default):null;
 const server=createHttpServer({auth:new AuthService({store:new PostgresStore(pool),mailer,config:cfg}),origins,cookieConfig:ck,env});
 server.listen(Number(env.PORT)||8080,env.BIND_ADDRESS||'127.0.0.1',()=>console.log('platform-auth listening'));
 process.on('SIGTERM',()=>server.close(()=>pool.end()));
}
