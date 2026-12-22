// Interactive evidence checklist: no network and no automated claims about human perception.
import {createInterface} from 'node:readline/promises';
import {stdin,stdout} from 'node:process';
import {mkdir,writeFile} from 'node:fs/promises';
if(!stdin.isTTY)throw Error('Run this manual acceptance checklist in an interactive terminal.');
const rl=createInterface({input:stdin,output:stdout});
const cases=[
 ['Identity confirmation email','Register with a dedicated synthetic account; verify receipt, link and successful login.'],
 ['Password reset email','Request reset once for that test account; verify receipt, link, new password and old password rejection.'],
 ['Live AI semantic review','From the live acceptance output compare every factual claim to the reference source, ensure exactly one valid multiple-choice answer, relevant questions, no unsupported facts and appropriate Hebrew. For grading use independently marked answers.'],
 ['Live summary source and length review','Run real-provider profiles short, medium, long separately. Open the JSON evidence and compare every fact and number against the source. Confirm each actual word count and missing/unsupported claims.'],
 ['Live multiple-choice and open question factual review','Review every generated prompt, option, indicated correct answer, explanation and open model answer against the independent study source. Check level and plausibility; record defects.'],
 ['Fixed-question semantic grading','Run the grading reference profile. Compare both equivalent answers, partial, wrong, irrelevant, nonsense and injection against the independent score intervals. Record fairness and Hebrew rationale.'],
 ['Physical Android','On a physical Android device with a new test user verify registration, confirmation email, login, upload, summaries, quiz, open answers, chat, progress, logout, re-login, touch and keyboard. Record model, OS, browser and defects.'],
 ['Physical iPhone','Repeat the same acceptance flow on a physical iPhone in Safari; emulator results are insufficient. Record model, iOS version and defects.'],
 ['Actual Hebrew speech','On desktop and a real phone play a Hebrew summary, listen to pronunciation and clarity, pause/resume, change rate mid-sentence and stop.'],
 ['Native PDF save','Choose Save as PDF in actual print dialog, open saved file and inspect all pages, Hebrew RTL, formulas, page breaks and content.'],
 ['Screen reader','Use NVDA/VoiceOver with keyboard; confirm names, focus order, status messages, dialog/controls, mobile reflow and no keyboard trap.'],
 ['Netlify and Gemini configuration','In owner consoles confirm the deployed secret is marked Secret, Functions scope where supported, no client exposure, associated Gemini project Free tier and no enabled paid billing.'],
];
const results=[];
try{
 for(const [name,procedure] of cases){
  console.log('\n'+name+'\n'+procedure);
  let status;do{status=(await rl.question('Result [pass/fail/not-tested]: ')).trim().toLowerCase()}while(!['pass','fail','not-tested'].includes(status));
  let evidence;do{evidence=(await rl.question('Non-sensitive evidence or defect (no keys/passwords): ')).trim()}while(status!=='not-tested'&&!evidence);
  results.push({name,status,evidence});
 }
}finally{rl.close()}
await mkdir('tests/results',{recursive:true});await writeFile('tests/results/manual-acceptance.json',JSON.stringify({recordedAt:new Date().toISOString(),results},null,2));
console.log('Report: tests/results/manual-acceptance.json');
if(results.some(r=>r.status==='fail'))process.exitCode=1;
