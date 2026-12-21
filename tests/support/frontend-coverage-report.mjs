import {spawnSync} from 'node:child_process';
import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const cli=createRequire(import.meta.url).resolve('@playwright/test/cli');
const workers=Number(process.env.STUDYMATE_COVERAGE_WORKERS||1);
if(!Number.isInteger(workers)||workers<1||workers>4)throw Error('Coverage workers must be 1–4');
const run=spawnSync(process.execPath,[cli,'test','--project=chromium',...(workers>1?['--fully-parallel','--workers='+workers]:[])],{stdio:'inherit',env:{...process.env,STUDYMATE_FRONTEND_COVERAGE:'1'}});
const root='tests/results/artifacts';
async function* entries(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())yield* entries(p);else if(e.name==='frontend-v8-coverage.json')yield p}}
const assets=new Map();
for await(const path of entries(root)){
 for(const e of JSON.parse(await readFile(path,'utf8'))){
  if(!assets.has(e.path))assets.set(e.path,{text:e.text,ranges:[]});
  const current=assets.get(e.path);if(current.text!==e.text)throw Error('Asset changed during coverage run: '+e.path);
  current.ranges.push(...e.ranges);
 }
}
const report=[];
for(const [path,{text,ranges}] of assets){
 const sorted=ranges.slice().sort((a,b)=>a.start-b.start);const merged=[];
 for(const r of sorted){const last=merged.at(-1);if(last&&r.start<=last.end)last.end=Math.max(last.end,r.end);else merged.push({...r})}
 const covered=merged.reduce((sum,r)=>sum+r.end-r.start,0);
 report.push({path,executedCharacters:covered,totalCharacters:text.length,percent:+(100*covered/text.length).toFixed(2)});
}
if(!report.length)throw Error('No frontend coverage was captured');
const total=report.reduce((a,r)=>a+r.totalCharacters,0),covered=report.reduce((a,r)=>a+r.executedCharacters,0);
const result={metric:'V8 executed JavaScript UTF-16 character ranges for visited application assets; not line, branch or whole-repository coverage',complete:run.status===0,assets:report,overallPercent:+(100*covered/total).toFixed(2)};
await mkdir('tests/results',{recursive:true});await writeFile('tests/results/frontend-coverage.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
// Regression floor, not a claim of complete coverage. Fail incomplete and below-floor runs.
const minimum=73;
if(result.overallPercent<minimum)console.error('Frontend coverage below '+minimum+'%: '+result.overallPercent+'%');
process.exitCode=run.status!==0?run.status??1:result.overallPercent<minimum?1:0;

