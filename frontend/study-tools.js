names.studyTools='צ׳אט עם חומר הלימוד';
$('#nav').insertAdjacentHTML('beforeend','<button class="nav" data-go="studyTools">צ׳אט עם חומר הלימוד</button>');
const st=(kind,extra={})=>api('studyTools',{kind,id:activeDoc().value,...extra});
const activeDoc=()=>mode==='open'?$('#openDoc'):$('#stDoc');
let panel=$('#stPanel');
let mode='chat',openId=null;
function syncDocs(){const el=activeDoc(),v=el.value;el.innerHTML=docs.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.name)+'</option>').join('');if(docs.some(d=>d.id===v))el.value=v}
async function drawTools(){
 if(mode!=='open')syncDocs();openId=null;
 if(mode==='chat'){
 panel.innerHTML='<div class="chat-head"><div><h3>העוזר הלימודי שלי</h3><p class="muted">שאל שאלות על המסמך שנבחר. התשובות מבוססות על החומר ועשויות לכלול טעויות.</p></div><button class="secondary" id="stClearChat">ניקוי שיחה</button></div><div id="stHistory" class="chat-history" role="log" aria-live="polite"></div><div class="toolbar"><button class="secondary" data-suggest="הסבר את המושגים המרכזיים בחומר">מושגים מרכזיים</button><button class="secondary" data-suggest="תן לי דוגמה מתוך החומר">דוגמה</button><button class="secondary" data-suggest="מה חשוב לדעת למבחן לפי החומר?">הכנה למבחן</button></div><form id="stChatForm"><label for="stQuestion">השאלה שלך</label><textarea class="field" id="stQuestion" maxlength="2000" required placeholder="שאל אותי כל דבר על חומר הלימוד..."></textarea><button class="primary" id="stAsk">שליחה</button><span id="stChatStatus" role="status"></span></form>';
 const id=activeDoc().value,history=$('#stHistory'),form=$('#stChatForm'),input=$('#stQuestion'),button=$('#stAsk'),status=$('#stChatStatus');
 const active=()=>history.isConnected&&mode==='chat'&&id===activeDoc().value;
 const bubble=(role,value)=>{const el=document.createElement('div');el.className='chat-bubble '+role;const label=document.createElement('strong');label.textContent=role==='user'?'אתה':'StudyMate AI';const body=document.createElement('div');body.textContent=value;el.append(label,body);history.append(el);history.scrollTop=history.scrollHeight;return el};
 if(!id){history.textContent='יש להעלות חומר לימודי תחילה.';button.disabled=true;return}
 button.disabled=true;
 const h=await st('chatList',{id});if(!active())return;
 const items=h.items.filter(x=>x.document_id===id).reverse();
 if(!items.length)bubble('assistant','שלום! בחר שאלה או כתוב שאלה משלך על חומר הלימוד.');
 for(const x of items){bubble('user',x.payload.question);bubble('assistant',x.payload.answer)}
 button.disabled=false;
 form.onsubmit=async e=>{e.preventDefault();const question=input.value.trim();if(!question||button.disabled)return;button.disabled=true;input.disabled=true;status.textContent='Gemini מעיין בחומר...';const pending=bubble('user',question);try{const result=await st('chat',{id,question});if(active()){bubble('assistant',result.answer);input.value=''}}catch(err){if(active()){pending.remove();toast(err.message)}}finally{if(active()){button.disabled=false;input.disabled=false;status.textContent='';input.focus()}}};
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}};
 panel.querySelectorAll('[data-suggest]').forEach(el=>el.onclick=()=>{if(!button.disabled){input.value=el.dataset.suggest;input.focus()}});
 $('#stClearChat').onclick=run(async()=>{if(button.disabled)return;if(confirm('למחוק את היסטוריית השיחה עבור מסמך זה?')){button.disabled=true;try{await st('chatClear',{id});if(active())await drawTools()}finally{if(active())button.disabled=false}}});
 }else if(mode==='plan'){
 panel.innerHTML='<h3>תוכנית לימודים</h3><label>תאריך מבחן<input type="date" class="field" id="stDate"></label><label>דקות ביום<input type="number" class="field" id="stMinutes" min="15" max="240" value="60"></label><button class="primary" id="stPlan">יצירת תוכנית</button><div id="stPlans"></div>';
 $('#stPlan').onclick=run(async()=>{await st('plan',{date:$('#stDate').value,minutes:Number($('#stMinutes').value)});await drawTools()});
 const h=await st('planList');if(mode!=='plan')return;
 $('#stPlans').innerHTML=h.items.filter(x=>x.document_id===activeDoc().value).map(x=>'<div class="card"><h3>מבחן: '+esc(x.payload.date)+'</h3>'+x.payload.tasks.map((t,i)=>'<label class="option"><input type="checkbox" data-plan="'+esc(x.id)+'" data-index="'+i+'" '+(t.done?'checked':'')+'>יום '+(i+1)+': '+esc(t.text)+'</label>').join('')+'</div>').join('');
 }else if(mode==='courses'){
 const h=await st('courseList');if(mode!=='courses')return;
 panel.innerHTML='<h3>קורסים ותיקיות</h3><input class="field" id="stCourseName" maxlength="120" placeholder="שם קורס חדש"><button class="primary" id="stCreateCourse">יצירת קורס</button>'+docs.map(d=>'<div class="doc"><span class="docinfo">'+esc(d.name)+'</span><select class="field" style="max-width:200px" data-assign="'+esc(d.id)+'"><option value="">ללא קורס</option>'+h.courses.map(c=>'<option value="'+esc(c.id)+'" '+(h.assignments.find(a=>a.id===d.id)?.course_id===c.id?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></div>').join('')+'<h3>הקורסים שלי</h3>'+h.courses.map(c=>'<div class="feedback"><strong>'+esc(c.name)+'</strong> <button class="link" data-rename-course="'+esc(c.id)+'">עריכה</button> <button class="danger" data-delete-course="'+esc(c.id)+'">מחיקה</button><p>'+docs.filter(d=>h.assignments.find(a=>a.id===d.id)?.course_id===c.id).map(d=>esc(d.name)).join(' · ')+'</p></div>').join('');
 $('#stCreateCourse').onclick=run(async()=>{await st('courseCreate',{name:$('#stCourseName').value});await drawTools()});
 }else{
 panel.innerHTML='<div class="toolbar generation-toolbar"><label>חומר לימודי<select id="openDoc" class="field select"></select></label><label>רמת קושי <select id="stDifficulty" class="field"><option value="easy">קל</option><option value="medium">בינוני</option><option value="hard">קשה</option></select></label><label>מספר שאלות <select id="stCount" class="field"><option value="5">5 שאלות</option><option value="10" selected>10 שאלות</option><option value="20">20 שאלות</option></select></label><button class="primary" id="stOpen">יצירת מבחן</button></div><div id="stOpenArea" class="empty">בחר סיכום ולחץ על יצירת מבחן.</div>';syncDocs();
 $('#stOpen').onclick=run(async()=>{const id=activeDoc().value,q=await st('open',{count:Number($('#stCount').value),difficulty:$('#stDifficulty').value});openId=q.id;$('#stOpenArea').className='';$('#stOpenArea').innerHTML='<form id="stOpenForm">'+q.questions.map((x,i)=>'<div class="question"><h3>'+esc(x)+'</h3><textarea required maxlength="4000" class="field" style="min-height:100px" placeholder="כתוב את התשובה שלך כאן..." name="a'+i+'"></textarea></div>').join('')+'<button class="primary">הגשה</button></form>';$('#stOpenForm').onsubmit=run(async e=>{e.preventDefault();const form=e.target,btn=form.querySelector('button');if(btn.disabled)return;btn.disabled=true;try{const result=await st('openGrade',{id,item:q.id,answers:[...new FormData(form).values()]});$('#stOpenArea').innerHTML='<h2>ציון: '+result.grade+'</h2>'+result.feedback.map((x,i)=>'<div class="question"><h3>'+ (i+1)+'. '+esc(q.questions[i])+'</h3><p><strong>התשובה שלך:</strong> '+esc(result.answers[i])+'</p><div class="feedback correct"><strong>תשובה נכונה לדוגמה:</strong> '+esc(x.modelAnswer)+'</div><div class="feedback"><strong>ניקוד: '+x.score+'/100</strong><p>'+esc(x.explanation)+'</p></div></div>').join('');await refresh()}finally{btn.disabled=false}})});

 }
}
document.addEventListener('click',run(async e=>{const t=e.target.closest('[data-tool]');if(t){panel=$('#stPanel');mode=t.dataset.tool;await drawTools()}else if(e.target.closest('[data-go="studyTools"]')){panel=$('#stPanel');mode='chat';await drawTools()}}));
$('#stDoc').onchange=run(drawTools);
panel.addEventListener('change',run(async e=>{const t=e.target;if(t.dataset.plan){await st('planToggle',{item:t.dataset.plan,index:Number(t.dataset.index),done:t.checked})}if(t.dataset.assign){await st('courseAssign',{id:t.dataset.assign,course:t.value||null});await drawTools()}}));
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
