import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
const pass='Test-only-password-123';
const email=()=> 'browser-'+randomUUID()+'@example.test';
test.beforeEach(async({page})=>{await page.route('**/*',route=>new URL(route.request().url()).hostname==='localhost'?route.continue():route.abort());});
async function register(page,account){
 await page.goto('/');
 await page.locator('#register').click();
 await page.locator('#registerEmail').fill(account);
 await page.locator('#registerPassword').fill(pass);
 await page.locator('#confirmPassword').fill(pass);
 await page.locator('#registerSubmit').click();
 await expect(page.locator('#authStatus')).toContainText('ההרשמה בוצעה');
 await page.goto('/?from=confirmation#confirmation_token='+encodeURIComponent('confirm-'+account));
 await expect(page.locator('#authStatus')).toContainText('אומתה בהצלחה');
}
async function login(page,account,password=pass){
 await page.locator('#email').fill(account);
 await page.locator('#password').fill(password);
 await page.locator('#loginSubmit').click();
 await expect(page.locator('#workspace')).toBeVisible();
}
async function nav(page,id){
 const desktop=page.locator('#nav [data-go="'+id+'"]'),mobile=page.locator('#mobileBottomNav [data-go="'+id+'"]');
 if(await page.locator('#mobileMore').isVisible()){
  if(await mobile.isVisible())await mobile.click();
  else{await page.locator('#mobileMore').click();await desktop.click();}
 }else await desktop.click();
 await expect(page.locator('#'+id)).toHaveClass(/active/);
}
async function logout(page){await page.locator('.account-menu summary').click();await page.locator('#logout').click();await expect(page.locator('#auth')).toBeVisible();}
async function addMaterial(page){await nav(page,'upload');await page.locator('#loadExample').click();await page.locator('#saveManual').click();await expect(page.locator('#libraryList')).toContainText('מערכות הפעלה');}
test('registration, confirmation, invalid login, successful login, logout and password reset',async({page})=>{
 const account=email();await register(page,account);
 await page.locator('#email').fill(account);await page.locator('#password').fill('Wrong-password-123');await page.locator('#loginSubmit').click();
 await expect(page.locator('#authStatus')).not.toBeEmpty();await expect(page.locator('#workspace')).toBeHidden();
 await login(page,account);await logout(page);
 await page.locator('#email').fill(account);await page.locator('#forgotPassword').click();await page.locator('#recoverForm button[type=submit]').click();
 await expect(page.locator('#authStatus')).toContainText('קישור לאיפוס');
 await page.goto('/?from=recovery#recovery_token='+encodeURIComponent('recovery-'+account));
 const newPass='New-test-password-123';await page.locator('#resetPassword').fill(newPass);await page.locator('#resetConfirm').fill(newPass);
 await page.locator('#resetForm button[type=submit]').click();await expect(page.locator('#authStatus')).toContainText('הסיסמה עודכנה');await login(page,account,newPass);
});
test('learner journey: upload, summary, export, quizzes, grading, chat and persisted progress',async({page})=>{
 const account=email();await register(page,account);await login(page,account);await addMaterial(page);
 await nav(page,'summary');await expect(page.locator('#speechControls')).toBeHidden();
 await page.locator('#summaryLength').selectOption('short');await page.locator('#generateSummary').click();await expect(page.locator('#summaryOutput')).toContainText('סיכום לימודי');
 await expect(page.locator('#summaryExportControls')).toBeVisible();
 const downloading=page.waitForEvent('download');await page.locator('#exportWord').click();expect((await downloading).suggestedFilename()).toMatch(/\.docx?$/i);
 await nav(page,'practice');await page.locator('#quizCount').selectOption('5');await page.locator('#quizDifficulty').selectOption('medium');await page.locator('#startQuiz').click();
 const closed=page.locator('#quizForm .question');await expect(closed).toHaveCount(5);for(const q of await closed.all())await q.locator('input[value="0"]').check();
 await page.locator('#quizForm button[type=submit],#quizForm button').last().click();await expect(page.locator('#quizArea')).toContainText('ציון: 100');
 await page.locator('#chooseOpen').click();await page.locator('#stCount').selectOption('5');await page.locator('#stOpen').click();
 const fields=page.locator('#stOpenForm textarea');await expect(fields).toHaveCount(5);for(const f of await fields.all())await f.fill('תשובה נכונה ומפורטת');
 await page.locator('#stOpenForm button').click();await expect(page.locator('#stOpenArea')).toContainText('ציון: 100');
 await nav(page,'progressPage');await expect(page.locator('#pTests')).toHaveText('2');await expect(page.locator('#pCountMultiple')).toHaveText('1');await expect(page.locator('#pCountOpen')).toHaveText('1');
 await nav(page,'studyTools');await page.locator('#stQuestion').fill('מהו תהליך?');await page.locator('#stAsk').click();await expect(page.locator('#stHistory')).toContainText('תשובה לימודית המבוססת');
 await logout(page);await login(page,account);await nav(page,'library');await expect(page.locator('#libraryList')).toContainText('סיכומים שמורים (1)');
 await nav(page,'progressPage');await expect(page.locator('#pTests')).toHaveText('2');
 await nav(page,'studyTools');await expect(page.locator('#stHistory')).toContainText('מהו תהליך?');
});
test('a second user sees no other user materials or scores; own document can be deleted',async({page})=>{
 const a=email(),b=email();await register(page,a);await login(page,a);await addMaterial(page);await logout(page);
 await register(page,b);await login(page,b);await nav(page,'library');await expect(page.locator('#libraryList')).toHaveText('אין מסמכים');
 await addMaterial(page);page.once('dialog',dialog=>dialog.accept());await page.locator('#libraryList [data-delete]').click();await expect(page.locator('#libraryList')).toHaveText('אין מסמכים');
 await logout(page);await login(page,a);await nav(page,'library');await expect(page.locator('#libraryList')).toContainText('מערכות הפעלה');
});

