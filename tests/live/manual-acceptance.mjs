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
  const evidence=(await rl.question('Non-sensitive evidence or defect (no keys/passwords): ')).trim();
  results.push({name,status,evidence});
 }
}finally{rl.close()}
await mkdir('tests/results',{recursive:true});await writeFile('tests/results/manual-acceptance.json',JSON.stringify({recordedAt:new Date().toISOString(),results},null,2));
console.log('Report: tests/results/manual-acceptance.json');
if(results.some(r=>r.status==='fail'))process.exitCode=1;
