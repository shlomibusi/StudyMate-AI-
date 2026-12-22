// No calls to Gemini. Never marks a semantic review complete without item-by-item human evidence.
import {createInterface} from 'node:readline/promises';
import {stdin,stdout} from 'node:process';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,dirname,basename} from 'node:path';
import {reviewItems,reviewStatus} from '../support/quality-review.mjs';
if(!stdin.isTTY)throw Error('Run in an interactive terminal');
const path=process.argv[2];
if(!path)throw Error('Provide one generated live-gemini JSON report path');
const file=resolve(path),bytes=await readFile(file);
const evidence=JSON.parse(bytes.toString());
if(!evidence.models?.length||!evidence.providerRequests)throw Error('Select an actual model-run evidence report');
const items=reviewItems(evidence);
if(!items.length)throw Error('Report has no generated artifacts to review');
console.log('Original run:',evidence.status,'Models:',evidence.models.join(', '));
console.log('Reference source:\n'+(evidence.summary?.source||evidence.practice?.source||evidence.grading?.source||evidence.chat?.source||evidence.grounding?.source||evidence.recovery?.source||'OCR: tests/support/ocr-reference.mjs contains the original synthetic reference PNG.'));
const rl=createInterface({input:stdin,output:stdout}),results=[];
try{
 for(const item of items){
  console.log('\n'+item.id+'\n'+item.text+'\n'+item.criterion);
  let status;do{status=(await rl.question('Result [pass/fail/not-tested]: ')).trim().toLowerCase()}while(!['pass','fail','not-tested'].includes(status));
  let notes;do{notes=(await rl.question('Source evidence / defect (no private data): ')).trim()}while(status!=='not-tested'&&!notes);
  results.push({id:item.id,status,evidence:notes});
 }
}finally{rl.close()}
const status=reviewStatus(items.map(x=>x.id),results);
const output=resolve(dirname(file),'review-'+basename(file));
await writeFile(output,JSON.stringify({sourceReport:basename(file),sourceSHA256:createHash('sha256').update(bytes).digest('hex'),originalRunStatus:evidence.status,models:evidence.models,status,results},null,2));
console.log(status,output);
if(status!=='passed-manual-review'||evidence.status==='failed')process.exitCode=1;
