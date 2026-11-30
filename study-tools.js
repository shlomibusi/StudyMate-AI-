names.studyTools='כלי לימוד AI';
$('#nav').insertAdjacentHTML('beforeend','<button class="nav" data-go="studyTools">כלי לימוד AI</button>');
const st=(kind,extra={})=>api('studyTools',{kind,id:$('#stDoc').value,...extra});
const panel=$('#stPanel');
let mode='chat',openId=null;
function syncDocs(){const el=$('#stDoc'),v=el.value;el.innerHTML=docs.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.name)+'</option>').join('');if(docs.some(d=>d.id===v))el.value=v}
async function drawTools(){
 syncDocs();openId=null;
 if(mode==='chat'){
 panel.innerHTML='<h3>צ׳אט עם החומר</h3><div id="stHistory"></div><textarea class="field" id="stQuestion" maxlength="2000" placeholder="מה תרצה לדעת?"></textarea><button class="primary" id="stAsk">שליחה</button>';
 const id=$('#stDoc').value;
 const h=await st('chatList');if(mode!=='chat'||id!==$('#stDoc').value)return;
 $('#stHistory').innerHTML=h.items.filter(x=>x.document_id===id).reverse().map(x=>'<div class="feedback"><strong>'+esc(x.payload.question)+'</strong><p>'+esc(x.payload.answer)+'</p></div>').join('');
 $('#stAsk').onclick=run(async()=>{await st('chat',{question:$('#stQuestion').value});await drawTools()});
 }else if(mode==='plan'){
 panel.innerHTML='<h3>תוכנית לימודים</h3><label>תאריך מבחן<input type="date" class="field" id="stDate"></label><label>דקות ביום<input type="number" class="field" id="stMinutes" min="15" max="240" value="60"></label><button class="primary" id="stPlan">יצירת תוכנית</button><div id="stPlans"></div>';
 $('#stPlan').onclick=run(async()=>{await st('plan',{date:$('#stDate').value,minutes:Number($('#stMinutes').value)});await drawTools()});
 const h=await st('planList');if(mode!=='plan')return;
 $('#stPlans').innerHTML=h.items.filter(x=>x.document_id===$('#stDoc').value).map(x=>'<div class="card"><h3>מבחן: '+esc(x.payload.date)+'</h3>'+x.payload.tasks.map((t,i)=>'<label class="option"><input type="checkbox" data-plan="'+esc(x.id)+'" data-index="'+i+'" '+(t.done?'checked':'')+'>יום '+(i+1)+': '+esc(t.text)+'</label>').join('')+'</div>').join('');
 }else if(mode==='courses'){
 const h=await st('courseList');if(mode!=='courses')return;
 panel.innerHTML='<h3>קורסים ותיקיות</h3><input class="field" id="stCourseName" maxlength="120" placeholder="שם קורס חדש"><button class="primary" id="stCreateCourse">יצירת קורס</button>'+docs.map(d=>'<div class="doc"><span class="docinfo">'+esc(d.name)+'</span><select class="field" style="max-width:200px" data-assign="'+esc(d.id)+'"><option value="">ללא קורס</option>'+h.courses.map(c=>'<option value="'+esc(c.id)+'" '+(h.assignments.find(a=>a.id===d.id)?.course_id===c.id?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></div>').join('')+'<h3>הקורסים שלי</h3>'+h.courses.map(c=>'<div class="feedback"><strong>'+esc(c.name)+'</strong> <button class="link" data-rename-course="'+esc(c.id)+'">עריכה</button> <button class="danger" data-delete-course="'+esc(c.id)+'">מחיקה</button><p>'+docs.filter(d=>h.assignments.find(a=>a.id===d.id)?.course_id===c.id).map(d=>esc(d.name)).join(' · ')+'</p></div>').join('');
 $('#stCreateCourse').onclick=run(async()=>{await st('courseCreate',{name:$('#stCourseName').value});await drawTools()});
 }else{
 panel.innerHTML='<h3>מבחן שאלות פתוחות</h3><p>שאלות עם משוב AI משוער.</p><label>מספר שאלות<select class="field" id="stCount"><option>5</option><option>10</option><option>20</option></select></label><label>רמת קושי<select class="field" id="stDifficulty"><option value="easy">קל</option><option value="hard">קשה</option></select></label><button class="primary" id="stOpen">יצירת מבחן</button><div id="stOpenArea"></div>';
 $('#stOpen').onclick=run(async()=>{const id=$('#stDoc').value,q=await st('open',{count:Number($('#stCount').value),difficulty:$('#stDifficulty').value});openId=q.id;$('#stOpenArea').innerHTML='<form id="stOpenForm">'+q.questions.map((x,i)=>'<label class="question" style="display:block">'+esc(x)+'<textarea required maxlength="4000" class="field" name="a'+i+'"></textarea></label>').join('')+'<button class="primary">הגשה</button></form>';$('#stOpenForm').onsubmit=run(async e=>{e.preventDefault();const form=e.target,btn=form.querySelector('button');if(btn.disabled)return;btn.disabled=true;try{const result=await st('openGrade',{id,item:q.id,answers:[...new FormData(form).values()]});$('#stOpenArea').innerHTML='<h2>ציון: '+result.grade+'</h2>'+result.feedback.map((x,i)=>'<div class="feedback">שאלה '+(i+1)+': '+x.score+'% — '+esc(x.explanation)+'</div>').join('')}finally{btn.disabled=false}})});
 const h=await st('openList');if(mode==='open')panel.insertAdjacentHTML('beforeend','<h3>מבחנים קודמים</h3>'+h.items.filter(x=>x.document_id===$('#stDoc').value).map(x=>'<div class="feedback">'+x.payload.questions.map(esc).join(' • ')+'</div>').join(''));
 }
}
document.addEventListener('click',run(async e=>{const t=e.target.closest('[data-tool]');if(t){mode=t.dataset.tool;await drawTools()}else if(e.target.closest('[data-go="studyTools"]'))await drawTools()}));
$('#stDoc').onchange=run(drawTools);
panel.addEventListener('change',run(async e=>{const t=e.target;if(t.dataset.plan){await st('planToggle',{item:t.dataset.plan,index:Number(t.dataset.index),done:t.checked})}if(t.dataset.assign){await st('courseAssign',{id:t.dataset.assign,course:t.value||null});await drawTools()}}));
async function savedSummary(){const id=$('#summarySelect').value;if(!id)throw Error('בחר מסמך');const d=await api('document',undefined,id);if(!d.summary)throw Error('יש ליצור סיכום תחילה');return d}
$('#exportWord').onclick=run(async()=>{const d=await savedSummary();const html='<!doctype html><html dir="rtl" lang="he"><meta charset="utf-8"><body style="font-family:Arial;direction:rtl"><h1>'+esc(d.name)+'</h1><div>'+esc(d.summary).replace(/\n/g,'<br>')+'</div></body></html>';const u=URL.createObjectURL(new Blob(['\ufeff',html],{type:'application/msword'}));const a=document.createElement('a');a.href=u;a.download=d.name+'.doc';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)});
$('#exportPdf').onclick=run(async()=>{const d=await savedSummary();summary(d.summary);window.print()});

panel.addEventListener('click',run(async e=>{
 const rename=e.target.closest('[data-rename-course]'),del=e.target.closest('[data-delete-course]');
 if(rename){const name=prompt('שם הקורס החדש');if(name?.trim()){await st('courseRename',{course:rename.dataset.renameCourse,name});await drawTools()}}
 if(del&&confirm('למחוק את הקורס? המסמכים יישארו בספרייה.')){await st('courseDelete',{course:del.dataset.deleteCourse});await drawTools()}
}));
