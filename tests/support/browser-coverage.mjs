import {test as base,expect} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
export {expect};
export const test=base.extend({
 applicationCoverage:[async({page,browserName},use,testInfo)=>{
  const enabled=process.env.STUDYMATE_FRONTEND_COVERAGE==='1'&&browserName==='chromium';
  if(enabled)await page.coverage.startJSCoverage({resetOnNavigation:false});
  try{await use()}finally{
   if(enabled){
    const coverage=await page.coverage.stopJSCoverage();
    const local=coverage.flatMap(entry=>{
     let url;try{url=new URL(entry.url)}catch{return []}
     if(url.hostname!=='localhost'||!['/app.js','/study-tools.js','/js/math-rendering.js','/js/mobile-navigation.js','/js/speech-controls.js'].includes(url.pathname))return [];
     // V8 returns nested function/block ranges with execution counts. Only the
     // innermost covering range determines whether a character was executed.
     const ranges=entry.functions.flatMap(f=>f.ranges);
     const bounds=[...new Set(ranges.flatMap(r=>[r.startOffset,r.endOffset]))].sort((a,b)=>a-b);
     const used=[];
     for(let i=1;i<bounds.length;i++){
      const start=bounds[i-1],end=bounds[i];
      const inside=ranges.filter(r=>r.startOffset<=start&&r.endOffset>=end).sort((a,b)=>(a.endOffset-a.startOffset)-(b.endOffset-b.startOffset)||a.count-b.count);
      if(inside[0]?.count>0)used.push({start,end});
     }
     if(typeof entry.source!=='string')throw Error('Missing source for '+url.pathname);
     return [{path:url.pathname,text:entry.source,ranges:used}];
    });
    const path=testInfo.outputPath('frontend-v8-coverage.json');await mkdir(dirname(path),{recursive:true});await writeFile(path,JSON.stringify(local));
   }
  }
 },{auto:true}],
});
