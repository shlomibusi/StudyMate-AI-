import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createHarness,expectJson,ORIGIN,PASSWORD} from '../support/harness.mjs';
import {digest,hashPassword} from '../../backend/lib/security.mjs';
let h;
before(async()=>{h=await createHarness()});
after(async()=>{await h?.close()});
const j=async(r,status=200)=>expectJson(await r,status);
const post=(s,action,body)=>h.request(action,{cookie:s?.cookie,body});
const get=(s,action,id)=>h.request(action,{cookie:s?.cookie,id});
const tools=(s,body)=>post(s,'studyTools',body);
test('invalid JSON, scalar payload, too-large body and unknown route have explicit errors',async()=>{
 const s=await h.login();
 for(const [body,status] of [['{',400],['null',400],['[]',400],['"text"',400],[' '.repeat(200001),413]]){
  await j(h.dispatch(new Request(ORIGIN+'/.netlify/functions/api?action=summary',{method:'POST',headers:{origin:ORIGIN,cookie:s.cookie,'content-type':'application/json'},body})),status);
 }
 await j(get(s,'unknown'),404);
 await j(get(s,'document','bad'),400);
 await j(get(s,'document',randomUUID()),404);
});
test('legacy password linking checks ownership and original password',async()=>{
 const s=await h.login();
 await h.db.query('UPDATE users SET password_hash=$1 WHERE id=$2',[await hashPassword(PASSWORD),s.user.id]);
 await j(h.request('login',{profile:s.profile,body:{email:s.user.email,password:'Wrong-password-123'}}),409);
 const success=await j(h.request('login',{profile:s.profile,body:{email:s.user.email,password:PASSWORD}}));
 assert.equal(success.user.id,s.user.id);
 await j(h.request('login',{profile:{...s.profile,id:randomUUID()},body:{email:s.user.email,password:PASSWORD}}),409);
});
test('course management and assignment cannot cross user boundaries',async()=>{
 const a=await h.login(),b=await h.login(),id=await h.upload(a);
 await j(tools(a,{kind:'courseCreate',name:' '}),400);
 const {id:course}=await j(tools(a,{kind:'courseCreate',name:'  Systems  '}));
 await j(tools(b,{kind:'courseRename',course,name:'Other'}));
 await j(tools(b,{kind:'courseDelete',course}));
 assert.deepEqual((await j(tools(a,{kind:'courseList'}))).courses,[{id:course,name:'Systems'}]);
 await j(tools(b,{kind:'courseAssign',id:await h.upload(b),course}),404);
 await j(tools(a,{kind:'courseRename',course:'bad',name:'New'}),400);
 await j(tools(a,{kind:'courseRename',course,name:''}),400);
 await j(tools(a,{kind:'courseRename',course,name:'New'}));
 await j(tools(a,{kind:'courseAssign',id,course:'bad'}),400);
 await j(tools(a,{kind:'courseAssign',id,course}));
 assert.equal((await j(tools(a,{kind:'courseList'}))).assignments[0].course_id,course);
 await j(tools(a,{kind:'courseAssign',id,course:null}));
 assert.equal((await j(tools(a,{kind:'courseList'}))).assignments[0].course_id,null);
 await j(tools(a,{kind:'courseDelete',course}));
 assert.equal((await j(tools(a,{kind:'courseList'}))).courses.length,0);
});
test('plan generation and task toggling validate inputs and isolate users',async()=>{
 const a=await h.login(),b=await h.login(),id=await h.upload(a);
 const date=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
 await j(tools(a,{kind:'plan',id,date:'bad',minutes:30}),400);
 const days=Math.ceil((Date.parse(date+'T23:59:59Z')-Date.now())/86400000);
 h.state.aiOverride=()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({tasks:Array.from({length:days},(_,i)=>'משימה לימודית '+i)})}]}}]});
 try{
  const plan=await j(tools(a,{kind:'plan',id,date,minutes:30}));
  assert.equal(plan.tasks.length,days);
  assert.ok(plan.tasks.every(t=>t.done===false));
  await j(tools(a,{kind:'planToggle',item:plan.id,index:-1,done:true}),400);
  await j(tools(b,{kind:'planToggle',item:plan.id,index:0,done:true}),404);
  await j(tools(a,{kind:'planToggle',item:plan.id,index:59,done:true}),404);
  await j(tools(a,{kind:'planToggle',item:plan.id,index:0,done:true}));
  assert.equal((await j(tools(a,{kind:'planList'}))).items[0].payload.tasks[0].done,true);
  await j(tools(b,{kind:'itemDelete',item:plan.id}));
  assert.equal((await j(tools(a,{kind:'planList'}))).items.length,1);
  await j(tools(a,{kind:'itemDelete',item:'bad'}),400);
  await j(tools(a,{kind:'itemDelete',item:plan.id}));
  assert.equal((await j(tools(a,{kind:'planList'}))).items.length,0);
 }finally{h.state.aiOverride=null}
});
test('legacy worker validates requests, stores status and isolates session keys',async()=>{
 const a=await h.login(),b=await h.login(),id=await h.upload(a),job=digest(randomUUID());
 const url=ORIGIN+'/.netlify/functions/generate-background';
 const request=(body,cookie=a.cookie,origin=ORIGIN)=>new Request(url,{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(body)});
 const status=(s,token=job,method='GET')=>h.dispatch(new Request(ORIGIN+'/.netlify/functions/generation-status?job='+token,{method,headers:{cookie:s?.cookie||''}}),null,h.legacyStatus);
 await j(status(null),400);
 await j(status(a,'invalid'),400);
 await j(status(a,job,'POST'),400);
 assert.deepEqual(await j(status(a)),{pending:true});
 for(const req of [new Request(url),request({},''),request({job,action:'bad'}),request({job,action:'summary'},a.cookie,'https://other.invalid'),request({job,action:'studyTools',body:{kind:'chat'}})]){
  await h.dispatch(req,null,h.legacyBackground);
 }
 assert.deepEqual(await j(status(a)),{pending:true});
 await h.dispatch(request({job,action:'summary',body:{id,length:'short'}}),null,h.legacyBackground);
 const result=await j(status(a));assert.equal(result.status,200);assert.match(result.data.summary,/סיכום/);
 assert.deepEqual(await j(status(b)),{pending:true});
 const key=digest(a.cookie.split('=')[1]+':'+job);
 const store=h.stores.get('generation-jobs');store.set(key,{...result,expires:0});
 await j(status(a),410);
 assert.equal(store.has(key),false);
});
test('recovery rate limit and nonexistent account do not expose identity',async()=>{
 const email='unknown-'+randomUUID()+'@example.test';
 for(let n=0;n<3;n++)assert.deepEqual(await j(post(null,'identityRecover',{email})),{ok:true});
 await j(post(null,'identityRecover',{email}),429);
 await j(post(null,'identityRecover',{email:'bad'}),400);
});
test('native local SQL adapter binds parameters, commits and rolls back on error',async()=>{
 const {localSql}=await import('../../backend/functions/api.mjs');
 const calls=[];
 const query=async(statement,values)=>{
  calls.push([statement,values]);
  if(statement==='BROKEN')throw Error('query failed');
  return {rows:statement.startsWith('SELECT')?[{value:values[0]}]:[]};
 };
 const pool={query,connect:async()=>({query,release:()=>calls.push(['release'])})};
 const sql=localSql({pool});
 assert.deepEqual(await sql`SELECT ${'value'}`,[{value:'value'}]);
 assert.deepEqual(calls[0],['SELECT $1',['value']]);
 assert.deepEqual(await sql.transaction([sql`SELECT ${1}`,sql`SELECT ${2}`]),[[{value:1}],[{value:2}]]);
 assert.deepEqual(calls.slice(-2).map(x=>x[0]),['COMMIT','release']);
 await assert.rejects(sql.transaction([sql`BROKEN`]),/query failed/);
 assert.deepEqual(calls.slice(-2).map(x=>x[0]),['ROLLBACK','release']);
});
test('local document storage round-trip, missing key and traversal rejection',async()=>{
 const {localDocumentStore}=await import('../../backend/functions/api.mjs');
 const {rm}=await import('node:fs/promises');
 const dir='test-local-'+randomUUID(),key=randomUUID()+'/'+randomUUID(),store=localDocumentStore(dir);
 try{
  assert.equal(await store.get(key),null);
  await store.set(key,new Uint8Array([0,255,17]));
  assert.deepEqual(new Uint8Array(await store.get(key)),Uint8Array.of(0,255,17));
  await store.delete(key);await store.delete(key);
  assert.equal(await store.get(key),null);
  await assert.rejects(store.get('../../outside'),/Invalid document key/);
 }finally{await rm('.netlify/'+dir,{recursive:true,force:true})}
});
test('malformed open grading feedback is rejected without saving any score',async()=>{
 const s=await h.login(),id=await h.upload(s);
 const q=await j(tools(s,{kind:'open',id,count:5,difficulty:'easy'}));
 const feedback=[null,...Array.from({length:4},()=>({score:100,explanation:'משוב',modelAnswer:'תשובה'}))];
 h.state.aiOverride=()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({feedback})}]}}]});
 try{
  await j(tools(s,{kind:'openGrade',id,item:q.id,answers:Array(5).fill('תשובה לימודית')}),502);
  assert.equal((await j(get(s,'list'))).scores.length,0);
 }finally{h.state.aiOverride=null}
});
test('foreign-language repair preserves valid text and replaces only invalid fragments',async()=>{
 const s=await h.login(),id=await h.upload(s);
 h.state.aiOverride=call=>{
  const text=call.task.includes('תקן את הקטעים')?JSON.stringify({repairs:[{id:0,text:'מושג מתוקן'}]}):'# כותרת\nמושג عربي';
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
 };
 try{
  const result=await j(post(s,'summary',{id,length:'short'}));
  assert.equal(result.summary,'# כותרת\nמושג מתוקן');
  assert.equal((await j(get(s,'document',id))).summary,result.summary);
 }finally{h.state.aiOverride=null}
});
test('background status storage failure returns a safe failed result',async()=>{
 const s=await h.login(),id=await h.upload(s);
 h.state.jobWriteFailure=true;
 try{
  const job=await h.job('summary',s,{id,length:'short'});
  const result=await j(get(s,'aiJobStatus',job));
  assert.equal(result.done,true);assert.equal(result.ok,false);
  assert.equal(result.data.error,'עיבוד התוכן נכשל. נסה שוב.');
 }finally{h.state.jobWriteFailure=false}
});
test('unconfigured and alternate AI provider responses never invoke a paid service',async()=>{
 const s=await h.login(),id=await h.upload(s);
 const provider=process.env.AI_PROVIDER,key=process.env.OPENAI_API_KEY;
 try{
  process.env.AI_PROVIDER='unsupported-test-provider';
  await j(post(s,'summary',{id,length:'short'}),503);
  process.env.AI_PROVIDER='openai';delete process.env.OPENAI_API_KEY;
  await j(post(s,'summary',{id,length:'short'}),503);
  process.env.OPENAI_API_KEY='offline-openai-test-key';
  h.state.openAiResponse=Response.json({}, {status:503});
  await j(post(s,'summary',{id,length:'short'}),502);
  h.state.openAiResponse=Response.json({choices:[{message:{content:'not JSON'}}]});
  await j(post(s,'summary',{id,length:'short'}),502);
  h.state.openAiResponse=Response.json({choices:[{message:{content:JSON.stringify({summary:'סיכום תקין בעברית'})}}]});
  const result=await j(post(s,'summary',{id,length:'short'}));
  assert.equal(result.summary,'סיכום תקין בעברית');
 }finally{
  process.env.AI_PROVIDER=provider;
  if(key===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=key;
  h.state.openAiResponse=null;
 }
});
test('near-duplicate long questions are refilled but distinct numbers and negation survive',async()=>{
 const s=await h.login(),id=await h.upload(s);
 const questions=['מה התפקיד המרכזי של מערכת ההפעלה בניהול משאבי המחשב','מה התפקיד המרכזי של מערכת ההפעלה בניהול משאבי המחשב כיום','מדוע מערכת ההפעלה לא מנהלת משאבי מחשב מסוימים','מה המשמעות של 1 תהליכונים בתוך תהליך','מה המשמעות של 2 תהליכונים בתוך תהליך'];
 let calls=0;
 h.state.aiOverride=call=>{
  const count=Number(call.task.match(/בדיוק (\d+) שאלות/)?.[1]);
  const list=++calls===1?questions:Array.from({length:count},(_,i)=>'מהו מושג חלופי מספר '+(i+100));
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({questions:list,modelAnswers:list.map(()=> 'תשובה לימודית')})}]}}]});
 };
 try{
  const job=await h.job('studyTools',s,{id,kind:'open',count:5,difficulty:'easy'});
  const result=await j(get(s,'aiJobStatus',job));
  assert.equal(result.ok,true);assert.ok(calls>1);
  assert.equal(result.data.questions.length,5);
  assert.ok(result.data.questions.includes(questions[0]));
  assert.ok(!result.data.questions.includes(questions[1]));
  for(const question of questions.slice(2))assert.ok(result.data.questions.includes(question));
 }finally{h.state.aiOverride=null}
});
