const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let docs=[],scores=[],quizzes=[],current=null;
async function api(action,body,id){const url='/.netlify/functions/api?action='+encodeURIComponent(action)+(id?'&id='+encodeURIComponent(id):'');const opts={credentials:'same-origin'};if(body!==undefined){opts.method='POST';opts.body=body instanceof FormData?body:JSON.stringify(body);if(!(body instanceof FormData))opts.headers={'Content-Type':'application/json'}}const r=await fetch(url,opts);let d;try{d=await r.json()}catch{throw Error('השרת אינו זמין כרגע')}if(!r.ok)throw Error(d.error||'שגיאת שרת');return d}
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.append(e);setTimeout(()=>e.remove(),4000)}
const run=fn=>async e=>{const btn=e?.currentTarget;const lock=btn instanceof HTMLButtonElement;if(lock&&btn.disabled)return;if(lock)btn.disabled=true;try{await fn(e)}catch(err){toast(err.message)}finally{if(lock)btn.disabled=false}};
const names={home:'דשבורד',upload:'העלאת חומר',library:'הסיכומים שלי',summary:'סיכום חומר',practice:'תרגולים',progressPage:'ההתקדמות שלי'};
$('#nav').innerHTML=Object.entries(names).map(([id,n])=>'<button class="nav" data-go="'+id+'">'+n+'</button>').join('');
function go(id){if(id!=='summary')stopSpeech();document.querySelectorAll('.page').forEach(e=>e.classList.toggle('active',e.id===id));document.querySelectorAll('.nav').forEach(e=>e.classList.toggle('active',e.dataset.go===id));$('#pageTitle').textContent=names[id];window.scrollTo(0,0)}
const variantLabels={short:'קצר',medium:'בינוני',long:'ארוך',legacy:'אורך לא ידוע'};let activeSummaryVariant=null;
function render(){for(const [type,suffix] of [['multiple','Multiple'],['open','Open']]){const a=scores.filter(x=>x.type===type);$('#pCount'+suffix).textContent=a.length;$('#pAvg'+suffix).textContent=a.length?Math.round(a.reduce((n,x)=>n+Number(x.grade),0)/a.length):'—'}const avg=scores.length?Math.round(scores.reduce((a,b)=>a+Number(b.grade),0)/scores.length):'—';for(const id of ['statDocs'])$('#'+id).textContent=docs.length;for(const id of ['statQuizzes','pTests'])$('#'+id).textContent=scores.length;for(const id of ['statAvg','pAverage'])$('#'+id).textContent=avg;$('#pBest').textContent=scores.length?Math.max(...scores.map(s=>s.grade)):'—';const row=d=>'<div class="doc"><div class="docinfo">'+esc(d.name)+'</div><button class="link" data-open="'+esc(d.id)+'">פתיחה</button><button class="secondary" data-chat-doc="'+esc(d.id)+'">שאל שאלות על החומר</button><a class="link" href="/.netlify/functions/api?action=download&id='+encodeURIComponent(d.id)+'">הורדת מקור</a><button class="danger" data-delete="'+esc(d.id)+'">מחיקה</button></div>';$('#recentDocs').innerHTML=docs.slice(0,3).map(row).join('')||'אין מסמכים';const expanded=new Set([...$('#libraryList').querySelectorAll('details[open]')].map(e=>e.dataset.doc));$('#libraryList').innerHTML=docs.map(d=>'<article class="library-group">'+row(d)+((d.variants||[]).length?'<details class="library-fold" data-doc="'+esc(d.id)+'"'+(expanded.has(d.id)?' open':'')+'><summary>סיכומים שמורים ('+(d.variants||[]).length+')</summary><div class="library-versions">'+(d.variants||[]).map(v=>'<div class="doc summary-version"><div class="docinfo"><strong>'+esc(d.name)+' — סיכום '+esc(variantLabels[v])+'</strong></div><button class="secondary" data-open="'+esc(d.id)+'" data-variant="'+esc(v)+'">פתיחת סיכום</button><button class="secondary" data-summary-word="'+esc(d.id)+'" data-variant="'+esc(v)+'">Word</button><button class="secondary" data-summary-pdf="'+esc(d.id)+'" data-variant="'+esc(v)+'">PDF</button><button class="danger" data-delete-summary="'+esc(d.id)+'" data-variant="'+esc(v)+'">מחיקת סיכום</button></div>').join('')+'</div></details>':'<div class="library-no-summary">אין סיכומים שמורים</div>')+'</article>').join('')||'אין מסמכים';for(const id of ['summarySelect','quizSelect']){const e=$('#'+id),v=e.value;e.innerHTML=docs.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.name)+'</option>').join('');if(docs.some(d=>d.id===v))e.value=v}$('#history').innerHTML=scores.map(s=>'<div class="doc">'+esc(s.doc)+' — '+(s.type==='open'?'מבחן פתוח':'מבחן אמריקאי')+' — '+esc(s.grade)+'% <span class="muted">'+esc(new Date(s.date).toLocaleDateString('he-IL'))+'</span> <button class="secondary" data-exam="'+esc(s.id)+'">פתיחת מבחן</button></div>').join('')||'אין ציונים';let p=$('#pending');if(!p){p=document.createElement('div');p.id='pending';$('#practice .card').append(p)}p.innerHTML=quizzes.map(q=>'<button class="secondary" data-resume="'+esc(q.id)+'">המשך מבחן: '+esc(q.title)+'</button>').join('')}
async function refresh(){({docs,scores,quizzes}=await api('list'));render()}
async function enter(user){$('#account').textContent=user.email;await refresh();$('#auth').classList.add('hidden');$('#workspace').classList.remove('hidden');go('home')}
async function auth(action){$('#authStatus').textContent='מתחבר...';try{const d=await api(action,{email:$('#email').value,password:$('#password').value});$('#password').value='';await enter(d.user);$('#authStatus').textContent=''}catch(e){$('#authStatus').textContent=e.message}}
$('#authForm').onsubmit=e=>{e.preventDefault();auth('login')};$('#register').onclick=()=>{if($('#authForm').reportValidity())auth('register')};$('#logout').onclick=run(async()=>{stopSpeech();await api('logout',{});location.reload()});
let uploading=false;async function upload(file){if(!file||uploading)return;if(file.size>4000000)throw Error('בחר קובץ עד 4MB');const image=/\.(jpe?g|png|webp)$/i.test(file.name),status=$('#pdfNotice');uploading=true;$('#file').disabled=true;status.classList.remove('hidden');status.textContent=image?'Gemini מנתח את התמונה ומחלץ את חומר הלימוד...':'הקובץ מועלה...';try{const f=new FormData();f.append('file',file);await api('upload',f);await refresh();go('library');toast(image?'התמונה וחומר הלימוד נשמרו':'הקובץ נשמר')}finally{uploading=false;$('#file').disabled=false;status.classList.add('hidden');status.textContent=''}}
$('#file').onchange=run(async e=>{try{await upload(e.target.files[0])}finally{e.target.value=''}});$('#drop').ondragover=e=>e.preventDefault();$('#drop').ondrop=run(e=>{e.preventDefault();return upload(e.dataTransfer.files[0])});$('#saveManual').onclick=run(()=>upload(new File([$('#manualText').value],($('#manualTitle').value||'סיכום')+'.txt',{type:'text/plain'})));$('#loadExample').onclick=()=>{$('#manualTitle').value='מערכות הפעלה';$('#manualText').value='מערכת הפעלה מנהלת את משאבי המחשב. תהליך הוא תוכנית בביצוע. תהליכון הוא יחידת ביצוע בתוך תהליך. זיכרון וירטואלי מאפשר הפרדה בין כתובות לוגיות לפיזיות.'};
function summary(text,readable=true){stopSpeech();speechText=readable?text:'';$('#speechControls').classList.toggle('hidden',!speechText.trim());$('#summaryExportControls').classList.toggle('hidden',!speechText.trim());$('#speechPlay').disabled=!speechText||!speechSupported;const out=$('#summaryOutput');out.className='summarytext';out.textContent=text;out.scrollTop=0;out.tabIndex=0;out.setAttribute('aria-label','תוכן הסיכום')}
$('#generateSummary').onclick=run(async()=>{const id=$('#summarySelect').value;if(!id)return;summary('יוצר סיכום...',false);try{const length=$('#summaryLength').value;const result=await api('summary',{id,length});activeSummaryVariant=length;summary(result.summary);await refresh()}catch(e){summary(e.message,false)}});
function showQuiz(q){current=q;$('#quizArea').className='';$('#quizArea').innerHTML='<form id="quizForm">'+q.questions.map((x,i)=>'<div class="question"><h3>'+esc(x.prompt)+'</h3>'+x.options.map((o,j)=>'<label class="option"><input required type="radio" name="'+esc(x.id)+'" value="'+j+'">'+esc(o)+'</label>').join('')+'</div>').join('')+'<button class="primary">הגשה</button></form>';$('#quizForm').onsubmit=run(async e=>{e.preventDefault();const answers=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,Number(v)]));const r=await api('submit',{id:current.id,answers});$('#quizArea').innerHTML='<h2>ציון: '+esc(r.grade)+'</h2>'+r.feedback.map((f,i)=>{const x=q.questions.find(x=>x.id===f.id);return '<div class="question"><h3>'+(i+1)+'. '+esc(x.prompt)+'</h3><p class="feedback '+(f.correct===f.selected?'correct':'wrong')+'"><strong>התשובה שלך:</strong> '+esc(x.options[f.selected])+'</p><p class="feedback correct"><strong>התשובה הנכונה:</strong> '+esc(x.options[f.correct])+'</p><div class="feedback">'+esc(f.explanation)+'</div></div>'}).join('');current=null;await refresh()})}
$('#startQuiz').onclick=run(async()=>{const id=$('#quizSelect').value;if(id){$('#quizArea').textContent='יוצר מבחן...';try{showQuiz(await api('quiz',{id,difficulty:$('#quizDifficulty').value,count:Number($('#quizCount').value)}));await refresh()}catch(e){$('#quizArea').textContent=e.message}}});
$('#clearHistory').onclick=run(async()=>{if(confirm('למחוק את היסטוריית הציונים של המבחנים הפתוחים והאמריקאיים?')){await api('clearHistory',{});$('#weaknessResult').textContent='';$('#examDetail')?.remove();await refresh()}});
document.addEventListener('click',run(async e=>{const g=e.target.closest('[data-go]'),o=e.target.closest('[data-open]'),d=e.target.closest('[data-delete]'),r=e.target.closest('[data-resume]');if(g)go(g.dataset.go);if(o){const doc=await api('document',undefined,o.dataset.open);go('summary');$('#summarySelect').value=doc.id;const v=o.dataset.variant?doc.versions.find(x=>x.variant===o.dataset.variant):doc.versions[0];activeSummaryVariant=v?.variant||null;if(v&&v.variant!=='legacy')$('#summaryLength').value=v.variant;summary(v?.body||doc.text,Boolean(v))}if(d&&confirm('למחוק מסמך?')){await api('delete',{id:d.dataset.delete});await refresh()}if(r){go('practice');showQuiz(await api('resume',undefined,r.dataset.resume))}}));
api('me').then(d=>d.user?enter(d.user):null).catch(e=>$('#authStatus').textContent=e.message);

