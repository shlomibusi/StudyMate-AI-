// Optional real-provider acceptance against the ACTUAL server code with an isolated DB.
// Never executes under test:all or CI. No production user or real document is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHarness,expectJson} from '../support/harness.mjs';
import {referenceMaterial,longMaterial,summaryTargets,wordCount,gradeQuestion,gradingCases,checkGrade} from '../support/quality-reference.mjs';
import {ocrReference} from '../support/ocr-reference.mjs';
import {validHebrewOutput} from '../../server/lib/language.mjs';
const profiles={short:3,medium:6,long:12,practice:9,grading:6,chat:6,ocr:3};
const profile=process.env.STUDYMATE_LIVE_PROFILE;
const key=process.env.STUDYMATE_LIVE_GEMINI_KEY;
const consent=process.env.STUDYMATE_LIVE_CONFIRM==='I_ACCEPT_LIVE_REQUESTS'&&process.env.STUDYMATE_GEMINI_FREE_TIER==='YES';
test('real Gemini: independent reference evaluation ('+(profile||'not selected')+')',{skip:!consent&&'Explicit consent and confirmed free tier required',timeout:300000},async()=>{
 assert.ok(Object.hasOwn(profiles,profile),'Select one profile: '+Object.keys(profiles).join(', '));
 assert.ok(key,'Set STUDYMATE_LIVE_GEMINI_KEY locally; do not commit or share it.');
 const h=await createHarness({liveGeminiKey:key,liveGeminiBudget:profiles[profile]});
 const evidence={profile,mode:'real Gemini, isolated application server and database',date:new Date().toISOString(),status:'failed',manualFactualReview:'not-tested'};
 const j=(p,status=200)=>Promise.resolve(p).then(r=>expectJson(r,status));
 try{
  const s=await h.login();
  const source=Object.hasOwn(summaryTargets,profile)?longMaterial:referenceMaterial;
  const id=await h.upload(s,new File([source],'reference.txt',{type:'text/plain'}));
  const job=async(action,body)=>{
   const token=await h.job(action,s,{id,...body});
   const r=await j(h.request('aiJobStatus',{cookie:s.cookie,id:token}));
   assert.equal(r.ok,true,'Real Gemini job failed; no additional test jobs will run.');
   return r.data;
  };
  if(Object.hasOwn(summaryTargets,profile)){
   const r=await job('summary',{length:profile});
   const count=wordCount(r.summary),[min,max]=summaryTargets[profile];
   evidence.summary={target:[min,max],words:count,sourceWords:wordCount(source),source,output:r.summary};
   assert.ok(validHebrewOutput(r.summary),'Language validation');
   assert.ok(count>=min&&count<=max,'Actual word count '+count+' outside '+min+'–'+max);
   const doc=await j(h.request('document',{cookie:s.cookie,id}));
   assert.equal(doc.versions.find(v=>v.variant===profile).body,r.summary);
  }else if(profile==='practice'){
   const quiz=await job('quiz',{count:5,difficulty:'medium'});
   const q=await job('studyTools',{kind:'open',count:5,difficulty:'medium'});
   const answers=Object.fromEntries(quiz.questions.map(x=>[x.id,0]));
   const grade=await j(h.request('submit',{cookie:s.cookie,body:{id:quiz.id,answers}}));
   const history=await j(h.request('examHistory',{cookie:s.cookie,id:quiz.id}));
   const {rows}=await h.db.query('SELECT payload FROM study_items WHERE id=$1',[q.id]);
   evidence.practice={source,questions:history.questions,openQuestions:q.questions,modelAnswers:rows[0].payload.modelAnswers,observedGrade:grade.grade};
   assert.equal(quiz.questions.length,5);assert.equal(q.questions.length,5);
   assert.equal(new Set(q.questions).size,5);assert.equal(new Set(quiz.questions.map(x=>x.prompt)).size,5);
   assert.ok(history.questions.every(x=>validHebrewOutput(x.prompt)&&validHebrewOutput(x.explanation)));assert.ok(q.questions.every(validHebrewOutput));assert.ok(rows[0].payload.modelAnswers.every(validHebrewOutput));
   assert.equal(grade.grade,Math.round(grade.feedback.filter(x=>x.correct===x.selected).length*100/5));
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
  }else{
   const r=await j(h.request('upload',{cookie:s.cookie,file:new File([Buffer.from(ocrReference,'base64')],'reference.png',{type:'image/png'})}),201);
   const doc=await j(h.request('document',{cookie:s.cookie,id:r.id}));
   evidence.ocr={expected:['P42','3 milliseconds','17','4'],text:doc.text};
   assert.match(doc.text,/P\s*42/i);assert.match(doc.text,/3\s*(?:milliseconds|ms)/i);assert.match(doc.text,/17/);assert.match(doc.text,/\b4\b/);
  }
  evidence.status='passed-automated-checks';
 }finally{
  evidence.providerRequests=h.providerRequests;
  await h.close();
  await mkdir(new URL('../results/',import.meta.url),{recursive:true});
  await writeFile(new URL('../results/live-gemini-'+profile+'.json',import.meta.url),JSON.stringify(evidence,null,2));
 }
});
