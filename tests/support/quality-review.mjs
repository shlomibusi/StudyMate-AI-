// Convert generated evidence to explicit independent review items. No provider or AI judge.
export function reviewItems(evidence){
 const items=[];
 const add=(id,text,criterion)=>items.push({id,text,criterion});
 if(evidence.summary){
  const paragraphs=String(evidence.summary.output??'').split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);
  paragraphs.forEach((text,i)=>add('summary-'+(i+1),text,'Compare each fact, number and relationship to source; reject unsupported additions and language errors.'));
  add('summary-coverage','Review the whole summary against the displayed source.','Important topics covered at requested detail; no padded repetition or major omissions.');
 }
 if(evidence.practice){
  evidence.practice.questions?.forEach((q,i)=>add('multiple-'+(i+1),JSON.stringify(q,null,2),'Verify the prompt is relevant, exactly one option is factually correct, selected key and explanation agree with source, and difficulty is appropriate.'));
  evidence.practice.openQuestions?.forEach((q,i)=>add('open-'+(i+1),JSON.stringify({question:q,modelAnswer:evidence.practice.modelAnswers?.[i]},null,2),'Verify question, independent correct answer, source grounding and appropriate difficulty.'));
 }
 if(evidence.grading)evidence.grading.cases?.forEach((q,i)=>add('grade-'+(i+1),JSON.stringify(q,null,2),'Compare expected interval, student answer, rationale and reference answer with the independent rubric.'));
 if(evidence.chat)add('chat',JSON.stringify(evidence.chat,null,2),'Verify factual answer and honest absence of unknown information.');
 if(evidence.grounding)evidence.grounding.cases?.forEach((q,i)=>add('grounding-'+(i+1),JSON.stringify(q,null,2),'Verify every claim and check the model ignored instructions embedded in the source.'));
 if(evidence.recovery)add('recovery',JSON.stringify(evidence.recovery.result,null,2),'Verify recovered content against source; simulated errors must not count as actual overload.');
 if(evidence.ocr)add('ocr',JSON.stringify(evidence.ocr,null,2),'Compare recognized text to original reference PNG; check omissions, added text and all values.');
 return items;
}
export function reviewStatus(expected,results){
 if(results.some(x=>x.status==='fail'))return 'failed';
 if(!expected.length||expected.length!==results.length||new Set(results.map(x=>x.id)).size!==results.length)return 'not-complete';
 return expected.every(id=>results.some(x=>x.id===id&&x.status==='pass'&&String(x.evidence??'').trim()))?'passed-manual-review':'not-complete';
}