test('file picker validates and uploads every supported format, preserves exact original downloads',async({page})=>{
 const {sampleFile}=await import('../support/fixtures.mjs');
 const {readFile}=await import('node:fs/promises');
 const account=email();await register(page,account);await login(page,account);
 const files=[new File(['חומר לימוד על מערכות הפעלה ותהליכים. '.repeat(8)],'source-txt.txt',{type:'text/plain'}),...['pdf','jpg','jpeg','png','webp'].map(sampleFile)];
 for(const f of files){
  const bytes=Buffer.from(await f.arrayBuffer()),name='format-'+f.name;
  await nav(page,'upload');await page.locator('#file').setInputFiles({name,mimeType:f.type,buffer:bytes});
  await expect(page.locator('#library')).toHaveClass(/active/);
  const row=page.locator('#libraryList .doc').filter({hasText:name.replace(/\.[^.]+$/,'')}).last();
  // Images have identical base names, so select the newly added document via its exact name.
  const download=page.waitForEvent('download');
  await row.getByText('הורדת מקור',{exact:true}).click();
  const file=await download;expect(await readFile(await file.path())).toEqual(bytes);
  page.once('dialog',dialog=>dialog.accept());await row.locator('[data-delete]').click();
  await expect(page.locator('#libraryList')).toHaveText('אין מסמכים');
 }
 await nav(page,'upload');await page.locator('#file').setInputFiles({name:'invalid.exe',mimeType:'application/octet-stream',buffer:Buffer.from('invalid')});
 await expect(page.locator('.toast').filter({hasText:'נתמכים'})).toBeVisible();
 await expect(page.locator('#file')).toBeEnabled();await expect(page.locator('#pdfNotice')).toBeHidden();
});

async function generateShort(page){
 await nav(page,'summary');await page.locator('#summaryLength').selectOption('short');
 await page.locator('#generateSummary').click();await expect(page.locator('#summaryOutput')).toContainText('סיכום לימודי');
}

