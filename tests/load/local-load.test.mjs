import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHarness,expectJson,MATERIAL} from '../support/harness.mjs';
let h;
before(async()=>{h=await createHarness()});
after(async()=>{await h?.close()});
const j=async(p,status=200)=>expectJson(await p,status);
const count=8;
const get=(s,action,id)=>h.request(action,{cookie:s.cookie,id});
const post=(s,action,body)=>h.request(action,{cookie:s.cookie,body});
test('bounded local concurrency: eight independent students upload, summarize, list and download in parallel',async()=>{
 // Fixed ceiling, no production URL, real API and isolated database, mocked external services.
 const samples=[];const start=performance.now();
 const timed=async(operation,fn)=>{const t=performance.now();try{return await fn()}finally{samples.push({operation,ms:performance.now()-t})}};
 const users=await Promise.all(Array.from({length:count},(_,i)=>timed('login',()=>h.login('load-'+i+'@example.test'))));
 const results=await Promise.all(users.map(async(s,i)=>{
  const text=MATERIAL+'\nחומר ייחודי למשתמש '+i;
  const id=await timed('upload',()=>h.upload(s,new File([text],'load-'+i+'.txt',{type:'text/plain'})));
  const summary=await timed('summary',()=>j(post(s,'summary',{id,length:'short'})));
  assert.ok(summary.summary);
  const list=await timed('list',()=>j(get(s,'list')));
  assert.deepEqual(list.docs.map(d=>d.id),[id]);
  const download=await timed('download',async()=>{const r=await get(s,'download',id);assert.equal(r.status,200);return r.text()});
  assert.equal(download,text);return {s,id};
 }));
 await Promise.all(results.map(({s},i)=>j(get(s,'document',results[(i+1)%count].id),404)));
 const elapsed=performance.now()-start;
 const pct=(a,p)=>a[Math.ceil(p*a.length)-1];
 const operations=Object.fromEntries([...new Set(samples.map(s=>s.operation))].map(op=>{
  const a=samples.filter(s=>s.operation===op).map(s=>s.ms).sort((a,b)=>a-b);
  return [op,{count:a.length,p50Ms:+pct(a,0.5).toFixed(2),p95Ms:+pct(a,0.95).toFixed(2),maxMs:+a.at(-1).toFixed(2)}];
 }));
 const report={scope:'local handler + PGlite, external services mocked; not production capacity or SLA',concurrentUsers:count,successfulMeasuredOperations:samples.length,foreignAccessRejected:count,elapsedMs:+elapsed.toFixed(2),operations};
 await mkdir(new URL('../results/',import.meta.url),{recursive:true});await writeFile(new URL('../results/local-load.json',import.meta.url),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));
});
test('concurrent submissions cannot create duplicate score or answers',async()=>{
 const s=await h.login(),id=await h.upload(s);
 const q=await j(post(s,'quiz',{id,count:5,difficulty:'easy'}));
 const answers=Object.fromEntries(q.questions.map(x=>[x.id,0]));
 const responses=await Promise.all(Array.from({length:5},()=>post(s,'submit',{id:q.id,answers})));
 assert.equal(responses.filter(r=>r.status===200).length,1);
 assert.ok(responses.every(r=>[200,404,409].includes(r.status)));
 const list=await j(get(s,'list'));assert.equal(list.scores.length,1);assert.equal(list.scores[0].grade,100);
 const {rows}=await h.db.query('SELECT count(*)::int AS n FROM answers a JOIN questions q ON q.id=a.question_id WHERE q.quiz_id=$1',[q.id]);assert.equal(rows[0].n,5);
});
