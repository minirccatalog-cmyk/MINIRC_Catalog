import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { handle } from '../api/admin.js';
const origin='https://example.invalid';
const env={MINIRC_GOOGLE_CLIENT_ID:'fixture-id',MINIRC_ADMIN_EMAIL:'owner@example.invalid',MINIRC_ADMIN_ORIGIN:origin,MINIRC_SESSION_SECRET:'x'.repeat(64),MINIRC_BRIDGE_TOKEN:'y'.repeat(64),MINIRC_GAS_URL:'https://script.google.com/macros/s/fixture/exec'};
const req=(action,body,cookie='',from=origin)=>new Request(origin+'/api/admin?action='+action,body===undefined?{headers:{cookie}}:{method:'POST',headers:{cookie,origin:from,'content-type':'application/json'},body:JSON.stringify(body)});
const cookieOf=(r,name)=>r.headers.getSetCookie().find(v=>v.startsWith(name+'=')).split(';')[0];
const session=await handle(req('session'),env);assert.equal(session.status,200);
const {nonce}=await session.json(),challenge=cookieOf(session,'__Host-minirc-nonce');
const verify=async()=>({email:'owner@example.invalid',email_verified:true,sub:'fixture',nonce});
assert.equal((await handle(req('rpc',{method:'adminPreview',args:[]}),env)).status,401);
assert.equal((await handle(req('login',{credential:'fixture'},challenge,'https://evil.invalid'),env,verify)).status,403);
assert.equal((await handle(req('login',{credential:'fixture'},challenge),env,async()=>({...await verify(),email:'other@example.invalid'}))).status,403);
assert.equal((await handle(req('login',{credential:'fixture'},challenge),env,async()=>({...await verify(),nonce:'wrong'}))).status,403);
const login=await handle(req('login',{credential:'fixture'},challenge),env,verify);assert.equal(login.status,200);
const sessionCookie=cookieOf(login,'__Host-minirc-admin');assert.ok(login.headers.getSetCookie()[0].includes('HttpOnly'));
const bridge=async(url,o)=>{assert.equal(url,env.MINIRC_GAS_URL);const e=JSON.parse(o.body);assert.equal(e.signature,createHmac('sha256',env.MINIRC_BRIDGE_TOKEN).update(e.payload).digest('base64url'));const p=JSON.parse(e.payload);assert.equal(p.method,'adminPreview');assert.deepEqual(p.args,['มอเตอร์ 🔧',1]);assert.equal(/[^\x00-\x7f]/.test(e.payload),false);assert.equal(e.token,undefined);return Response.json({ok:true,result:{total:0}})};
assert.equal((await handle(req('rpc',{method:'doPost',args:[]},sessionCookie),env,verify,bridge)).status,400);
assert.equal((await handle(req('rpc',{method:'adminPreview',args:[]},sessionCookie+'bad'),env,verify,bridge)).status,401);
const r=await handle(req('rpc',{method:'adminPreview',args:['มอเตอร์ 🔧',1]},sessionCookie),env,verify,bridge);assert.deepEqual(await r.json(),{result:{total:0}});
assert.equal((await handle(req('session'),{})).status,503);
const direct=await handle(req('rpc',{method:'adminList',args:['',1]},sessionCookie),env,verify,async(url,o)=>{
 assert.match(url,/workers\.dev\/api\/admin-d1\/rpc$/);
 assert.equal(o.headers.Authorization,'Bearer '+createHmac('sha256',env.MINIRC_BRIDGE_TOKEN).update('MINIRC-D1-v1').digest('hex'));
 return Response.json({ok:true,result:{total:14}})
});
assert.equal((await direct.json()).result.total,14);
const logout=await handle(req('logout',{},sessionCookie),env);assert.ok(logout.headers.getSetCookie()[0].includes('Max-Age=0'));
console.log('PASS: Vercel auth fixture, email/nonce validation, CSRF origin, signed cookie, allowlist, signed GAS request, unconfigured fail-closed, logout.');
