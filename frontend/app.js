const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let docs=[],scores=[],quizzes=[],current=null;
async function api(action,body,id){const url='/.netlify/functions/api?action='+encodeURIComponent(action)+(id?'&id='+encodeURIComponent(id):'');const opts={credentials:'same-origin'};if(body!==undefined){opts.method='POST';opts.body=body instanceof FormData?body:JSON.stringify(body);if(!(body instanceof FormData))opts.headers={'Content-Type':'application/json'}}const r=await fetch(url,opts);let d;try{d=await r.json()}catch{throw Error('השרת אינו זמין כרגע')}if(!r.ok)throw Error(d.error||'שגיאת שרת');return d}
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.append(e);setTimeout(()=>e.remove(),4000)}
const run=fn=>async e=>{const btn=e?.currentTarget;const lock=btn instanceof HTMLButtonElement;if(lock&&btn.disabled)return;if(lock)btn.disabled=true;try{await fn(e)}catch(err){toast(err.message)}finally{if(lock)btn.disabled=false}};
const names={home:'דף הבית',upload:'העלאת חומר',library:'הסיכומים שלי',summary:'סיכום חומר',practice:'תרגולים',progressPage:'ההתקדמות שלי'};
$('#nav').innerHTML=Object.entries(names).map(([id,n])=>'<button class="nav" data-go="'+id+'">'+n+'</button>').join('');
const pageRoutes={home:'/home',upload:'/upload',library:'/library',summary:'/summary',practice:'/practice',progressPage:'/progress',studyTools:'/chat'};
function routePage(){const path=location.pathname.replace(/\/+$/,'')||'/';return Object.keys(pageRoutes).find(id=>pageRoutes[id]===path)||'home'}
function go(id,historyMode='push'){if(!Object.hasOwn(pageRoutes,id))return;const previous=document.querySelector('.page.active')?.id;if(id!=='summary')stopSpeech();document.querySelectorAll('.page').forEach(e=>e.classList.toggle('active',e.id===id));document.querySelectorAll('.nav,.mobile-tab[data-go]').forEach(e=>e.classList.toggle('active',e.dataset.go===id));$('#pageTitle').textContent=names[id]||'צ׳אט עם חומר הלימוד';document.title=(names[id]||'צ׳אט עם חומר הלימוד')+' | StudyMate AI';if(historyMode!=='none'&&location.pathname!==pageRoutes[id])history[historyMode==='replace'?'replaceState':'pushState']({},'',pageRoutes[id]);window.scrollTo(0,0);if(id==='studyTools'&&historyMode!=='push'&&typeof drawTools==='function'){mode='chat';drawTools().catch(e=>toast(e.message))}}
window.addEventListener('popstate',()=>{if(!$('#workspace').classList.contains('hidden'))go(routePage(),'none')});
const variantLabels={short:'קצר',medium:'בינוני',long:'ארוך',legacy:'אורך לא ידוע'};let activeSummaryVariant=null;
function render(){for(const [type,suffix] of [['multiple','Multiple'],['open','Open']]){const a=scores.filter(x=>x.type===type);$('#pCount'+suffix).textContent=a.length;$('#pAvg'+suffix).textContent=a.length?Math.round(a.reduce((n,x)=>n+Number(x.grade),0)/a.length):'—'}const avg=scores.length?Math.round(scores.reduce((a,b)=>a+Number(b.grade),0)/scores.length):'—';for(const id of ['statDocs'])$('#'+id).textContent=docs.length;for(const id of ['statQuizzes','pTests'])$('#'+id).textContent=scores.length;for(const id of ['statAvg','pAverage'])$('#'+id).textContent=avg;$('#pBest').textContent=scores.length?Math.max(...scores.map(s=>s.grade)):'—';const row=d=>'<div class="doc"><div class="docinfo">'+esc(d.name)+'</div><button class="link" data-open="'+esc(d.id)+'">פתיחה</button><button class="secondary" data-chat-doc="'+esc(d.id)+'">שאל שאלות על החומר</button><a class="link" href="/.netlify/functions/api?action=download&id='+encodeURIComponent(d.id)+'">הורדת מקור</a><button class="danger" data-delete="'+esc(d.id)+'">מחיקה</button></div>';$('#recentDocs').innerHTML=docs.slice(0,3).map(row).join('')||'אין מסמכים';const expanded=new Set([...$('#libraryList').querySelectorAll('details[open]')].map(e=>e.dataset.doc));$('#libraryList').innerHTML=docs.map(d=>'<article class="library-group">'+row(d)+((d.variants||[]).length?'<details class="library-fold" data-doc="'+esc(d.id)+'"'+(expanded.has(d.id)?' open':'')+'><summary>סיכומים שמורים ('+(d.variants||[]).length+')</summary><div class="library-versions">'+(d.variants||[]).map(v=>'<div class="doc summary-version"><div class="docinfo"><strong>'+esc(d.name)+' — סיכום '+esc(variantLabels[v])+'</strong></div><button class="secondary" data-open="'+esc(d.id)+'" data-variant="'+esc(v)+'">פתיחת סיכום</button><button class="secondary" data-summary-word="'+esc(d.id)+'" data-variant="'+esc(v)+'">Word</button><button class="secondary" data-summary-pdf="'+esc(d.id)+'" data-variant="'+esc(v)+'">PDF</button><button class="danger" data-delete-summary="'+esc(d.id)+'" data-variant="'+esc(v)+'">מחיקת סיכום</button></div>').join('')+'</div></details>':'<div class="library-no-summary">אין סיכומים שמורים</div>')+'</article>').join('')||'אין מסמכים';for(const id of ['summarySelect','quizSelect']){const e=$('#'+id),v=e.value;e.innerHTML=docs.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.name)+'</option>').join('');if(docs.some(d=>d.id===v))e.value=v}renderProgress();let p=$('#pending');if(!p){p=document.createElement('div');p.id='pending';$('#practice .card').append(p)}p.innerHTML=quizzes.map(q=>'<button class="secondary" data-resume="'+esc(q.id)+'">המשך מבחן: '+esc(q.title)+'</button>').join('')}
let materialPage=0,historyPage=0;
function renderProgress(){
 const valid=scores.filter(s=>s.grade!=null&&s.grade!==''&&Number.isFinite(Number(s.grade))&&Number(s.grade)>=0&&Number(s.grade)<=100);
 const mean=a=>a.length?Math.round(a.reduce((n,s)=>n+Number(s.grade),0)/a.length):null;
 const fmt=v=>v===null?'—':v+'%';
 const best=a=>a.length?Math.max(...a.map(s=>Number(s.grade))):'—';
 $('#pTests').textContent=valid.length;$('#pAverage').textContent=fmt(mean(valid));$('#pBest').textContent=best(valid);
 const types=[['multiple','Multiple','שאלות אמריקאיות','#6355df'],['open','Open','שאלות פתוחות','#1ca68b']];
 for(const [type,key] of types){const a=valid.filter(s=>s.type===type),v=mean(a);$('#pCount'+key).textContent=a.length;$('#pAvg'+key).textContent=fmt(v);$('#pRing'+key).style.setProperty('--v',(v??0)+'%')}
 const groups=new Map();for(const d of docs)groups.set(String(d.name),[]);for(const s of valid){const k=String(s.doc||'חומר לימודי');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(s)}
 const pager=(id,page,total,change)=>{const el=$('#'+id);el.innerHTML=total>1?'<div class="progress-pager"><button class="secondary" data-prev '+(page===0?'disabled':'')+'>הקודם</button><span>עמוד '+(page+1)+' מתוך '+total+'</span><button class="secondary" data-next '+(page+1>=total?'disabled':'')+'>הבא</button></div>':'';if(total>1){el.querySelector('[data-prev]').onclick=()=>change(page-1);el.querySelector('[data-next]').onclick=()=>change(page+1)}};
 const renderMaterials=()=>{const q=$('#progressSearch').value.trim().toLowerCase();const rows=[...groups].filter(([name])=>name.toLowerCase().includes(q));const total=Math.max(1,Math.ceil(rows.length/5));materialPage=Math.min(materialPage,total-1);
 $('#progressSubjects').innerHTML=rows.slice(materialPage*5,materialPage*5+5).map(([name,a])=>{const v=mean(a);const stats=[[a.length,'מבחנים'],[fmt(v),'ממוצע ציונים'],[best(a),'ציון גבוה ביותר']].map(([value,label])=>'<div><strong>'+value+'</strong><small>'+label+'</small></div>').join('');const lines=types.map(([type,key,label,color])=>{const m=mean(a.filter(s=>s.type===type));return '<div class="material-line"><span>'+label+'</span><strong style="color:'+color+'">'+fmt(m)+'</strong></div><div class="pbar"><div style="width:'+(m??0)+'%;background:'+color+'"></div></div>'}).join('');return '<details class="material-progress"><summary><span aria-hidden="true">📄</span><span class="material-name"><strong>'+esc(name)+'</strong><small>'+(a.length?a.length+' מבחנים שהושלמו':'טרם בוצעו מבחנים')+'</small></span><strong class="material-average">'+fmt(v)+'</strong></summary>'+(a.length?'<div class="material-stats">'+stats+'</div>'+lines:'<div class="pempty">עדיין אין ציונים עבור חומר זה</div>')+'</details>'}).join('')||'<div class="pempty">לא נמצאו חומרי לימוד</div>';
 const cards=[...$('#progressSubjects').querySelectorAll('details')];for(const card of cards)card.addEventListener('toggle',()=>{if(card.open)for(const other of cards)if(other!==card)other.open=false});
 pager('progressPager',materialPage,total,p=>{materialPage=p;renderMaterials()});};
 $('#progressSearch').oninput=()=>{materialPage=0;renderMaterials()};renderMaterials();
 const ordered=[...valid].sort((a,b)=>new Date(b.date)-new Date(a.date));
 const renderHistory=()=>{const total=Math.max(1,Math.ceil(ordered.length/5));historyPage=Math.min(historyPage,total-1);$('#history').innerHTML=ordered.length?'<div class="ptable"><table><thead><tr><th>חומר לימודי</th><th>סוג מבחן</th><th>ציון</th><th>תאריך</th><th>פעולה</th></tr></thead><tbody>'+ordered.slice(historyPage*5,historyPage*5+5).map(s=>'<tr><td>'+esc(s.doc)+'</td><td>'+(s.type==='open'?'שאלות פתוחות':'שאלות אמריקאיות')+'</td><td>'+Number(s.grade)+'%</td><td>'+esc(new Date(s.date).toLocaleDateString('he-IL'))+'</td><td><button class="link" data-exam="'+esc(s.id)+'">פתיחה</button></td></tr>').join('')+'</tbody></table></div>':'<div class="pempty">טרם בוצעו מבחנים</div>';pager('historyPager',historyPage,total,p=>{historyPage=p;renderHistory()});};renderHistory();
}
async function refresh(){({docs,scores,quizzes}=await api('list'));render()}
async function enter(user){$('#account').textContent=user.email;await refresh();$('#auth').classList.add('hidden');$('#workspace').classList.remove('hidden');go(routePage(),'replace')}
let authBusy=false;
function showAuth(register,message=''){
 $('#authForm').classList.toggle('hidden',register);
 $('#registerForm').classList.toggle('hidden',!register);
 $('#authTitle').textContent=register?'StudyMate AI – הרשמה':'StudyMate AI – התחברות';
 $('#password').value='';$('#registerPassword').value='';$('#confirmPassword').value='';
 $('#authStatus').textContent=message;
 (register?$('#registerEmail'):$('#email')).focus();
}
async function auth(action){
 if(authBusy)return;
 const registering=action==='register',email=(registering?$('#registerEmail'):$('#email')).value,password=(registering?$('#registerPassword'):$('#password')).value;
 if(registering&&password!==$('#confirmPassword').value){$('#authStatus').textContent='הסיסמאות אינן תואמות';return}
 authBusy=true;
 const button=registering?$('#registerSubmit'):$('#loginSubmit'),label=button.textContent;
 const controls=[...$('#auth').querySelectorAll('input,button')];
 controls.forEach(c=>c.disabled=true);button.textContent=registering?'מבצע הרשמה...':'מתחבר...';$('#authStatus').textContent='';
 try{
  const d=await api(action,{email,password});
  if(registering){$('#email').value=email;showAuth(false,'ההרשמה בוצעה בהצלחה! כעת ניתן להתחבר למערכת.')}
  else{$('#password').value='';await enter(d.user)}
 }catch(e){$('#authStatus').textContent=e.message}
 finally{authBusy=false;controls.forEach(c=>c.disabled=false);button.textContent=label}
}
$('#authForm').onsubmit=e=>{e.preventDefault();auth('login')};
$('#registerForm').onsubmit=e=>{e.preventDefault();auth('register')};
$('#register').onclick=()=>{if(!authBusy){$('#registerEmail').value=$('#email').value;showAuth(true)}};
$('#showLogin').onclick=()=>{if(!authBusy){$('#email').value=$('#registerEmail').value;showAuth(false)}};
$('#logout').onclick=run(async()=>{stopSpeech();await api('logout',{});location.reload()});
let uploading=false;async function upload(file){if(!file||uploading)return;if(file.size>4000000)throw Error('בחר קובץ עד 4MB');const image=/\.(jpe?g|png|webp)$/i.test(file.name),status=$('#pdfNotice');uploading=true;$('#file').disabled=true;status.classList.remove('hidden');status.textContent=image?'Gemini מנתח את התמונה ומחלץ את חומר הלימוד...':'הקובץ מועלה...';try{const f=new FormData();f.append('file',file);await api('upload',f);await refresh();go('library');toast(image?'התמונה וחומר הלימוד נשמרו':'הקובץ נשמר')}finally{uploading=false;$('#file').disabled=false;status.classList.add('hidden');status.textContent=''}}
$('#file').onchange=run(async e=>{try{await upload(e.target.files[0])}finally{e.target.value=''}});$('#drop').ondragover=e=>e.preventDefault();$('#drop').ondrop=run(e=>{e.preventDefault();return upload(e.dataTransfer.files[0])});$('#saveManual').onclick=run(()=>upload(new File([$('#manualText').value],($('#manualTitle').value||'סיכום')+'.txt',{type:'text/plain'})));$('#loadExample').onclick=()=>{$('#manualTitle').value='מערכות הפעלה';$('#manualText').value='מערכת הפעלה מנהלת את משאבי המחשב. תהליך הוא תוכנית בביצוע. תהליכון הוא יחידת ביצוע בתוך תהליך. זיכרון וירטואלי מאפשר הפרדה בין כתובות לוגיות לפיזיות.'};
function renderSummaryMarkup(out,text){
 const inline=(parent,value)=>{
  const pattern=/(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^\n$]+?\$|`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*)/g;
  let last=0;for(const m of value.matchAll(pattern)){parent.append(document.createTextNode(value.slice(last,m.index)));const v=m[0];if(v.startsWith('**')||v.startsWith('__')||v.startsWith('*')){parent.append(document.createTextNode(v.slice(v.startsWith('**')||v.startsWith('__')?2:1,v.startsWith('**')||v.startsWith('__')?-2:-1)))}else if(v.charCodeAt(0)===96){const n=document.createElement('code');n.textContent=v.slice(1,-1);parent.append(n)}else parent.append(document.createTextNode(v));last=m.index+v.length}parent.append(document.createTextNode(value.slice(last)));
 };
 out.replaceChildren();let list=null;let math=null;
 for(const line of String(text).split(/\r?\n/)){
  if(math){math.textContent+='\n'+line;if(line.includes(math.dataset.end))math=null;continue}
  const trimmed=line.trim();if(!trimmed){list=null;continue}
  if((trimmed.startsWith('$$')&&!trimmed.slice(2).includes('$$'))||(trimmed.startsWith('\\[')&&!trimmed.includes('\\]'))){math=document.createElement('div');math.dataset.end=trimmed.startsWith('$$')?'$$':'\\]';math.textContent=line;out.append(math);list=null;continue}
  const explicit=trimmed.match(/^(#{1,6})\s+(.+?)\s*#*$/);
  const plainTitle=/^(?:סיכום (?:המאמר|לימודי|החומר)|תקציר המאמר)\s*[:：]/u.test(trimmed);
  const plainSection=trimmed.length<=100&&/^(?:\d+[.)]\s*)?(?:מבוא|רקע|הקדמה|מטרות|מטרת|הגדרת|שיטת|שיטות|מתודולוגיה|ממצאים|תוצאות|דיון|מסקנות|סיכום|מגבלות|תרומת|נקודות|המלצות|דוגמאות|מושגים|השלכות|עיקרי)(?:\s|$|:)/u.test(trimmed)&&!/[.!?]$/.test(trimmed);
  const heading=explicit||(plainTitle?['','#',trimmed]:plainSection?['','##',trimmed]:null);
  const bullet=trimmed.match(/^([-+*]|\d+[.)])\s+(.+)$/);
  if(heading){list=null;const el=document.createElement('h'+Math.min(heading[1].length+1,6));inline(el,heading[2]);out.append(el)}
  else if(bullet){const tag=/^\d/.test(bullet[1])?'OL':'UL';if(!list||list.tagName!==tag){list=document.createElement(tag.toLowerCase());out.append(list)}const el=document.createElement('li');inline(el,bullet[2]);list.append(el)}
  else{list=null;const el=document.createElement('p');inline(el,trimmed);out.append(el)}
 }
}
const summaryStyle=document.createElement('style');
summaryStyle.textContent='#summaryOutput.summarytext{direction:rtl;text-align:right;white-space:normal;overflow-wrap:anywhere}#summaryOutput h2,#summaryOutput h3,#summaryOutput h4,#summaryOutput h5,#summaryOutput h6{font-weight:800!important;text-decoration:underline!important;text-underline-offset:5px;margin:1.3em 0 .6em;line-height:1.5}#summaryOutput h2{font-size:1.45em}#summaryOutput h3{font-size:1.22em}#summaryOutput p{margin:.65em 0;line-height:1.9}#summaryOutput strong{font-weight:800}#summaryOutput ul,#summaryOutput ol{padding-inline-start:1.6em;margin:.6em 0}#summaryOutput code{direction:ltr;unicode-bidi:isolate}';
document.head.append(summaryStyle);
function summary(text,readable=true){stopSpeech();speechText=readable?text:'';$('#speechControls').classList.toggle('hidden',!speechText.trim());$('#summaryExportControls').classList.toggle('hidden',!speechText.trim());$('#speechPlay').disabled=!speechText||!speechSupported;const out=$('#summaryOutput');out.className='summarytext';if(readable)renderSummaryMarkup(out,text);else out.textContent=text;out.scrollTop=0;out.tabIndex=0;out.setAttribute('aria-label','תוכן הסיכום')}
$('#generateSummary').onclick=run(async()=>{const id=$('#summarySelect').value;if(!id)return;summary('יוצר סיכום...',false);try{const length=$('#summaryLength').value;const result=await api('summary',{id,length});activeSummaryVariant=length;summary(result.summary);await refresh()}catch(e){summary(e.message,false)}});
function showQuiz(q){current=q;$('#quizArea').className='';$('#quizArea').innerHTML='<form id="quizForm">'+q.questions.map((x,i)=>'<div class="question"><h3>'+esc(x.prompt)+'</h3>'+x.options.map((o,j)=>'<label class="option"><input required type="radio" name="'+esc(x.id)+'" value="'+j+'">'+esc(o)+'</label>').join('')+'</div>').join('')+'<button class="primary">הגשה</button></form>';$('#quizForm').onsubmit=run(async e=>{e.preventDefault();const answers=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,Number(v)]));const r=await api('submit',{id:current.id,answers});$('#quizArea').innerHTML='<h2>ציון: '+esc(r.grade)+'</h2>'+r.feedback.map((f,i)=>{const x=q.questions.find(x=>x.id===f.id);return '<div class="question"><h3>'+(i+1)+'. '+esc(x.prompt)+'</h3><p class="feedback '+(f.correct===f.selected?'correct':'wrong')+'"><strong>התשובה שלך:</strong> '+esc(x.options[f.selected])+'</p><p class="feedback correct"><strong>התשובה הנכונה:</strong> '+esc(x.options[f.correct])+'</p><div class="feedback">'+esc(f.explanation)+'</div></div>'}).join('');current=null;await refresh()})}
$('#startQuiz').onclick=run(async()=>{const id=$('#quizSelect').value;if(id){$('#quizArea').textContent='יוצר מבחן...';try{showQuiz(await api('quiz',{id,difficulty:$('#quizDifficulty').value,count:Number($('#quizCount').value)}));await refresh()}catch(e){$('#quizArea').textContent=e.message}}});
$('#clearHistory').onclick=run(async()=>{if(confirm('למחוק את היסטוריית הציונים של המבחנים הפתוחים והאמריקאיים?')){await api('clearHistory',{});$('#examDetail')?.remove();await refresh()}});
document.addEventListener('click',run(async e=>{const g=e.target.closest('[data-go]'),o=e.target.closest('[data-open]'),d=e.target.closest('[data-delete]'),r=e.target.closest('[data-resume]');if(g)go(g.dataset.go);if(o){const doc=await api('document',undefined,o.dataset.open);go('summary');$('#summarySelect').value=doc.id;const v=o.dataset.variant?doc.versions.find(x=>x.variant===o.dataset.variant):doc.versions[0];activeSummaryVariant=v?.variant||null;if(v&&v.variant!=='legacy')$('#summaryLength').value=v.variant;summary(v?.body||doc.text,Boolean(v))}if(d&&confirm('למחוק מסמך?')){await api('delete',{id:d.dataset.delete});await refresh()}if(r){go('practice');showQuiz(await api('resume',undefined,r.dataset.resume))}}));
api('me').then(d=>d.user?enter(d.user):null).catch(e=>$('#authStatus').textContent=e.message);

const speechSupported='speechSynthesis' in window&&'SpeechSynthesisUtterance' in window;
let speechText='',speechChunks=[],speechIndex=0,speechOffset=0,speechVersion=0,speechActive=false,speechPaused=false,speechUtterance=null,speechTimer=null,speechRetries=0,speechLastProgress=0;
function clearSpeechTimer(){clearInterval(speechTimer);speechTimer=null}
function stopSpeech(message=''){
 speechVersion++;speechActive=false;speechPaused=false;speechUtterance=null;clearSpeechTimer();
 if(speechSupported)window.speechSynthesis.cancel();
 $('#speechPause').disabled=true;$('#speechPause').textContent='השהיה';$('#speechStop').disabled=true;
 $('#speechRate').disabled=false;$('#speechStatus').textContent=message;
}
function retrySpeech(version){
 if(version!==speechVersion||!speechActive||speechPaused)return;
 if(++speechRetries>3){stopSpeech('מנוע ההקראה אינו מגיב. נסה שוב.');return}
 const next=++speechVersion;clearSpeechTimer();speechUtterance=null;window.speechSynthesis.cancel();
 setTimeout(()=>speakNext(next),180);
}
// Speech-only pronunciation hints for unpointed technical Hebrew.
const speechPronunciation=Object.freeze({'פלט':'פֶּלֶט','קלט':'קֶלֶט','הפלט':'הַפֶּלֶט','הקלט':'הַקֶּלֶט','לפלט':'לְפֶלֶט','לקלט':'לְקֶלֶט','אלגוריתם':'אַלְגּוֹרִיתְם','וקטור':'וֶקְטוֹר','מטריצה':'מַטְרִיצָה','אנטרופיה':'אֶנְטְרוֹפְּיָה','טוקן':'טוֹקֶן'});
function normalizeSpeechPronunciation(text){
 return text.replace(/[\p{Script=Hebrew}\p{M}]+/gu,word=>Object.hasOwn(speechPronunciation,word)?speechPronunciation[word]:word);
}
function splitSpeech(text){
 const rendered=document.createElement('article');renderSummaryMarkup(rendered,text);
 const blocks=[...rendered.children].flatMap(el=>/^(UL|OL)$/.test(el.tagName)?[...el.children]:[el]);
 const sentences=value=>typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('he',{granularity:'sentence'}).segment(value)].map(x=>x.segment.trim()).filter(Boolean):(value.match(/[^.!?]+[.!?]*|[.!?]+/g)||[]).map(x=>x.trim()).filter(Boolean);
 return blocks.flatMap(el=>{
  const value=normalizeSpeechPronunciation(el.textContent.replace(/\s+/g,' ').trim());if(!value)return [];
  const heading=/^H[2-6]$/.test(el.tagName);
  const parts=heading?[value]:sentences(value);
  return parts.map((part,i)=>i===parts.length-1&&!/[.!?…]$/.test(part)?part+'.':part);
 });
}
function speakNext(version){
 if(version!==speechVersion||!speechActive||speechPaused)return;
 if(speechIndex>=speechChunks.length){stopSpeech('ההקראה הסתיימה');return}
 const synth=window.speechSynthesis,voices=synth.getVoices(),lang=/[\u0590-\u05ff]/.test(speechText)?'he':'en';
 const voice=voices.find(v=>v.localService&&v.lang.toLowerCase().startsWith(lang))||voices.find(v=>v.lang.toLowerCase().startsWith(lang));
 let queued=speechIndex;const live=()=>version===speechVersion&&speechActive;
 function enqueue(){
  if(!live()||queued>=speechChunks.length)return;
  const index=queued++,base=index===speechIndex?speechOffset:0,chunk=speechChunks[index].slice(base),u=new SpeechSynthesisUtterance(chunk);
  if(voice)u.voice=voice;u.lang=voice?.lang||(lang==='he'?'he-IL':'en-US');u.rate=Number($('#speechRate').value);
  u.onstart=()=>{if(!live())return;speechIndex=index;speechOffset=base;speechUtterance=u;speechLastProgress=Date.now();$('#speechStatus').textContent='מקריא חלק '+(index+1)+' מתוך '+speechChunks.length};
  u.onboundary=e=>{if(!live()||speechIndex!==index)return;speechLastProgress=Date.now();if(Number.isInteger(e.charIndex)&&e.charIndex>=0&&e.charIndex<chunk.length)speechOffset=Math.max(speechOffset,base+e.charIndex)};
  u.onend=()=>{if(!live())return;speechIndex=index+1;speechOffset=0;speechRetries=0;speechLastProgress=Date.now();if(speechIndex>=speechChunks.length){stopSpeech('ההקראה הסתיימה');return}enqueue()};
  u.onerror=e=>{if(!live())return;if(speechPaused){++speechVersion;clearSpeechTimer();speechUtterance=null;synth.cancel();return}if(['not-allowed','language-unavailable','voice-unavailable'].includes(e.error)){stopSpeech('לא ניתן להפעיל את הקול המתאים. בדוק את הגדרות הקול.');return}retrySpeech(version)};
  synth.speak(u);
 }
 speechLastProgress=Date.now();clearSpeechTimer();
 speechTimer=setInterval(()=>{if(!live()||speechPaused)return;const elapsed=Date.now()-speechLastProgress;if(!synth.speaking&&!synth.pending&&elapsed>2500)retrySpeech(version);},1000);
 synth.resume();enqueue();enqueue();enqueue();
}

$('#speechPlay').disabled=true;
$('#speechPlay').onclick=()=>{
 if(!speechSupported||!speechText.trim())return;
 stopSpeech();speechChunks=splitSpeech(speechText);
 if(!speechChunks.length)return;
 speechIndex=0;speechOffset=0;speechRetries=0;speechActive=true;$('#speechPause').disabled=false;$('#speechStop').disabled=false;
 speakNext(speechVersion);
};
$('#speechPause').onclick=()=>{
 if(!speechActive)return;
 speechPaused=!speechPaused;
 if(speechPaused)window.speechSynthesis.pause();else{speechLastProgress=Date.now();window.speechSynthesis.resume();if(!speechUtterance)speakNext(speechVersion)}
 $('#speechPause').textContent=speechPaused?'המשך':'השהיה';
 $('#speechStatus').textContent=speechPaused?'ההקראה מושהית':'ההקראה נמשכת';
};
$('#speechStop').onclick=()=>stopSpeech('ההקראה נעצרה');
$('#summarySelect').addEventListener('change',()=>{stopSpeech();activeSummaryVariant=null;speechText='';$('#speechControls').classList.add('hidden');$('#summaryExportControls').classList.add('hidden');$('#speechPlay').disabled=true});
window.addEventListener('pagehide',()=>stopSpeech());
if(!speechSupported)$('#speechStatus').textContent='הדפדפן אינו תומך בהקראה';
$('#speechRate').addEventListener('change',()=>{if(!speechActive)return;const next=++speechVersion;clearSpeechTimer();speechUtterance=null;window.speechSynthesis.cancel();speechRetries=0;if(!speechPaused)setTimeout(()=>speakNext(next),120)});

document.addEventListener('click',run(async e=>{const d=e.target.closest('[data-delete-summary]'),h=e.target.closest('[data-exam]');if(d&&confirm('למחוק רק את גרסת הסיכום הזאת?')){await api('deleteSummary',{id:d.dataset.deleteSummary,variant:d.dataset.variant});if($('#summarySelect').value===d.dataset.deleteSummary&&activeSummaryVariant===d.dataset.variant){activeSummaryVariant=null;summary('',false)}await refresh()}if(h){const x=await api('examHistory',undefined,h.dataset.exam);let detail=$('#examDetail');if(!detail){detail=document.createElement('div');detail.id='examDetail';$('#history').after(detail)}detail.innerHTML='<h2>ציון: '+esc(x.grade)+'%</h2>'+(x.type==='open'?x.feedback.map((f,i)=>'<div class="question"><h3>'+esc(x.questions[i]||('שאלה '+(i+1)))+'</h3><p>התשובה שלך: '+esc(x.answers[i])+'</p><p>תשובה לדוגמה: '+esc(f.modelAnswer)+'</p><p>ניקוד: '+esc(f.score)+'</p><p>'+esc(f.explanation)+'</p></div>'):x.questions.map(q=>'<div class="question"><h3>'+esc(q.prompt)+'</h3><p>התשובה שלך: '+esc(q.options[q.selected])+'</p><p>תשובה נכונה: '+esc(q.options[q.correct])+'</p><p>'+esc(q.explanation)+'</p></div>')).join('');detail.scrollIntoView({block:'start'})}}));
