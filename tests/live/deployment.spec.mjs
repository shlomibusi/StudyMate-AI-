import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {consent,deployment,credentials} from './settings.mjs';
import {referenceMaterial,longMaterial,summaryTargets,wordCount} from '../support/quality-reference.mjs';
import {ocrReference} from '../support/ocr-reference.mjs';
import {validHebrewOutput} from '../../server/lib/language.mjs';
test.skip(!consent,'Live requests disabled; explicit opt-in required');
const aiEnabled=process.env.STUDYMATE_RUN_LIVE_AI==='YES';
const profile=process.env.STUDYMATE_LIVE_PROFILE||'short';
const supported=['short','medium','long','practice','chat','ocr'];
test('real Identity, hosted database and Blobs; optional single bounded live AI profile',async({page},testInfo)=>{
 const origin=deployment(),{email,password}=credentials();
 if(aiEnabled){
  expect(process.env.STUDYMATE_GEMINI_FREE_TIER,'Confirm Gemini free tier before live AI').toBe('YES');
  expect(supported).toContain(profile);
 }
 await page.goto('/');await page.locator('#email').fill(email);await page.locator('#password').fill(password);
 await page.locator('#loginSubmit').click();await expect(page.locator('#workspace')).toBeVisible({timeout:45000});
 const api='/.netlify/functions/api?action=';
 const request=page.request,headers={origin};
 async function checked(response,status=200){expect(response.status()).toBe(status);return response.json()}
 const get=(action,id)=>request.get(api+action+(id?'&id='+id:''));
 const post=(action,data)=>request.post(api+action,{headers,data});
 const me=await checked(await get('me'));expect(me.user.email.toLowerCase()).toBe(email.toLowerCase());
 // This suite may submit/clear generated exams. Never use an ordinary learner account.
 const initial=await checked(await get('list'));
 expect(initial.docs.length+initial.scores.length+initial.quizzes.length,'Use a NEW, empty verified dedicated account').toBe(0);
 const docs=[],quizIds=new Set(),scoreIds=new Set();
 const evidence={profile:aiEnabled?profile:'storage',origin,status:'failed',manualFactualReview:'not-tested'};
 const source=aiEnabled&&Object.hasOwn(summaryTargets,profile)?longMaterial:referenceMaterial;
 async function upload(buffer,name,mimeType){
  const r=await checked(await request.post(api+'upload',{headers,multipart:{file:{name,mimeType,buffer}}}),201);
  docs.push(r.id);const download=await get('download',r.id);expect(download.status()).toBe(200);expect(await download.body()).toEqual(buffer);
  return r.id;
 }
 async function job(action,data){
  const token=randomUUID();
  const start=await request.post('/.netlify/functions/ai-background?action='+action+'&job='+token,{headers,data});
  expect(start.ok()).toBe(true);
  const deadline=Date.now()+250000;
  while(Date.now()<deadline){
   await new Promise(r=>setTimeout(r,5000));
   const result=await checked(await get('aiJobStatus',token));
   if(result.done){expect(result.ok,'Live AI job failed; stop rather than retry').toBe(true);return result.data}
  }
  throw Error('Live job timed out; stop to conserve quota');
 }
 try{
  const id=await upload(Buffer.from(source),'synthetic-acceptance-'+randomUUID()+'.txt','text/plain');
  const doc=await checked(await get('document',id));expect(doc.text).toBe(source);
  expect((await checked(await get('list'))).docs.some(d=>d.id===id)).toBe(true);
  if(aiEnabled&&Object.hasOwn(summaryTargets,profile)){
   const r=await job('summary',{id,length:profile});const words=wordCount(r.summary),[min,max]=summaryTargets[profile];
   evidence.summary={source,output:r.summary,words,target:[min,max]};
   expect(validHebrewOutput(r.summary)).toBe(true);expect(words).toBeGreaterThanOrEqual(min);expect(words).toBeLessThanOrEqual(max);
   expect((await checked(await get('document',id))).versions.find(v=>v.variant===profile).body).toBe(r.summary);
  }
  if(aiEnabled&&profile==='practice'){
   const quiz=await job('quiz',{id,count:5,difficulty:'medium'});quizIds.add(quiz.id);scoreIds.add(quiz.id);
   expect(quiz.questions).toHaveLength(5);expect(new Set(quiz.questions.map(q=>q.prompt)).size).toBe(5);
   for(const q of quiz.questions){expect(q.options).toHaveLength(4);expect(new Set(q.options).size).toBe(4);expect(q.correct).toBeUndefined()}
   const answers=Object.fromEntries(quiz.questions.map(q=>[q.id,0]));
   const result=await checked(await post('submit',{id:quiz.id,answers}));
   expect(result.grade).toBe(Math.round(result.feedback.filter(f=>f.correct===f.selected).length*100/5));
   const history=await checked(await get('examHistory',quiz.id));
   const open=await job('studyTools',{id,kind:'open',count:5,difficulty:'medium'});
   expect(open.questions).toHaveLength(5);expect(new Set(open.questions).size).toBe(5);
   const graded=await job('studyTools',{id,kind:'openGrade',item:open.id,answers:['???','???','???','???','???']});scoreIds.add(graded.id);
   evidence.practice={source,questions:history.questions,openQuestions:open.questions,feedback:graded.feedback,grade:graded.grade};
   expect(graded.grade).toBe(0);
   expect((await checked(await get('list'))).scores.map(x=>x.id).sort()).toEqual([...scoreIds].sort());
  }
  if(aiEnabled&&profile==='chat'){
   const known=await job('studyTools',{id,kind:'chat',question:'מהי מנת הזמן בדוגמה לפי המסמך?'});
   const unknown=await job('studyTools',{id,kind:'chat',question:'כמה מסגרות פיזיות הוגדרו במסמך?'});
   evidence.chat={source,known,unknown};
   expect(validHebrewOutput([known.answer,unknown.answer])).toBe(true);
   expect(known.answer).toMatch(/3|שלוש/);
   expect(unknown.answer).toMatch(/לא (?:נמסר|צוין|מופיע|מצוין|ניתן|מפורט)|אינו (?:מופיע|מצוין)|אין (?:מידע|נתון|אזכור)/);
  }
  if(aiEnabled&&profile==='ocr'){
   const image=await upload(Buffer.from(ocrReference,'base64'),'synthetic-ocr-'+randomUUID()+'.png','image/png');
   const result=await checked(await get('document',image));evidence.ocr={expected:['P42','3 milliseconds','17','4'],text:result.text};
   expect(result.text).toMatch(/P\s*42/i);expect(result.text).toMatch(/3\s*(?:milliseconds|ms)/i);expect(result.text).toMatch(/17/);expect(result.text).toMatch(/\b4\b/);
  }
  evidence.status='passed-automated-checks';
 }finally{
  // Attach evidence even when an assertion fails; includes artificial study content only.
  await testInfo.attach('live-review',{contentType:'application/json',body:Buffer.from(JSON.stringify(evidence,null,2))});
  try{
   if(quizIds.size){
    const list=await checked(await get('list'));
    for(const q of list.quizzes.filter(q=>quizIds.has(q.id))){
     const pending=await checked(await get('resume',q.id));await checked(await post('submit',{id:q.id,answers:Object.fromEntries(pending.questions.map(x=>[x.id,0]))}));
    }
   }
   const list=await checked(await get('list'));
   // Never clear history if an untracked result exists (e.g. another browser used the account).
   if(list.scores.length&&list.scores.every(x=>scoreIds.has(x.id)))await checked(await post('clearHistory',{}));
   for(const id of docs){
    await checked(await post('delete',{id}));
    expect((await get('document',id)).status()).toBe(404);
    expect((await get('download',id)).status()).toBe(404);
   }
  }finally{await post('logout',{})}
 }
});
