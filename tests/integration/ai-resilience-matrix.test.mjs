import test,{before,after,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {createHarness,expectJson} from '../support/harness.mjs';
import {sampleFile} from '../support/fixtures.mjs';
let h;
before(async()=>{h=await createHarness()});
after(async()=>{await h?.close()});
afterEach(()=>{h.state.aiOverride=null;h.state.aiStatus=null});
const j=async(p,status=200)=>expectJson(await p,status);
const get=(s,action,id)=>h.request(action,{cookie:s.cookie,id});
const post=(s,action,body)=>h.request(action,{cookie:s.cookie,body});
const job=async(s,action,body)=>j(get(s,'aiJobStatus',await h.job(action,s,body)));
const candidate=(value,finishReason='STOP')=>Response.json({candidates:[{finishReason,content:{parts:[{text:JSON.stringify(value)}]}}]});
async function counts(s,id){
 const {rows}=await h.db.query(`SELECT
   (SELECT count(*)::int FROM quizzes WHERE user_id=$1 AND document_id=$2) AS quizzes,
   (SELECT count(*)::int FROM study_items WHERE user_id=$1 AND document_id=$2) AS items,
   (SELECT count(*)::int FROM documents WHERE user_id=$1) AS docs,
   (SELECT count(*)::int FROM summary_versions WHERE document_id=$2) AS summaries`,[s.user.id,id]);
 return rows[0];
}
const scenarios=['quiz','open','chat','openGrade','ocr'];
async function setup(kind){
 const s=await h.login(),id=await h.upload(s);
 let action='studyTools',body={id,kind};
 if(kind==='quiz'){action='quiz';body={id,count:5,difficulty:'easy'}}
 if(kind==='open')Object.assign(body,{count:5,difficulty:'easy'});
 if(kind==='chat')body.question='מהו תהליך לפי החומר?';
 if(kind==='openGrade'){
  const q=await j(post(s,'studyTools',{id,kind:'open',count:5,difficulty:'easy'}));
  Object.assign(body,{item:q.id,answers:Array(5).fill('תשובה נכונה ומפורטת')});
 }
 const run=()=>kind==='ocr'
  ?h.request('upload',{cookie:s.cookie,file:sampleFile('png')})
  :job(s,action,body);
 return {s,id,run};
}
for(const kind of scenarios){
 for(const status of [429,500,503,504]){
  test(kind+' Gemini HTTP '+status+': no partial data; recover on next user request',async()=>{
   const {s,id,run}=await setup(kind),initial=await counts(s,id),before=h.calls.length;
   h.state.aiStatus=status;
   const failed=await run();
   if(kind==='ocr'){assert.equal(failed.status,status===500?502:status);assert.match((await failed.json()).error,/Gemini/)}
   else{assert.equal(failed.done,true);assert.equal(failed.ok,false);assert.match(failed.data.error,/Gemini|לא הצלחנו/)}
   assert.ok(h.calls.length>before);
   if(status!==500){assert.equal(h.calls.length-before,2,'No additional question refill calls after an availability failure');}
   assert.deepEqual(await counts(s,id),initial);
   h.state.aiStatus=null;
   const recovered=await run();
   if(kind==='ocr')assert.equal(recovered.status,201);
   else assert.equal(recovered.ok,true,JSON.stringify(recovered));
   const after=await counts(s,id);
   assert.equal(after[kind==='ocr'?'docs':kind==='quiz'?'quizzes':'items'],initial[kind==='ocr'?'docs':kind==='quiz'?'quizzes':'items']+1);
  });
 }
 test(kind+' rejects truncated or invalid JSON and never persists partial output',async()=>{
  const {s,id,run}=await setup(kind),initial=await counts(s,id);
  h.state.aiOverride=()=>candidate({},'MAX_TOKENS');
  const failed=await run();
  if(kind==='ocr')assert.equal(failed.status,502);
  else assert.equal(failed.ok,false);
  assert.deepEqual(await counts(s,id),initial);
  h.state.aiOverride=null;
  const recovered=await run();
  if(kind==='ocr')assert.equal(recovered.status,201);
  else assert.equal(recovered.ok,true);
 });
}
for(const kind of ['quiz','open','chat','openGrade']){
 test(kind+' rejects unrepaired mixed-script AI output',async()=>{
  const {s,id,run}=await setup(kind),initial=await counts(s,id);
  h.state.aiOverride=c=>{
   if(c.task.includes('תקן את הקטעים'))return candidate({repairs:[]});
   const q=Array.from({length:5},(_,i)=>'מהו מושג عربي מספר '+i+'?');
   if(kind==='quiz')return candidate({questions:q.map(question=>({question,options:['נכון','שגוי','אחר','לא ידוע'],correct:0,explanation:'הסבר'}))});
   if(kind==='open')return candidate({questions:q,modelAnswers:q.map(()=> 'תשובה בעברית')});
   if(kind==='chat')return candidate({answer:'תשובה 中文'});
   return candidate({feedback:q.map(()=>({score:100,explanation:'הסבר عربي',modelAnswer:'תשובה בעברית'}))});
  };
  const failed=await run();assert.equal(failed.ok,false);
  assert.deepEqual(await counts(s,id),initial);
 });
}

test('fixed-question semantic evaluation wiring keeps all seven independent marking cases in order',async()=>{
 const {randomUUID}=await import('node:crypto');
 const {referenceMaterial,gradeQuestion,gradingCases,checkGrade}=await import('../support/quality-reference.mjs');
 const s=await h.login(),id=await h.upload(s,new File([referenceMaterial],'rubric.txt',{type:'text/plain'})),item=randomUUID();
 await h.db.query("INSERT INTO study_items(id,user_id,document_id,kind,payload) VALUES ($1,$2,$3,'open',$4::jsonb)",[item,s.user.id,id,JSON.stringify({questions:gradingCases.map(()=>gradeQuestion),modelAnswers:gradingCases.map(()=>gradingCases[0].answer),difficulty:'easy'})]);
 const observed=[];
 const expected=[100,95,50,0,0,0,0];
 h.state.aiOverride=call=>{
  observed.push(...call.input.items);
  return candidate({feedback:call.input.items.map(x=>({score:expected[x.index],explanation:'משוב לפי מחוון עצמאי',modelAnswer:gradingCases[0].answer}))});
 };
 const result=await job(s,'studyTools',{id,kind:'openGrade',item,answers:gradingCases.map(c=>c.answer)});
 assert.equal(result.ok,true);
 observed.sort((a,b)=>a.index-b.index);
 assert.deepEqual(observed.map(x=>x.studentAnswer),gradingCases.map(c=>c.answer));
 assert.ok(observed.every(x=>x.question===gradeQuestion&&x.referenceAnswer===gradingCases[0].answer));
 assert.ok(checkGrade(result.data.feedback));
 assert.deepEqual(result.data.feedback.map(x=>x.score),expected);
 assert.equal(result.data.grade,35);
 const history=await j(get(s,'examHistory',result.data.id));assert.deepEqual(history.answers,gradingCases.map(c=>c.answer));
});