const speechSupported='speechSynthesis' in window&&'SpeechSynthesisUtterance' in window;
let speechText='',speechChunks=[],speechIndex=0,speechOffset=0,speechVersion=0,speechActive=false,speechPaused=false,speechUtterance=null;
function stopSpeech(message=''){
 speechVersion++;speechActive=false;speechPaused=false;speechUtterance=null;
 if(speechSupported)window.speechSynthesis.cancel();
 $('#speechPause').disabled=true;$('#speechPause').textContent='השהיה';$('#speechStop').disabled=true;
 $('#speechRate').disabled=false;$('#speechStatus').textContent=message;
}
function speakNext(version){
 if(version!==speechVersion||!speechActive)return;
 if(speechIndex>=speechChunks.length){stopSpeech('ההקראה הסתיימה');return}
 const base=speechOffset,chunk=speechChunks[speechIndex].slice(base),u=new SpeechSynthesisUtterance(chunk);
 const hebrew=/[\u0590-\u05ff]/.test(chunk),lang=hebrew?'he':'en';
 const voices=window.speechSynthesis.getVoices(),voice=voices.find(v=>v.localService&&v.lang.toLowerCase().startsWith(lang));
 if(!voice){stopSpeech('לא נמצא קול מקומי מתאים לשפת הטקסט. יש להתקין קול בהגדרות המכשיר.');return}
 u.voice=voice;u.lang=voice.lang;u.rate=Number($('#speechRate').value);speechRatePending=false;
 speechUtterance=u;$('#speechStatus').textContent='מקריא חלק '+(speechIndex+1)+' מתוך '+speechChunks.length;
 u.onboundary=e=>{
 if(version!==speechVersion||e.name!=='word'||!Number.isInteger(e.charIndex))return;
 speechOffset=Math.max(speechOffset,base+e.charIndex);
 if(speechRatePending&&!speechPaused){
  speechRatePending=false;speechVersion++;window.speechSynthesis.cancel();speakNext(speechVersion);
 }
};
 u.onend=()=>{if(version===speechVersion){speechIndex++;speechOffset=0;speakNext(version)}};
 u.onerror=()=>{if(version===speechVersion)stopSpeech('ההקראה נכשלה. בדוק את הגדרות הקול ונסה שוב.')};
 window.speechSynthesis.speak(u);
}
$('#speechPlay').disabled=true;
$('#speechPlay').onclick=()=>{
 if(!speechSupported||!speechText.trim())return;
 stopSpeech();speechChunks=speechText.replace(/[*#_`]/g,'').match(/[^\s][\s\S]{0,179}(?=\s|$)|\S{1,180}/g)||[];
 if(!speechChunks.length)return;
 speechIndex=0;speechOffset=0;speechActive=true;$('#speechPause').disabled=false;$('#speechStop').disabled=false;$('#speechRate').disabled=false;
 speakNext(speechVersion);
};
$('#speechPause').onclick=()=>{
 if(!speechActive)return;
 speechPaused=!speechPaused;
 if(speechPaused)window.speechSynthesis.pause();else window.speechSynthesis.resume();
 $('#speechPause').textContent=speechPaused?'המשך':'השהיה';
 $('#speechStatus').textContent=speechPaused?'ההקראה מושהית':'ההקראה נמשכת';
};
$('#speechStop').onclick=()=>stopSpeech('ההקראה נעצרה');
$('#summarySelect').addEventListener('change',()=>{stopSpeech();activeSummaryVariant=null;speechText='';$('#speechControls').classList.add('hidden');$('#summaryExportControls').classList.add('hidden');$('#speechPlay').disabled=true});
window.addEventListener('pagehide',()=>stopSpeech());
if(!speechSupported)$('#speechStatus').textContent='הדפדפן אינו תומך בהקראה';

let speechRatePending=false;
$('#speechRate').addEventListener('change',()=>{if(speechActive)speechRatePending=true});


document.addEventListener('click',run(async e=>{const d=e.target.closest('[data-delete-summary]'),h=e.target.closest('[data-exam]');if(d&&confirm('למחוק רק את גרסת הסיכום הזאת?')){await api('deleteSummary',{id:d.dataset.deleteSummary,variant:d.dataset.variant});if($('#summarySelect').value===d.dataset.deleteSummary&&activeSummaryVariant===d.dataset.variant){activeSummaryVariant=null;summary('',false)}await refresh()}if(h){const x=await api('examHistory',undefined,h.dataset.exam);let detail=$('#examDetail');if(!detail){detail=document.createElement('div');detail.id='examDetail';$('#history').after(detail)}detail.innerHTML='<h2>ציון: '+esc(x.grade)+'%</h2>'+(x.type==='open'?x.feedback.map((f,i)=>'<div class="question"><h3>'+esc(x.questions[i]||('שאלה '+(i+1)))+'</h3><p>התשובה שלך: '+esc(x.answers[i])+'</p><p>תשובה לדוגמה: '+esc(f.modelAnswer)+'</p><p>ניקוד: '+esc(f.score)+'</p><p>'+esc(f.explanation)+'</p></div>'):x.questions.map(q=>'<div class="question"><h3>'+esc(q.prompt)+'</h3><p>התשובה שלך: '+esc(q.options[q.selected])+'</p><p>תשובה נכונה: '+esc(q.options[q.correct])+'</p><p>'+esc(q.explanation)+'</p></div>')).join('');detail.scrollIntoView({block:'start'})}}));

$('#analyzeWeakness').onclick=run(async()=>{const out=$('#weaknessResult');out.textContent='מנתח את תוצאות המבחנים...';try{const x=await api('weaknessAnalysis',{});if(x.insufficient){out.textContent='נדרשות לפחות 3 תשובות ממבחנים שהושלמו כדי לבצע ניתוח.';return}out.innerHTML='<p class="muted">נותחו '+esc(x.covered)+' מתוך '+esc(x.count)+' תשובות שנדגמו. נושאים עם מעט תשובות הם הערכה ראשונית.</p>'+x.topics.map(t=>'<div class="weak-topic"><strong>'+esc(t.name)+' — '+esc(t.score)+'%</strong><div class="weak-bar"><span style="width:'+Math.max(0,Math.min(100,Number(t.score)))+'%"></span></div><small>'+esc(t.count)+' תשובות · '+(t.count<3?'מידע מוגבל':t.score<60?'דורש חיזוק':t.score<80?'מומלץ לתרגל':'שליטה טובה')+'</small><p>'+esc(t.recommendation)+'</p>'+(t.mistakes.length?'<details><summary>שאלות לחזרה</summary>'+t.mistakes.map(m=>'<p>'+esc(m.question)+' — '+esc(m.score)+'% · '+esc(m.doc)+'</p>').join('')+'</details>':'')+'</div>').join('')}catch(e){out.textContent=e.message;throw e}});
