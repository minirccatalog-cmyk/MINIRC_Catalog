import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';

const SHEET_FALLBACK_OPS = new Set(['adminStatus','adminList','adminGetProduct','adminSaveProduct','adminRemoveProduct','adminCreateCategory','adminCreateBrand','adminUploadImage','adminSetCover','adminRemoveImage','adminSiteGet','adminSiteSave','adminPostList','adminPostSave','adminPostRemove','adminShopInfoGet','adminShopInfoSave','adminEmailsList','adminEmailAdd','adminEmailRemove']);
const operations = new Set(['adminStatus','adminList','adminGetProduct','adminSaveProduct','adminRemoveProduct','adminUploadImage','adminSetCover','adminRemoveImage','adminCreateCategory','adminCreateBrand','adminSync','adminPreview','adminImport','adminSiteGet','adminSiteSave','adminSiteUploadHero','adminSiteResetHero','adminPostList','adminPostSave','adminPostUploadImage','adminPostRemoveImage','adminPostRemove','adminBoardSync','adminExternalImagesList','adminFetchExternalImage','adminReplaceExternalImage','adminImageKitUsage','adminD1Quota','adminRebuildSnapshot','adminShopInfoGet','adminShopInfoSave','adminEmailsList','adminEmailAdd','adminEmailRemove']);
const ADMIN_LOCKED_OPS = new Set(['adminEmailsList','adminEmailAdd','adminEmailRemove']);
const client = new OAuth2Client();
const SESSION='__Host-minirc-admin', NONCE='__Host-minirc-nonce', UNLOCK='__Host-minirc-admin-unlock';
const MAX=620000;
const eq=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const mac=(s,v)=>createHmac('sha256',s).update(v).digest('base64url');
function seal(value,secret){const v=Buffer.from(JSON.stringify(value)).toString('base64url');return v+'.'+mac(secret,v)}
function open(value,secret,type){try{const [v,s,...extra]=String(value||'').split('.');if(extra.length||!eq(s,mac(secret,v)))return null;const p=JSON.parse(Buffer.from(v,'base64url').toString());return p.type===type&&p.exp>Date.now()?p:null}catch{return null}}
function cookies(req){return Object.fromEntries((req.headers.get('cookie')||'').split(';').map(v=>v.trim().split(/=(.*)/s).slice(0,2)).filter(v=>v.length===2))}
function cookie(name,value,age){return name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age}
function response(data,status=200,set=[]){const h=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});for(const v of set)h.append('Set-Cookie',v);return new Response(JSON.stringify(data),{status,headers:h})}
function parseAdmins(raw){return String(raw||'').split(',').map(e=>e.trim().toLowerCase()).filter(Boolean)}
function parseOrigins(raw){return String(raw||'').split(',').map(o=>o.trim().replace(/\/+$/,'')).filter(o=>/^https:\/\/[^/\s]+$/.test(o))}
function settings(env){const admins=parseAdmins(env.MINIRC_ADMIN_EMAIL),origins=parseOrigins(env.MINIRC_ADMIN_ORIGIN);const config={clientId:env.MINIRC_GOOGLE_CLIENT_ID,owners:admins,origins,sessionSecret:env.MINIRC_SESSION_SECRET,bridgeSecret:env.MINIRC_BRIDGE_TOKEN,gasUrl:env.MINIRC_GAS_URL,passcode:String(env.MINIRC_ADMIN_PASSCODE||'')};if(!config.clientId||!config.owners.length||!config.origins.length||!config.sessionSecret||config.sessionSecret.length<43||!config.bridgeSecret||config.bridgeSecret.length<43||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(config.gasUrl||''))return null;return config}
async function d1RpcRaw(c,method,args,fetcher){const token=createHmac('sha256',c.bridgeSecret).update('MINIRC-D1-v1').digest('hex');const r=await fetcher('https://minirc-api.minirc-catalog.workers.dev/api/admin-d1/rpc',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({method,args}),redirect:'error',signal:AbortSignal.timeout(15000)});const d=await r.json();return {ok:r.ok&&d.ok,status:r.status,data:d}}
async function bridgeJson(c,method,args,fetcher){const payload=JSON.stringify({method,args,ts:Date.now(),nonce:randomBytes(18).toString('hex')}).replace(/[^\x00-\x7f]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));const signature=mac(c.bridgeSecret,payload);const r=await fetcher(c.gasUrl,{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},body:JSON.stringify({payload,signature}),redirect:'follow',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Sheet backend unavailable');return r.json()}
async function fetchExtraAdmins(c,fetcher){try{const res=await d1RpcRaw(c,'adminEmailsList',[],fetcher);if(res.ok&&Array.isArray(res.data?.result?.emails))return res.data.result.emails.map(x=>String(x.email||'').trim().toLowerCase()).filter(Boolean)}catch{}try{const sd=await bridgeJson(c,'adminEmailsList',[],fetcher);if(sd.ok&&Array.isArray(sd.result?.emails))return sd.result.emails.map(x=>String(x.email||'').trim().toLowerCase()).filter(Boolean)}catch{}return []}
async function isAllowedAdmin(c,email,fetcher){const e=String(email||'').trim().toLowerCase();if(!e)return false;if(c.owners.includes(e))return true;const extra=await fetchExtraAdmins(c,fetcher);return extra.includes(e)}
async function bridge(c,method,args,fetcher){const payload=JSON.stringify({method,args,ts:Date.now(),nonce:randomBytes(18).toString('hex')}).replace(/[^\x00-\x7f]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));const signature=mac(c.bridgeSecret,payload);const r=await fetcher(c.gasUrl,{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},body:JSON.stringify({payload,signature}),redirect:'follow',signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error('Backend unavailable');const d=await r.json();if(!d.ok)return response({error:String(d.error||'Operation failed').slice(0,250)},400);return response({result:d.result})}
export async function handle(request,env=process.env,verify=async token=>{const ticket=await client.verifyIdToken({idToken:token,audience:env.MINIRC_GOOGLE_CLIENT_ID});return ticket.getPayload()},fetcher=fetch){
 const c=settings(env);if(!c)return response({error:'Admin configuration incomplete'},503);
 const action=new URL(request.url).searchParams.get('action')||'session', jar=cookies(request),session=open(jar[SESSION],c.sessionSecret,'session');
 const unlockToken=open(jar[UNLOCK],c.sessionSecret,'unlock');
 const authorized=!!session&&typeof session.email==='string'&&(await isAllowedAdmin(c,session.email,fetcher));
 const adminsUnlocked=authorized&&!!unlockToken&&eq(unlockToken.email,session.email);
 if(request.method==='GET'&&action==='session'){
   const nonce=randomBytes(24).toString('base64url');
   return response({authenticated:authorized,email:authorized?session.email:'',adminsUnlocked,passcodeConfigured:Boolean(c.passcode),clientId:c.clientId,nonce},200,[cookie(NONCE,seal({type:'nonce',nonce,exp:Date.now()+5*60*1000},c.sessionSecret),300)]);
 }
 if(request.method!=='POST')return response({error:'Method not allowed'},405);
 if(!c.origins.includes(String(request.headers.get('origin')||'').replace(/\/+$/,''))||!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))return response({error:'Invalid origin'},403);
 if(Number(request.headers.get('content-length')||0)>MAX)return response({error:'Request too large'},413);
 let body;try{const raw=await request.text();if(raw.length>MAX)return response({error:'Request too large'},413);body=JSON.parse(raw)}catch{return response({error:'Invalid JSON'},400)}
 if(!body||typeof body!=='object'||Array.isArray(body))return response({error:'Invalid JSON'},400);
 if(action==='login'){
   const challenge=open(jar[NONCE],c.sessionSecret,'nonce');if(!challenge||typeof body.credential!=='string'||body.credential.length>12000)return response({error:'Login expired'},401);
   try{const p=await verify(body.credential);const email=String(p?.email||'').trim().toLowerCase();if(!p||p.email_verified!==true||!email||!(await isAllowedAdmin(c,email,fetcher))||!p.sub||!eq(p.nonce,challenge.nonce))return response({error:'Account not authorized'},403,[cookie(NONCE,'',0)]);const value=seal({type:'session',email,sub:p.sub,exp:Date.now()+8*3600*1000},c.sessionSecret);return response({authenticated:true,email},200,[cookie(SESSION,value,28800),cookie(NONCE,'',0)])}catch{return response({error:'Google login failed'},401,[cookie(NONCE,'',0)])}
 }
 if(action==='logout')return response({authenticated:false},200,[cookie(SESSION,'',0),cookie(NONCE,'',0),cookie(UNLOCK,'',0)]);
 if(!authorized)return response({error:'Authentication required'},401);
 if(action==='lock')return response({adminsUnlocked:false},200,[cookie(UNLOCK,'',0)]);
 if(action==='unlock'){
   if(!c.passcode)return response({error:'ยังไม่ได้ตั้งค่า MINIRC_ADMIN_PASSCODE บน Vercel'},503);
   if(typeof body.passcode!=='string'||!eq(body.passcode,c.passcode))return response({error:'รหัสยืนยันไม่ถูกต้อง'},403,[cookie(UNLOCK,'',0)]);
   const uVal=seal({type:'unlock',email:session.email,exp:Date.now()+15*60*1000},c.sessionSecret);
   return response({adminsUnlocked:true},200,[cookie(UNLOCK,uVal,900)]);
 }
 if(action!=='rpc'||!operations.has(body.method)||!Array.isArray(body.args)||body.args.length>4)return response({error:'Invalid operation'},400);
 if(ADMIN_LOCKED_OPS.has(body.method)){
   if(!adminsUnlocked)return response({error:'กรุณาใส่รหัสยืนยันก่อนเข้าจัดการสิทธิ์แอดมิน'},403);
   if(body.method==='adminEmailsList'){
     try{
       const res=await d1RpcRaw(c,'adminEmailsList',[],fetcher);
       if(res.ok)return response({result:{owners:c.owners,emails:res.data?.result?.emails||[],source:'d1'}});
     }catch{}
     try{
       const sd=await bridgeJson(c,'adminEmailsList',[],fetcher);
       if(sd.ok)return response({result:{owners:c.owners,emails:sd.result?.emails||[],source:'sheet'}});
     }catch{}
     return response({error:'โหลดรายชื่อแอดมินไม่สำเร็จทั้งจาก D1 และ Sheet'},502);
   }
   if(body.method==='adminEmailAdd'){
     const emailArg=String(body.args[0]||'').trim().toLowerCase();
     let emails=null, d1Ok=false, sheetOk=false;
     try{
       const res=await d1RpcRaw(c,'adminEmailAdd',[emailArg,session.email],fetcher);
       if(res.ok){d1Ok=true;emails=res.data?.result?.emails||[]}
       else if(res.status===400)return response({error:String(res.data?.error||'เพิ่มอีเมลไม่สำเร็จ')},400);
     }catch{}
     try{
       const sd=await bridgeJson(c,'adminEmailAdd',[emailArg,session.email],fetcher);
       if(sd.ok){sheetOk=true;if(!emails)emails=sd.result?.emails||[]}
     }catch{}
     if(!d1Ok&&!sheetOk)return response({error:'เพิ่มอีเมลไม่สำเร็จทั้งใน D1 และ Sheet'},502);
     return response({result:{owners:c.owners,emails:emails||[],d1Ok,sheetOk}});
   }
   if(body.method==='adminEmailRemove'){
     const target=String(body.args[0]||'').trim().toLowerCase();
     if(c.owners.includes(target))return response({error:'ไม่สามารถลบผู้ดูแลหลักที่ตั้งไว้ใน Vercel Env ได้'},400);
     let emails=null, d1Ok=false, sheetOk=false;
     try{
       const res=await d1RpcRaw(c,'adminEmailRemove',[target],fetcher);
       if(res.ok){d1Ok=true;emails=res.data?.result?.emails||[]}
     }catch{}
     try{
       const sd=await bridgeJson(c,'adminEmailRemove',[target],fetcher);
       if(sd.ok){sheetOk=true;if(!emails)emails=sd.result?.emails||[]}
     }catch{}
     if(!d1Ok&&!sheetOk)return response({error:'ลบอีเมลไม่สำเร็จทั้งใน D1 และ Sheet'},502);
     return response({result:{owners:c.owners,emails:emails||[],d1Ok,sheetOk}});
   }
 }
 try{
  if(body.method==='adminD1Quota'){
    const hr=await fetcher('https://minirc-api.minirc-catalog.workers.dev/api/d1-health',{method:'GET',signal:AbortSignal.timeout(15000)});
    const hd=await hr.json();
    return response({result:hd},hr.ok?200:502);
  }
  if(['adminSync','adminPreview','adminImport','adminBoardSync'].includes(body.method))return await bridge(c,body.method,body.args,fetcher);
  const token=createHmac('sha256',c.bridgeSecret).update('MINIRC-D1-v1').digest('hex');
  const send=()=>fetcher('https://minirc-api.minirc-catalog.workers.dev/api/admin-d1/rpc',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({method:body.method,args:body.args}),redirect:'error',signal:AbortSignal.timeout(45000)});

  // D1-first: always use D1 when healthy for speed; fall back to Google Sheets only when D1 is unavailable.
  let r;
  try{
    r=await send();
    if(r.status===428){const setup=await bridge(c,'adminProvision',[],fetcher);if(!setup.ok)return setup;r=await send()}
    const d=await r.json();
    if(r.ok&&d.ok)return response({result:d.result});
    const errMsg=String(d.error||'');
    const isD1Infra=/exceeded d1|daily row read|daily row write|D1_ERROR|quota|7500/i.test(errMsg);
    if(r.status===400&&!isD1Infra)return response({error:errMsg||'Invalid request'},400);
    throw Error(errMsg||'D1 unavailable');
  }catch(d1Err){
    if(SHEET_FALLBACK_OPS.has(body.method))return await bridge(c,body.method,body.args,fetcher);
    return response({error:String(d1Err?.message||'D1 unavailable').slice(0,250)},502);
  }
 }catch{return response({error:'Backend connection failed'},502)}
}
export default {fetch: request=>handle(request)};
