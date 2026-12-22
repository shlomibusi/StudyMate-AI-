import {mock} from 'node:test';
import {AsyncLocalStorage} from 'node:async_hooks';
import {PGlite} from '@electric-sql/pglite';
import {readdir,readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import * as nativeTimers from 'node:timers/promises';

export const ORIGIN='https://studymate.test';
export const PASSWORD='Test-only-password-123';
export const MATERIAL='מערכת הפעלה מנהלת את משאבי המחשב. תהליך הוא תוכנית בביצוע. תהליכון הוא יחידת ביצוע בתוך תהליך. זיכרון וירטואלי מאפשר הפרדה בין כתובות לוגיות לפיזיות. '.repeat(4);
const identityScope=new AsyncLocalStorage();
const PRIVATE_KEY='offline-test-key-not-a-real-secret';
const migrations=new URL('../../netlify/database/migrations/',import.meta.url);
const clone=value=>structuredClone(value);
const json=(data,status=200)=>Response.json(data,{status});
const candidate=text=>json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
const hebrewQuestion=(n)=>'מהו המושג הלימודי מספר '+n+'?';
export async function createHarness({liveGeminiKey=null,liveGeminiBudget=0}={}){
 const nativeFetch=globalThis.fetch.bind(globalThis);
 let providerRequests=0,modelListings=0;
 if(liveGeminiKey&&(
   process.env.STUDYMATE_LIVE_CONFIRM!=='I_ACCEPT_LIVE_REQUESTS'||
   process.env.STUDYMATE_GEMINI_FREE_TIER!=='YES'||
   !Number.isInteger(liveGeminiBudget)||liveGeminiBudget<1||liveGeminiBudget>12
 ))throw Error('Live Gemini requires explicit consent, confirmed free tier and bounded budget');
 const db=new PGlite();
 await db.waitReady;
 for(const file of (await readdir(migrations)).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL(file,migrations),'utf8'));
 const stores=new Map(), identities=new Map(), recovery=new Map(), calls=[];
 const state={aiStatus:null,aiMalformed:false,blobFailure:false,aiOverride:null,jobWriteFailure:false,openAiResponse:null,models:['models/gemini-test-flash'],retryDelays:[]};
 if(!liveGeminiKey)mock.module('node:timers/promises',{namedExports:{...nativeTimers,setTimeout:async delay=>{state.retryDelays.push(delay)}}});
 const savedEnv={...process.env};
 process.env.AI_PROVIDER='gemini';
 process.env.GEMINI_API_KEY=liveGeminiKey||PRIVATE_KEY;
 delete process.env.GEMINI_LOCAL_API_KEY;
 delete process.env.NETLIFY_DEV;
 process.env.CONTEXT='production';
 delete process.env.REVIEW_ID;delete process.env.BRANCH;delete process.env.GEMINI_MODEL;
 const sql=(strings,...values)=>{
  const statement=strings.reduce((a,p,i)=>a+(i?'$'+i:'')+p,'');
  return {statement,values,then(resolve,reject){return db.query(statement,values).then(r=>r.rows).then(resolve,reject)}};
 };
 sql.transaction=queries=>db.transaction(async tx=>{
  const results=[];for(const q of queries)results.push((await tx.query(q.statement,q.values)).rows);return results;
 });
 function getStore({name}){
  if(!stores.has(name))stores.set(name,new Map());
  const map=stores.get(name);
  return {
   async set(key,value){if(state.jobWriteFailure&&name.startsWith('studymate-ai-jobs-')){state.jobWriteFailure=false;throw Error('test job write failure')}if(state.blobFailure)throw Error('test storage failure');map.set(key,clone(value));},
   async setJSON(key,value){map.set(key,clone(value));},
   async get(key){return map.has(key)?clone(map.get(key)):null;},
   async delete(key){map.delete(key);}
  };
 }
 mock.module('@netlify/database',{namedExports:{getConnectionString:async()=> 'postgresql://test:test@isolated.invalid/test',getDatabase:()=>{throw Error('Unexpected local database')}}});
 mock.module('@neondatabase/serverless',{namedExports:{neon:()=>sql}});
 mock.module('@netlify/blobs',{namedExports:{getStore}});
 mock.module('@netlify/identity',{namedExports:{getUser:async()=>identityScope.getStore()??null}});
 const fetchMock=mock.method(globalThis,'fetch',async (input,opts={})=>{
  const url=new URL(String(input));
  if(url.hostname==='api.openai.com'){
   assert.equal(opts.headers.Authorization,'Bearer offline-openai-test-key');
   assert.ok(state.openAiResponse,'Unexpected OpenAI call');
   return state.openAiResponse.clone();
  }
  if(url.hostname==='generativelanguage.googleapis.com'){
   if(liveGeminiKey){
    // Only the real Gemini provider is allowed out; all user, DB, Identity and Blob data stay synthetic.
    assert.equal(opts.headers['x-goog-api-key']===liveGeminiKey,true,'Unexpected provider credential');
    if(url.pathname.endsWith('/models')){
     if(++modelListings>3)throw Error('Gemini model-list budget exceeded');
    }else{
     assert.ok(url.pathname.endsWith(':generateContent'));
     if(providerRequests>=liveGeminiBudget)throw Error('Gemini request budget exhausted');
     providerRequests++;
    }
    return nativeFetch(input,opts);
   }
   assert.equal(opts.headers['x-goog-api-key'],PRIVATE_KEY,'Only fake credential may be sent');
   if(url.pathname.endsWith('/models'))return json({models:state.models.map(name=>({name,supportedGenerationMethods:['generateContent']}))});
   assert.ok(url.pathname.endsWith(':generateContent'));
   const payload=JSON.parse(opts.body);
   const task=payload.systemInstruction.parts[0].text;
   const inputText=payload.contents[0].parts[0].text;
   const cfg=payload.generationConfig;
   const parsed=(()=>{try{return JSON.parse(inputText)}catch{return {}}})();
   const call={model:url.pathname.split('/').at(-1).replace(':generateContent',''),task,input:parsed,source:inputText,config:cfg,image:payload.contents[0].parts[1]?.inlineData?.mimeType};
   calls.push(call);
   const override=await state.aiOverride?.(call);
   if(override instanceof Response)return override;
   if(state.aiStatus)return json({error:'fake upstream failure'},state.aiStatus);
   if(state.aiMalformed)return candidate('not valid model content');
   if(payload.contents[0].parts[1]?.inlineData)return candidate(JSON.stringify({text:MATERIAL}));
   if(cfg.responseMimeType==='text/plain')return candidate('# סיכום לימודי\n'+MATERIAL);
   if(cfg.responseSchema?.properties?.feedback){
    return candidate(JSON.stringify({feedback:parsed.items.map(x=>({score:x.studentAnswer==='תשובה נכונה ומפורטת'?100:40,explanation:'משוב מפורט לתשובה',modelAnswer:'תשובת ייחוס נכונה'}))}));
   }
   const count=Number(task.match(/בדיוק (\d+) שאלות/)?.[1]||5);
   const base=(parsed.batch||0)*100+calls.length*1000;
   if(cfg.responseSchema?.properties?.questions){
    return candidate(JSON.stringify({questions:Array.from({length:count},(_,i)=>({question:hebrewQuestion(base+i),options:['תשובה נכונה','תשובה שגויה','אפשרות אחרת','אין תשובה'],correct:0,explanation:'הסבר לפי החומר'}))}));
   }
   if(task.includes('modelAnswers'))return candidate(JSON.stringify({questions:Array.from({length:count},(_,i)=>hebrewQuestion(base+i)),modelAnswers:Array(count).fill('תשובת ייחוס נכונה')}));
   if(task.includes('answer כמחרוזת'))return candidate(JSON.stringify({answer:'תשובה לימודית המבוססת על חומר המקור.'}));
   throw Error('Unexpected Gemini task in test');
  }
  if(url.hostname==='studymate-ai-ghq4.netlify.app'&&url.pathname.startsWith('/.netlify/identity/')){
   const body=JSON.parse(opts.body);
   if(url.pathname.endsWith('/recover')){
    if(!identities.has(body.email))return json({},404);
    recovery.set('recovery-'+body.email,body.email);return json({});
   }
   if(url.pathname.endsWith('/verify')){
    const email=body.type==='signup'?body.token.replace(/^confirm-/,''):recovery.get(body.token);
    const acct=identities.get(email);
    if(!acct)return json({},400);
    if(body.type==='signup'){acct.confirmed=true;return json({});}
    return json({access_token:'access-'+email});
   }
   if(url.pathname.endsWith('/user')){
    const email=opts.headers.Authorization?.replace(/^Bearer access-/,'');
    const acct=identities.get(email);if(!acct)return json({},400);acct.password=body.password;return json({});
   }
  }
  throw Error('Unexpected external network request: '+url.hostname);
 });
 const {default:handler}=await import('../../server/functions/api.mjs');
 const {default:background}=await import('../../server/functions/ai-background.mjs');
 const {default:legacyBackground}=await import('../../server/functions/generate-background.mjs');
 const {default:legacyStatus}=await import('../../server/functions/generation-status.mjs');
 const dispatch=(request,profile=null,fn=handler)=>identityScope.run(profile,()=>fn(request,{ip:'test-'+(profile?.email||'anonymous')}));
 async function request(action,{body,id,cookie,profile,origin=ORIGIN,method,file}={}){
  const url=new URL('/.netlify/functions/api',origin);url.searchParams.set('action',action);if(id)url.searchParams.set('id',id);
  const headers={...(cookie?{cookie}:{}),origin};
  let content;
  if(file){const form=new FormData();form.append('file',file);content=form;}
  else if(body!==undefined){headers['content-type']='application/json';content=JSON.stringify(body);}
  return dispatch(new Request(url,{method:method||(content===undefined?'GET':'POST'),headers,body:content}),profile);
 }
 function signup(email,password=PASSWORD){if(identities.has(email))throw Error('duplicate account');const identity={id:randomUUID(),email,password,confirmed:false};identities.set(email,identity);return identity;}
 function providerLogin(email,password=PASSWORD){const identity=identities.get(email);return identity?.confirmed&&identity.password===password?{id:identity.id,email}:null;}
 async function login(email='student-'+randomUUID()+'@example.test'){
  const identity=signup(email);identity.confirmed=true;
  const profile=providerLogin(email);const response=await request('login',{profile,body:{email,password:PASSWORD}});
  assert.equal(response.status,200,await response.clone().text());
  const user=(await response.json()).user;const cookie=response.headers.get('set-cookie').split(';')[0];
  return {user,cookie,profile};
 }
 async function upload(session,file=new File([MATERIAL],'material.txt',{type:'text/plain'})){
  const response=await request('upload',{cookie:session.cookie,file});assert.equal(response.status,201,await response.clone().text());return (await response.json()).id;
 }
 async function job(action,session,body,{id=randomUUID(),origin=ORIGIN}={}){
  const url=new URL('/.netlify/functions/ai-background',origin);url.searchParams.set('action',action);url.searchParams.set('job',id);
  await dispatch(new Request(url,{method:'POST',headers:{cookie:session.cookie,origin,'content-type':'application/json'},body:JSON.stringify(body)}),session.profile,background);
  return id;
 }
 async function close(){fetchMock.mock.restore();mock.restoreAll();for(const key of ['AI_PROVIDER','GEMINI_API_KEY','GEMINI_LOCAL_API_KEY','NETLIFY_DEV','CONTEXT','REVIEW_ID','BRANCH','GEMINI_MODEL']){if(savedEnv[key]===undefined)delete process.env[key];else process.env[key]=savedEnv[key];}await db.close();}
 return {db,stores,state,calls,identities,recovery,request,signup,providerLogin,login,upload,job,dispatch,handler,background,legacyBackground,legacyStatus,close,get providerRequests(){return providerRequests}};
}
export async function expectJson(response,status){
 assert.equal(response.status,status,await response.clone().text());
 return response.json();
}

