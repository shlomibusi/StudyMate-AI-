import test,{before,after,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {createHarness,expectJson,MATERIAL} from '../support/harness.mjs';
let h;
before(async()=>{
 h=await createHarness();
 h.state.models=['models/gemini-test-flash-a','models/gemini-test-flash-b'];
 process.env.GEMINI_MODEL='gemini-test-flash-a';
});
after(async()=>h?.close());
afterEach(()=>{h.state.aiOverride=null;h.state.aiStatus=null;h.state.retryDelays.length=0});
const j=(p,status=200)=>Promise.resolve(p).then(r=>expectJson(r,status));
const get=(s,action,id)=>h.request(action,{cookie:s.cookie,id});
const job=async(s,action,body)=>j(get(s,'aiJobStatus',await h.job(action,s,body)));
const start=async()=>{const s=await h.login(),id=await h.upload(s);return {s,id}};
const unavailable=(retryAfter)=>new Response(JSON.stringify({error:{status:'UNAVAILABLE'}}),{status:503,headers:retryAfter?{'retry-after':retryAfter}:{}});
for(const action of ['summary','quiz']){
 test(action+' recovers automatically on a healthy fallback model in the same job',async()=>{
  const {s,id}=await start(),begin=h.calls.length;
  h.state.aiOverride=c=>c.model==='gemini-test-flash-a'?unavailable():undefined;
  const r=await job(s,action,{id,length:'short',count:5,difficulty:'easy'});
  assert.equal(r.ok,true,JSON.stringify(r));
  assert.deepEqual(h.calls.slice(begin).map(c=>c.model),['gemini-test-flash-a','gemini-test-flash-b']);
  assert.ok(h.state.retryDelays[0]>=1000&&h.state.retryDelays[0]<=1750);
  if(action==='summary')assert.equal((await j(get(s,'document',id))).versions.length,1);
  else assert.equal((await j(get(s,'list'))).quizzes.length,1);
 });
 test(action+' recovers on the third attempt with increasing delays',async()=>{
  const {s,id}=await start(),begin=h.calls.length;let seen=0;
  h.state.aiOverride=()=>++seen<=2?unavailable():undefined;
  const r=await job(s,action,{id,length:'short',count:5,difficulty:'easy'});
  assert.equal(r.ok,true,JSON.stringify(r));assert.equal(h.calls.length-begin,3);
  assert.ok(h.state.retryDelays[1]>h.state.retryDelays[0]);
 });
}
test('Retry-After delays the automatic retry; excessive delay stops instead of ignoring provider advice',async()=>{
 const {s,id}=await start(),before=h.calls.length;let seen=0;
 h.state.aiOverride=()=>++seen===1?unavailable('5'):undefined;
 assert.equal((await job(s,'summary',{id,length:'short'})).ok,true);
 assert.equal(h.calls.length-before,2);assert.ok(h.state.retryDelays[0]>=5000);
 const beforeLong=h.calls.length;
 h.state.aiOverride=()=>unavailable('120');
 const failure=await job(s,'summary',{id,length:'short'});
 assert.equal(failure.ok,false);assert.equal(h.calls.length-beforeLong,1);
 assert.match(failure.data.error,/Gemini עמוס/);
 assert.equal((await j(get(s,'document',id))).versions.length,1);
});
test('model permission failure is not retried or incorrectly called overload',async()=>{
 const {s,id}=await start(),before=h.calls.length;
 h.state.aiOverride=()=>Response.json({error:{status:'PERMISSION_DENIED'}},{status:403});
 const r=await job(s,'summary',{id,length:'short'});
 assert.equal(r.ok,false);assert.match(r.data.error,/הרשאות/);
 assert.equal(h.calls.length-before,1);
 assert.equal((await j(get(s,'document',id))).versions.length,0);
});
test('stale model is skipped and a healthy fallback supplies the result',async()=>{
 const {s,id}=await start(),before=h.calls.length;
 h.state.aiOverride=c=>c.model==='gemini-test-flash-a'?new Response(null,{status:404}):undefined;
 const r=await job(s,'summary',{id,length:'short'});
 assert.equal(r.ok,true);
 assert.deepEqual(h.calls.slice(before).map(c=>c.model),['gemini-test-flash-a','gemini-test-flash-b']);
});
test('persistent overload for 20-question job is bounded and does not persist partial questions',async()=>{
 const {s,id}=await start(),before=h.calls.length;
 h.state.aiStatus=503;
 const result=await job(s,'quiz',{id,count:20,difficulty:'hard'});
 assert.equal(result.ok,false);assert.match(result.data.error,/Gemini עמוס/);
 assert.ok(h.calls.length-before<=8);
 assert.equal((await j(get(s,'list'))).quizzes.length,0);
});
test('invalid or duplicate 20-question results cannot exceed shared provider job budget',async()=>{
 const {s,id}=await start(),before=h.calls.length;
 h.state.aiOverride=()=>Response.json({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:''}]}}]});
 const result=await job(s,'quiz',{id,count:20,difficulty:'hard'});
 assert.equal(result.ok,false);assert.equal(h.calls.length-before,12);
 assert.equal((await j(get(s,'list'))).quizzes.length,0);
});
