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