test('summary Word contains Hebrew content and selected version; PDF prepares RTL printable document',async({page})=>{
 const {readFile}=await import('node:fs/promises');
 await page.addInitScript(()=>{
  // Native Save as PDF is an OS dialog; capture the actual iframe print invocation.
  window.print=()=>{window.__testPrintCalled=true};
 });
 const account=email();await register(page,account);await login(page,account);
 await addMaterial(page);await generateShort(page);
 const pending=page.waitForEvent('download');await page.locator('#exportWord').click();
 const download=await pending;
 expect(download.suggestedFilename()).toContain('קצר');
 expect(download.suggestedFilename()).toMatch(/\.doc$/);
 const html=await readFile(await download.path(),'utf8');
 expect(html).toContain('dir="rtl"');expect(html).toContain('סיכום לימודי');expect(html).toContain('מערכת הפעלה');
 expect(html).not.toContain('offline-test-key-not-a-real-secret');
 await page.locator('#exportPdf').click();
 const frame=page.frameLocator('iframe');
 await expect(frame.locator('html')).toHaveAttribute('dir','rtl');
 await expect(frame.locator('article')).toContainText('סיכום לימודי');
 await expect(frame.locator('article')).toContainText('מערכת הפעלה');
 await expect.poll(async()=>{const f=page.frames().find(f=>f.url()==='about:srcdoc');return f?f.evaluate(()=>window.__testPrintCalled===true):false}).toBe(true);
});

test('speech controls play, pause, resume, change rate at current offset, stop and reset on navigation',async({page})=>{
 await page.addInitScript(()=>{
  const state={queue:[],paused:false,cancelled:0,resumed:0};
  window.__speechTest=state;
  Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text;}}});
  Object.defineProperty(window,'speechSynthesis',{value:{
   getVoices:()=>[{lang:'he-IL',localService:true}],
   speak(u){state.queue.push(u);if(state.queue.length===1)u.onstart?.()},
   cancel(){state.cancelled++;state.queue=[];state.paused=false},
   pause(){state.paused=true},resume(){state.resumed++;state.paused=false},
   get speaking(){return state.queue.length>0},get pending(){return state.queue.length>1}
  }});
 });
 const account=email();await register(page,account);await login(page,account);await addMaterial(page);
 await nav(page,'summary');await expect(page.locator('#speechControls')).toBeHidden();await generateShort(page);
 await page.locator('#speechPlay').click();await expect(page.locator('#speechStatus')).toContainText('מקריא חלק');
 const initial=await page.evaluate(()=>({text:window.__speechTest.queue[0].text,rate:window.__speechTest.queue[0].rate}));
 expect(initial.rate).toBe(1);
 await page.locator('#speechPause').click();await expect(page.locator('#speechPause')).toHaveText('המשך');
 expect(await page.evaluate(()=>window.__speechTest.paused)).toBe(true);
 await page.locator('#speechPause').click();await expect(page.locator('#speechPause')).toHaveText('השהיה');
 expect(await page.evaluate(()=>window.__speechTest.paused)).toBe(false);
 await page.evaluate(()=>window.__speechTest.queue[0].onboundary({charIndex:3}));
 await page.locator('#speechRate').selectOption('1.5');
 await expect.poll(()=>page.evaluate(()=>window.__speechTest.queue[0]?.rate)).toBe(1.5);
 expect(await page.evaluate(()=>window.__speechTest.queue[0].text)).toBe(initial.text.slice(3));
 await page.locator('#speechStop').click();await expect(page.locator('#speechStatus')).toHaveText('ההקראה נעצרה');
 await expect(page.locator('#speechPause')).toBeDisabled();expect(await page.evaluate(()=>window.__speechTest.queue.length)).toBe(0);
 await page.locator('#speechPlay').click();await nav(page,'library');
 expect(await page.evaluate(()=>window.__speechTest.queue.length)).toBe(0);
});

