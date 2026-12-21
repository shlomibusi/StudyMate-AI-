async function savedSummary(id=$('#summarySelect').value,variant=activeSummaryVariant){if(!id)throw Error('בחר מסמך');const d=await api('document',undefined,id);if(variant){d.summary=d.versions.find(v=>v.variant===variant)?.body;d.name+=' - '+(variantLabels[variant]||variant)}if(!d.summary)throw Error('יש ליצור סיכום תחילה בעמוד סיכום החומר');return d}
function summaryHtml(d,word=false){
 const article=document.createElement('article');renderSummaryMarkup(article,d.summary);
 if(typeof window.renderMathInElement==='function')window.renderMathInElement(article,{delimiters:[{left:'$$',right:'$$',display:true},{left:'\\[',right:'\\]',display:true},{left:'\\(',right:'\\)',display:false},{left:'$',right:'$',display:false}],throwOnError:false,trust:false,output:word?'mathml':'htmlAndMathml',strict:'ignore'});
 for(const el of article.querySelectorAll('h2,h3,h4,h5,h6')){el.style.fontWeight='bold';el.style.textDecoration='underline';el.style.pageBreakAfter='avoid'}
 for(const el of article.querySelectorAll('p,li')){el.style.fontWeight='normal';el.style.direction='rtl';el.style.textAlign='right'}
 return '<!doctype html><html dir="rtl" lang="he"><head><meta charset="utf-8"><title>'+esc(d.name)+' - סיכום</title>'+(!word?'<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/katex.min.css">':'')+'<style>@page{size:A4;margin:20mm}body{font-family:Arial,sans-serif;direction:rtl;text-align:right;color:#17233a;font-size:12pt;line-height:1.9}h2,h3,h4,h5,h6{font-weight:bold;text-decoration:underline;margin:1.3em 0 .6em;line-height:1.5;break-after:avoid;page-break-after:avoid}h2{font-size:1.45em}h3{font-size:1.22em}p{margin:.65em 0;orphans:2;widows:2}ul,ol{padding-inline-start:1.6em;margin:.6em 0}article{overflow-wrap:anywhere}math,.katex,.katex-display,code{direction:ltr;unicode-bidi:isolate}.katex-display{break-inside:avoid;max-width:100%}</style></head><body><article dir="rtl">'+article.innerHTML+'</article></body></html>'
}
async function exportSummaryWord(id,variant){const d=await savedSummary(id,variant);const u=URL.createObjectURL(new Blob(['\ufeff',summaryHtml(d,true)],{type:'application/msword'}));const a=document.createElement('a');a.href=u;a.download=d.name+'-summary.doc';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
async function exportSummaryPdf(id,variant){const d=await savedSummary(id,variant);const frame=document.createElement('iframe');frame.style.cssText='position:fixed;width:1px;height:1px;opacity:0;pointer-events:none';frame.onload=async()=>{await frame.contentDocument.fonts?.ready;frame.contentWindow.focus();frame.contentWindow.print()};frame.srcdoc=summaryHtml(d);document.body.append(frame);setTimeout(()=>frame.remove(),300000)}
$('#exportWord').onclick=run(()=>exportSummaryWord());
$('#exportPdf').onclick=run(()=>exportSummaryPdf());
document.addEventListener('click',run(async e=>{const w=e.target.closest('[data-summary-word]'),p=e.target.closest('[data-summary-pdf]');if(w)await exportSummaryWord(w.dataset.summaryWord,w.dataset.variant);if(p)await exportSummaryPdf(p.dataset.summaryPdf,p.dataset.variant)}));

panel.addEventListener('click',run(async e=>{
 const rename=e.target.closest('[data-rename-course]'),del=e.target.closest('[data-delete-course]');
 if(rename){const name=prompt('שם הקורס החדש');if(name?.trim()){await st('courseRename',{course:rename.dataset.renameCourse,name});await drawTools()}}
 if(del&&confirm('למחוק את הקורס? המסמכים יישארו בספרייה.')){await st('courseDelete',{course:del.dataset.deleteCourse});await drawTools()}
}));

document.addEventListener('click',run(async e=>{
 const t=e.target.closest('[data-chat-doc]');
 if(!t)return;
 panel=$('#stPanel');mode='chat';go('studyTools');syncDocs();activeDoc().value=t.dataset.chatDoc;await drawTools();
}));

function practiceType(open){
 $('#chooseClosed').setAttribute('aria-pressed',String(!open));$('#chooseOpen').setAttribute('aria-pressed',String(open));
 $('#openPractice').classList.toggle('hidden',!open);
 $('#practice .card > .generation-toolbar').classList.toggle('hidden',open);
 $('#quizArea').classList.toggle('hidden',open);
 $('#pending')?.classList.toggle('hidden',open);
}
$('#chooseOpen').onclick=run(async()=>{practiceType(true);mode='open';panel=$('#openPanel');await drawTools()});
$('#chooseClosed').onclick=()=>practiceType(false);

document.addEventListener('click',e=>{if(e.target.closest('[data-resume]'))practiceType(false)});

