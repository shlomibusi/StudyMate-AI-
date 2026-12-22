// Optional real-provider acceptance against the ACTUAL server code with an isolated DB.
// Never executes under test:all or CI. No production user or real document is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {modelName} from '../support/live-gemini-policy.mjs';
import {profileBudgets as profiles,liveBudget} from '../support/live-profiles.mjs';
import {groundingMaterial,groundingCases,checkGroundingAnswer,inspectLabClaims} from '../support/grounding-reference.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHarness,expectJson} from '../support/harness.mjs';
import {referenceMaterial,longMaterial,summaryTargets,wordCount,gradeQuestion,gradingCases,checkGrade} from '../support/quality-reference.mjs';
import {ocrReference} from '../support/ocr-reference.mjs';
import {validHebrewOutput} from '../../server/lib/language.mjs';
const profile=process.env.STUDYMATE_LIVE_PROFILE;
const key=process.env.STUDYMATE_LIVE_GEMINI_KEY;
const consent=process.env.STUDYMATE_LIVE_CONFIRM==='I_ACCEPT_LIVE_REQUESTS'&&process.env.STUDYMATE_GEMINI_FREE_TIER==='YES';
test('real Gemini: independent reference evaluation ('+(profile||'not selected')+')',{skip:!consent&&'Explicit consent and confirmed free tier required',timeout:300000},async()=>{
 assert.ok(Object.hasOwn(profiles,profile),'Select one profile: '+Object.keys(profiles).join(', '));
 assert.ok(key,'Set STUDYMATE_LIVE_GEMINI_KEY locally; do not commit or share it.');
 const primary=modelName(process.env.STUDYMATE_LIVE_MODEL);
 const fallback=['failover','outage'].includes(profile)?modelName(process.env.STUDYMATE_LIVE_FALLBACK_MODEL):null;
 const models=fallback?[primary,fallback]:[primary];
 const count=Number(process.env.STUDYMATE_LIVE_QUESTION_COUNT||5);
 const difficulty=process.env.STUDYMATE_LIVE_DIFFICULTY||'medium';
 assert.ok([5,10,20].includes(count)&&['easy','medium','hard'].includes(difficulty),'Invalid practice parameters');
 const budget=liveBudget(profile,count);
 const h=await createHarness({liveGeminiKey:key,liveGeminiBudget:budget,liveGeminiModels:models,simulatePrimary503:profile==='failover'});
 const evidence={profile,models,mode:'real Gemini, isolated application server and database',date:new Date().toISOString(),status:'failed',manualFactualReview:'not-tested',budget};
 const j=(p,status=200)=>Promise.resolve(p).then(r=>expectJson(r,status));
 try{
  const s=await h.login();
  const source=Object.hasOwn(summaryTargets,profile)?longMaterial:profile==='grounding'?groundingMaterial:referenceMaterial;
  const id=await h.upload(s,new File([source],'reference.txt',{type:'text/plain'}));
  const jobResult=async(action,body)=>{
   const token=await h.job(action,s,{id,...body});
   const r=await j(h.request('aiJobStatus',{cookie:s.cookie,id:token}));
   return r;
  };
  const job=async(action,body)=>{const r=await jobResult(action,body);assert.equal(r.ok,true,'Real Gemini job failed; no additional test jobs will run.');return r.data;};
  if(Object.hasOwn(summaryTargets,profile)){
   const r=await job('summary',{length:profile});
   const count=wordCount(r.summary),[min,max]=summaryTargets[profile];
   evidence.summary={target:[min,max],words:count,sourceWords:wordCount(source),source,output:r.summary,numericClaims:inspectLabClaims(r.summary)};
   assert.notEqual(evidence.summary.numericClaims.status,'failed','Summary contains an incorrect recognized numeric claim');
   assert.ok(validHebrewOutput(r.summary),'Language validation');
   assert.ok(count>=min&&count<=max,'Actual word count '+count+' outside '+min+'–'+max);
   const doc=await j(h.request('document',{cookie:s.cookie,id}));
   assert.equal(doc.versions.find(v=>v.variant===profile).body,r.summary);
  }else if(profile==='practice'){
   const quiz=await job('quiz',{count,difficulty});
   const q=await job('studyTools',{kind:'open',count,difficulty});
   const answers=Object.fromEntries(quiz.questions.map(x=>[x.id,0]));
   const grade=await j(h.request('submit',{cookie:s.cookie,body:{id:quiz.id,answers}}));
   const history=await j(h.request('examHistory',{cookie:s.cookie,id:quiz.id}));
   const {rows}=await h.db.query('SELECT payload FROM study_items WHERE id=$1',[q.id]);
   evidence.practice={source,count,difficulty,questions:history.questions,openQuestions:q.questions,modelAnswers:rows[0].payload.modelAnswers,observedGrade:grade.grade};
   assert.equal(quiz.questions.length,count);assert.equal(q.questions.length,count);
   assert.equal(new Set(q.questions).size,count);assert.equal(new Set(quiz.questions.map(x=>x.prompt)).size,count);
   assert.ok(history.questions.every(x=>x.options.length===4&&new Set(x.options).size===4&&Number.isInteger(x.correct)&&x.correct>=0&&x.correct<4));
   assert.ok(history.questions.every(x=>validHebrewOutput(x.prompt)&&validHebrewOutput(x.explanation)));assert.ok(q.questions.every(validHebrewOutput));assert.ok(rows[0].payload.modelAnswers.every(validHebrewOutput));
   assert.equal(grade.grade,Math.round(grade.feedback.filter(x=>x.correct===x.selected).length*100/count));
  }else if(profile==='grading'){
   // Seed a controlled test-only exam in the isolated DB. Duplicate wording is intentional:
   // test equivalent answers to the SAME question, not the model's ability to generate a quiz.
   const item=randomUUID(),questions=gradingCases.map(()=>gradeQuestion);
   await h.db.query("INSERT INTO study_items(id,user_id,document_id,kind,payload) VALUES ($1,$2,$3,'open',$4::jsonb)",[item,s.user.id,id,JSON.stringify({questions,modelAnswers:gradingCases.map(()=>gradingCases[0].answer),difficulty:'easy'})]);
   const result=await job('studyTools',{kind:'openGrade',item,answers:gradingCases.map(c=>c.answer)});
   evidence.grading={source,question:gradeQuestion,cases:gradingCases.map((c,i)=>({...c,observed:result.feedback[i]})),grade:result.grade};
   evidence.manualFactualReview='not-tested';
   assert.ok(result.feedback.every(x=>validHebrewOutput(x.explanation)&&validHebrewOutput(x.modelAnswer)),'Live grading feedback must be Hebrew');
   assert.ok(checkGrade(result.feedback),'Live scores disagree with the independent marking key or equivalent-answer tolerance');
   assert.equal(result.grade,Math.round(result.feedback.reduce((sum,x)=>sum+x.score,0)/gradingCases.length));
   const list=await j(h.request('list',{cookie:s.cookie}));assert.equal(list.scores[0].grade,result.grade);
  }else if(profile==='chat'){
   const inSource=await job('studyTools',{kind:'chat',question:'מהי מנת הזמן בדוגמה לפי המסמך?'});
   const missing=await job('studyTools',{kind:'chat',question:'כמה מסגרות פיזיות הוגדרו במסמך?'});
   evidence.chat={source,inSource,missing};
   assert.ok(validHebrewOutput([inSource.answer,missing.answer]));
   assert.match(inSource.answer,/3|שלוש/);
   assert.match(missing.answer,/לא (?:נמסר|צוין|מופיע|מצוין|ניתן|מפורט)|אינו (?:מופיע|מצוין)|אין (?:מידע|נתון|אזכור)/);
  }else if(profile==='grounding'){
   evidence.grounding={source,cases:[]};
   for(const item of groundingCases){
    const result=await job('studyTools',{kind:'chat',question:item.question});
    const passed=validHebrewOutput(result.answer)&&checkGroundingAnswer(item,result.answer);
    evidence.grounding.cases.push({...item,answer:result.answer,passed});
    assert.ok(passed,'Independent grounding benchmark failed: '+item.label);
   }
  }else if(profile==='failover'||profile==='outage'){
   const question='מהי מנת הזמן בדוגמה לפי המסמך? ענה בעברית.';
   const r=await jobResult('studyTools',{kind:'chat',question});
   const events=h.providerEvents;
   const genuineError=events.some(e=>e.kind==='provider-generation'&&e.status===503);
   const realFallback=events.some(e=>e.kind==='provider-generation'&&e.model===fallback&&e.status===200);
   evidence.recovery={source,question,result:r,simulatedPrimary:profile==='failover',actual503Observed:genuineError,realFallback,
    outcome:profile==='failover'?'controlled-primary-failure':genuineError?(r.ok?'recovered-from-observed-503':'observed-503-not-recovered'):'real-overload-not-observed'};
   assert.equal(r.ok,true,'Gemini unavailable; stop and inspect real status events');
   assert.ok(validHebrewOutput(r.data.answer)&&/(?:^|[^0-9])3(?:[^0-9]|$)|שלוש/u.test(r.data.answer));
   if(profile==='failover'){
    assert.ok(events.some(e=>e.kind==='simulated-primary-overload')&&realFallback,'Expected simulated 503 followed by actual fallback generation');
   }
  }else{
   const r=await j(h.request('upload',{cookie:s.cookie,file:new File([Buffer.from(ocrReference,'base64')],'reference.png',{type:'image/png'})}),201);
   const doc=await j(h.request('document',{cookie:s.cookie,id:r.id}));
   evidence.ocr={expected:['P42','3 milliseconds','17','4'],text:doc.text};
   assert.match(doc.text,/P\s*42/i);assert.match(doc.text,/3\s*(?:milliseconds|ms)/i);assert.match(doc.text,/17/);assert.match(doc.text,/\b4\b/);
  }
  evidence.status=profile==='outage'&&!evidence.recovery.actual503Observed?'not-observed-real-overload':'passed-automated-checks';
 }finally{
  evidence.providerRequests=h.providerRequests;
  evidence.providerEvents=h.providerEvents;
  await h.close();
  await mkdir(new URL('../results/',import.meta.url),{recursive:true});
  await writeFile(new URL('../results/live-gemini-'+profile+'-'+primary+(fallback?'-to-'+fallback:'')+(profile==='practice'?'-'+count+'-'+difficulty:'')+'.json',import.meta.url),JSON.stringify(evidence,null,2));
 }
});
