const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let docs=[],scores=[],quizzes=[],current=null;
async function api(action,body,id){if(body&&(['summary','quiz'].includes(action)||(action==='studyTools'&&['open','openGrade','chat'].includes(body.kind))))return aiBackground(action,body);const url='/.netlify/functions/api?action='+encodeURIComponent(action)+(id?'&id='+encodeURIComponent(id):'');const opts={credentials:'same-origin'};if(body!==undefined){opts.method='POST';opts.body=body instanceof FormData?body:JSON.stringify(body);if(!(body instanceof FormData))opts.headers={'Content-Type':'application/json'}}const r=await fetch(url,opts);let d;try{d=await r.json()}catch{throw Error('השרת אינו זמין כרגע')}if(!r.ok)throw Error(d.error||'שגיאת שרת');return d}
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.append(e);setTimeout(()=>e.remove(),4000)}
const run=fn=>async e=>{const btn=e?.currentTarget;const lock=btn instanceof HTMLButtonElement;if(lock&&btn.disabled)return;if(lock)btn.disabled=true;try{await fn(e)}catch(err){toast(err.message)}finally{if(lock)btn.disabled=false}};

async function aiBackground(action,body){
 const job=crypto.randomUUID();
 const notice=document.createElement('div');notice.className='toast';notice.setAttribute('role','status');notice.textContent='מעבד את חומר הלימוד... אנא המתן';document.body.append(notice);
 try{
 const r=await fetch('/.netlify/functions/ai-background?action='+encodeURIComponent(action)+'&job='+job,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!r.ok)throw Error('לא ניתן להתחיל את העיבוד');
 const start=Date.now();
 while(Date.now()-start<300000){
 await new Promise(resolve=>setTimeout(resolve,3000));
 const result=await api('aiJobStatus',undefined,job);
 if(result.done){if(!result.ok)throw Error(result.data.error||'יצירת התוכן נכשלה');return result.data}
 notice.textContent='מעבד את חומר הלימוד... '+Math.floor((Date.now()-start)/1000)+' שניות';
 }
 throw Error('זמן ההמתנה הסתיים. נסה שוב.');
 }finally{notice.remove()}
}