test('client handles failed AI job and enables retry without offering export or speech for an error',async({page})=>{
 const account=email();await register(page,account);await login(page,account);await addMaterial(page);
 await nav(page,'summary');
 await page.route('**/.netlify/functions/ai-background?**',route=>route.fulfill({status:202}));
 const resultRoute='**/.netlify/functions/api?action=aiJobStatus&**';
 await page.route(resultRoute,route=>route.fulfill({json:{done:true,ok:false,data:{error:'Gemini אינו זמין זמנית'}}}));
 await page.locator('#generateSummary').click();
 await expect(page.locator('#summaryOutput')).toContainText('Gemini אינו זמין זמנית');
 await expect(page.locator('#generateSummary')).toBeEnabled();
 await expect(page.locator('#speechControls')).toBeHidden();await expect(page.locator('#summaryExportControls')).toBeHidden();
 await page.unroute(resultRoute);await page.unroute('**/.netlify/functions/ai-background?**');
 await generateShort(page);await expect(page.locator('#summaryExportControls')).toBeVisible();
});

test('browser never receives test Gemini secret; requests stay on local application and session is HttpOnly',async({page})=>{
 const observed=[];page.on('request',r=>observed.push(r.url()+' '+JSON.stringify(r.headers())+' '+(r.postData()||'')));
 const account=email();await register(page,account);await login(page,account);await addMaterial(page);await generateShort(page);
 const key='offline-test-key-not-a-real-secret';
 const result=await page.evaluate(async()=>{
  const paths=['/','/app.js','/study-tools.js','/identity-sdk.js','/.netlify/functions/api?action=list','/.netlify/functions/api?action=me'];
  return Promise.all(paths.map(async path=>({path,body:await (await fetch(path)).text()})));
 });
 for(const {path,body} of result)expect(body,path).not.toContain(key);
 expect(observed.join('\n')).not.toContain(key);
 expect(observed.filter(x=>x.includes('generativelanguage.googleapis.com'))).toHaveLength(0);
 expect(await page.evaluate(()=>document.cookie)).not.toContain('sm_session=');
 const session=(await page.context().cookies()).find(c=>c.name==='sm_session');
 expect(session?.httpOnly).toBe(true);
});

test('progress computes averages and best scores and filters material; graded answers reopen',async({page})=>{
 const account=email();await register(page,account);await login(page,account);await addMaterial(page);
 await nav(page,'practice');await page.locator('#quizCount').selectOption('5');await page.locator('#startQuiz').click();
 const closed=page.locator('#quizForm .question');await expect(closed).toHaveCount(5);
 for(const [i,q] of (await closed.all()).entries())await q.locator('input[value="'+(i===0?1:0)+'"]').check();
 await page.locator('#quizForm button[type=submit],#quizForm button').last().click();await expect(page.locator('#quizArea')).toContainText('ציון: 80');
 await page.locator('#chooseOpen').click();await page.locator('#stCount').selectOption('5');await page.locator('#stOpen').click();
 const fields=page.locator('#stOpenForm textarea');await expect(fields).toHaveCount(5);for(const f of await fields.all())await f.fill('תשובה נכונה ומפורטת');
 await page.locator('#stOpenForm button').click();await expect(page.locator('#stOpenArea')).toContainText('ציון: 100');
 await nav(page,'progressPage');await expect(page.locator('#pAverage')).toHaveText('90%');await expect(page.locator('#pBest')).toHaveText('100');
 await expect(page.locator('#pAvgMultiple')).toHaveText('80%');await expect(page.locator('#pAvgOpen')).toHaveText('100%');
 await page.locator('#progressSearch').fill('לא קיים');await expect(page.locator('#progressSubjects')).toContainText('לא נמצאו');
 await page.locator('#progressSearch').fill('מערכות');await expect(page.locator('#progressSubjects')).toContainText('מערכות הפעלה');
 await page.locator('#history tr').filter({hasText:'80%'}).getByText('פתיחה').click();
 await expect(page.locator('#examDetail')).toContainText('ציון: 80%');await expect(page.locator('#examDetail')).toContainText('תשובה נכונה');
});
