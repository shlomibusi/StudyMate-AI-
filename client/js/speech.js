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

