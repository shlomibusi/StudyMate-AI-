import test from 'node:test';
import assert from 'node:assert/strict';
import {createLiveGeminiPolicy,modelName} from '../support/live-gemini-policy.mjs';
const base='https://generativelanguage.googleapis.com/v1beta/',options={headers:{'x-goog-api-key':'fake-key'}};
const a='gemini-test-flash-a',b='gemini-test-flash-b',c='gemini-test-flash-c';
function setup(overrides={}){
 let sent=[];
 const policy=createLiveGeminiPolicy({key:'fake-key',budget:2,models:[a,b],confirmed:true,freeTier:true,
  transport:async url=>{sent.push(String(url));return Response.json({models:[a,b,c].map(name=>({name:'models/'+name}))})},...overrides});
 return {policy,sent};
}
test('live policy refuses unconfirmed billing, invalid model selection and excessive budgets before network',()=>{
 for(const overrides of [{confirmed:false},{freeTier:false},{budget:13},{budget:0},{models:[]},{models:[a,a]},{models:[a,b,c]},{models:['gemini-pro']},{models:['gemini-flash-image']},{simulatePrimary503:true,models:[a]}])
  assert.throws(()=>setup(overrides));
 assert.equal(modelName('models/'+a),a);
});
test('only approved models survive discovery; unapproved model and host never reach network',async()=>{
 const {policy,sent}=setup();
 const result=await policy.send(base+'models?pageSize=100',options);
 assert.deepEqual((await result.json()).models.map(m=>m.name),['models/'+a,'models/'+b]);
 assert.equal((await policy.send(base+'models/'+c+':generateContent',options)).status,403);
 await assert.rejects(policy.send('https://other.invalid/v1beta/models',options));
 await assert.rejects(policy.send(base+'models',{headers:{}}));
 assert.equal(sent.length,1);
});
test('generation cap is enforced locally; actual quota or invalid key stops further network requests',async()=>{
 const {policy,sent}=setup();
 for(let i=0;i<3;i++)await policy.send(base+'models/'+a+':generateContent',options);
 assert.equal(policy.calls,2);assert.equal(sent.length,2);
 for(const status of [429,401,403]){
  let calls=0;
  const {policy:p}=setup({transport:async()=>{calls++;return new Response(null,{status})}});
  assert.equal((await p.send(base+'models/'+a+':generateContent',options)).status,status);
  assert.equal((await p.send(base+'models/'+b+':generateContent',options)).status,status);
  assert.equal(calls,1);
  assert.equal(p.events.at(-1).kind,'blocked-after-provider-limit');
 }
});
test('hybrid failover simulates the primary 503 without a real request and separately records genuine fallback response',async()=>{
 const {policy,sent}=setup({simulatePrimary503:true});
 assert.equal((await policy.send(base+'models/'+a+':generateContent',options)).status,503);
 assert.equal(policy.calls,0);
 await policy.send(base+'models/'+b+':generateContent',options);
 assert.equal(policy.calls,1);assert.equal(sent.length,1);
 assert.deepEqual(policy.events,[{model:a,status:503,kind:'simulated-primary-overload'},{model:b,status:200,kind:'provider-generation'}]);
});
test('real provider network errors are counted and labeled without storing request data',async()=>{
 const {policy}=setup({transport:async()=>{throw Error('network unavailable')}});
 await assert.rejects(policy.send(base+'models/'+a+':generateContent',options));
 assert.equal(policy.calls,1);
 assert.deepEqual(policy.events,[{model:a,status:504,kind:'provider-network-error'}]);
});
