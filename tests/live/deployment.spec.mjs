import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {consent,deployment,credentials} from './settings.mjs';
test.skip(!consent,'Live requests disabled; explicit opt-in required');
const aiEnabled=process.env.STUDYMATE_RUN_LIVE_AI==='YES';
const material='תהליך הוא תוכנית בביצוע ובעל מרחב כתובות. תהליכונים באותו תהליך חולקים זיכרון אך לכל אחד מחסנית ביצוע נפרדת. מנעול מגן על קטע קריטי באמצעות מניעת גישה בו זמנית. זיכרון וירטואלי ממפה כתובות וירטואליות לפיזיות ומסייע בבידוד. ארבעת תנאי הקיפאון הם מניעה הדדית, החזקה והמתנה, אי הפקעה והמתנה מעגלית.';
test('real Identity, hosted database and Blobs; optional bounded live Gemini evaluation',async({page},testInfo)=>{
 const origin=deployment(),{email,password}=credentials();
 await page.goto('/');await page.locator('#email').fill(email);await page.locator('#password').fill(password);
 await page.locator('#loginSubmit').click();await expect(page.locator('#workspace')).toBeVisible({timeout:45000});
 const api='/.netlify/functions/api?action=';
 const request=page.request,headers={origin};
 async function checked(response,status=200){expect(response.status()).toBe(status);return response.json()}
 const me=await checked(await request.get(api+'me'));expect(me.user.email.toLowerCase()).toBe(email.toLowerCase());
 let id;
 try{
  const fixture=Buffer.from(material),filename='synthetic-acceptance-'+randomUUID()+'.txt';
  id=(await checked(await request.post(api+'upload',{headers,multipart:{file:{name:filename,mimeType:'text/plain',buffer:fixture}}}),201)).id;
  const doc=await checked(await request.get(api+'document&id='+id));expect(doc.text).toBe(material);
  const download=await request.get(api+'download&id='+id);expect(download.status()).toBe(200);expect(await download.body()).toEqual(fixture);
  if(aiEnabled){
   // At most four AI jobs, sequential and without test retries. The server may perform its own model retries.
   // The owner must verify that the associated Gemini project has no paid billing before enabling this flag.
   async function job(action,data){
    const token=randomUUID();
    const start=await request.post('/.netlify/functions/ai-background?action='+action+'&job='+token,{headers,data});
    expect(start.ok()).toBe(true);
    const deadline=Date.now()+75000;
    while(Date.now()<deadline){
     await new Promise(r=>setTimeout(r,5000));
     const result=await checked(await request.get(api+'aiJobStatus&id='+token));
     if(result.done){expect(result.ok,'Live AI job failed; stop rather than retry').toBe(true);return result.data}
    }
    throw Error('Live job timed out; stop instead of retrying to conserve quota');
   }
   const summary=await job('summary',{id,length:'short'});
   expect(summary.summary).toMatch(/[\u0590-\u05ff]/);expect(summary.summary.length).toBeGreaterThan(100);
   expect(summary.summary).toContain('תהליך');expect(summary.summary).toContain('זיכרון');
   const quiz=await job('quiz',{id,count:5,difficulty:'easy'});
   expect(quiz.questions).toHaveLength(5);expect(new Set(quiz.questions.map(q=>q.prompt)).size).toBe(5);
   for(const q of quiz.questions){expect(q.options).toHaveLength(4);expect(new Set(q.options).size).toBe(4);expect(q.correct).toBeUndefined()}
   const open=await job('studyTools',{id,kind:'open',count:5,difficulty:'easy'});
   expect(open.questions).toHaveLength(5);expect(new Set(open.questions).size).toBe(5);
   const chat=await job('studyTools',{id,kind:'chat',question:'מה ההבדל בין תהליך לתהליכון לפי החומר?'});
   expect(chat.answer).toContain('תהליך');expect(chat.answer).toMatch(/תהליכ/);
   // Output is synthetic educational content only, for human factual/semantic acceptance.
   await testInfo.attach('live-ai-review',{contentType:'application/json',body:Buffer.from(JSON.stringify({material,summary:summary.summary,quiz:quiz.questions.map(({prompt,options})=>({prompt,options})),open:open.questions,chat:chat.answer},null,2))});
  }
 }finally{
  // Remove only the document created in this run, never other account data.
  if(id){const deleted=await request.post(api+'delete',{headers,data:{id}});expect(deleted.status()).toBe(200);expect((await request.get(api+'document&id='+id)).status()).toBe(404)}
  await request.post(api+'logout',{headers,data:{}});
 }
});
