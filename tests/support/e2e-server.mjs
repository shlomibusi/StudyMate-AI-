// Local test server only. Never deploy. Runs actual shipped UI and handlers,
// with isolated PostgreSQL and deterministic fake Identity/Gemini/Blobs.
import {createServer} from 'node:https';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createHarness} from './harness.mjs';
import {createLocalTls} from './local-tls.mjs';
const h=await createHarness();
const port=Number(process.env.TEST_PORT||4179);
const origin='https://localhost:'+port;
const dist=resolve('dist');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const identitySDK=`
window.StudyIdentity={
 async signup(email,password){return call('signup',{email,password})},
 async login(email,password){return call('login',{email,password})},
 async logout(){return call('logout',{})},
 async confirmEmail(token){return call('confirm',{token})},
 async requestPasswordRecovery(email){return call('recover',{email})},
 async recoverPassword(token,password){return call('reset',{token,password})}
};
async function call(action,body){
 const res=await fetch('/__test/identity/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!res.ok)throw new Error('פרטי ההתחברות אינם תקינים');return res.json();
}`;
async function send(res,response){
 res.statusCode=response.status;
 for(const [k,v] of response.headers)res.setHeader(k,v);
 res.end(Buffer.from(await response.arrayBuffer()));
}
const server=createServer(createLocalTls(),async(req,res)=>{
 try{
  const url=new URL(req.url,origin),cookie=req.headers.cookie||'';
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const body=Buffer.concat(chunks);
  if(url.pathname.startsWith('/__test/identity/')){
   if(req.method!=='POST')return send(res,Response.json({}, {status:405}));
   const data=JSON.parse(body.toString());const action=url.pathname.split('/').at(-1);
   if(action==='signup'){h.signup(data.email,data.password);}
   else if(action==='login'){
    const profile=h.providerLogin(data.email,data.password);if(!profile)return send(res,Response.json({}, {status:401}));
    res.setHeader('set-cookie','test_identity='+encodeURIComponent(profile.email)+'; Path=/; HttpOnly; Secure; SameSite=Strict');
   }else if(action==='logout')res.setHeader('set-cookie','test_identity=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
   else if(action==='confirm'){
    const acct=h.identities.get(data.token.replace(/^confirm-/,''));if(!acct)return send(res,Response.json({}, {status:400}));acct.confirmed=true;
   }else if(action==='recover'){
    if(h.identities.has(data.email))h.recovery.set('recovery-'+data.email,data.email);
   }else if(action==='reset'){
    const acct=h.identities.get(h.recovery.get(data.token));if(!acct)return send(res,Response.json({}, {status:400}));acct.password=data.password;
   }else return send(res,Response.json({}, {status:404}));
   return send(res,Response.json({ok:true}));
  }
  if(url.pathname.startsWith('/.netlify/functions/')){
   const email=decodeURIComponent(cookie.match(/(?:^|;\s*)test_identity=([^;]+)/)?.[1]||'');
   const acct=h.identities.get(email),profile=acct?.confirmed?{email,id:acct.id}:null;
   const request=new Request(url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:body});
   const which=url.pathname.split('/').at(-1);
   if(which==='ai-background'){
    // Netlify returns 202 before the background job finishes. Polling sees real persisted status.
    void h.dispatch(request,profile,h.background).catch(e=>console.error('Background test failed',e));
    res.statusCode=202;return res.end();
   }
   return send(res,await h.dispatch(request,profile));
  }
  if(url.pathname==='/identity-sdk.js'){res.setHeader('content-type',types['.js']);return res.end(identitySDK);}
  const path=resolve(dist,'.'+(extname(url.pathname)?url.pathname:'/index.html'));
  if(!path.startsWith(dist+sep)){res.statusCode=404;return res.end();}
  res.setHeader('content-type',types[extname(path)]||'application/octet-stream');res.end(await readFile(path));
 }catch(e){console.error('Test server:',e.message);res.statusCode=500;res.end('Test server error');}
});
server.listen(port,'localhost',()=>console.log('Isolated E2E server: '+origin));
