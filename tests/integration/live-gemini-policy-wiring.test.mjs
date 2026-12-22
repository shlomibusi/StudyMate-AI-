// Full actual server + test-only outbound policy with a synthetic transport.
// No real key or real network; the separate opt-in test uses native fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHarness,expectJson} from '../support/harness.mjs';
test('actual server uses only the approved fallback after controlled overload, and records provider evidence',async()=>{
 const primary='gemini-test-flash-primary',fallback='gemini-test-flash-fallback';
 const saved=[process.env.STUDYMATE_LIVE_CONFIRM,process.env.STUDYMATE_GEMINI_FREE_TIER];
 process.env.STUDYMATE_LIVE_CONFIRM='I_ACCEPT_LIVE_REQUESTS';
 process.env.STUDYMATE_GEMINI_FREE_TIER='YES';
 const transportCalls=[];
 let h;
 try{
  h=await createHarness({liveGeminiKey:'offline-only-transport-key',liveGeminiBudget:2,liveGeminiModels:[primary,fallback],simulatePrimary503:true,
   liveGeminiTransport:async (input,options)=>{
    const u=new URL(input);transportCalls.push(u.pathname);
    assert.equal(options.headers['x-goog-api-key'],'offline-only-transport-key');
    if(u.pathname.endsWith('/models'))return Response.json({models:[primary,fallback,'gemini-unapproved-flash'].map(name=>({name:'models/'+name,supportedGenerationMethods:['generateContent']}))});
    assert.equal(u.pathname,'/v1beta/models/'+fallback+':generateContent');
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({answer:'מנת הזמן היא שלוש מילישניות.'})}]}}]});
   }});
  const session=await h.login(),id=await h.upload(session);
  const job=await h.job('studyTools',session,{id,kind:'chat',question:'מהי מנת הזמן?'});
  const result=await expectJson(await h.request('aiJobStatus',{cookie:session.cookie,id:job}),200);
  assert.equal(result.ok,true,JSON.stringify(result));
  assert.equal(result.data.answer,'מנת הזמן היא שלוש מילישניות.');
  assert.equal(h.providerRequests,1);
  assert.deepEqual(transportCalls,['/v1beta/models','/v1beta/models/'+fallback+':generateContent']);
  assert.deepEqual(h.providerEvents.map(({kind,status})=>[kind,status]),[['provider-list',200],['simulated-primary-overload',503],['provider-generation',200]]);
 }finally{
  await h?.close();
  for(let i=0;i<saved.length;i++){
   const key=['STUDYMATE_LIVE_CONFIRM','STUDYMATE_GEMINI_FREE_TIER'][i];
   if(saved[i]===undefined)delete process.env[key];else process.env[key]=saved[i];
  }
 }
});
