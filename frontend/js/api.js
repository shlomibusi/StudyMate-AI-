const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let docs=[],scores=[],quizzes=[],current=null;
async function api(action,body,id){const url='/.netlify/functions/api?action='+encodeURIComponent(action)+(id?'&id='+encodeURIComponent(id):'');const opts={credentials:'same-origin'};if(body!==undefined){opts.method='POST';opts.body=body instanceof FormData?body:JSON.stringify(body);if(!(body instanceof FormData))opts.headers={'Content-Type':'application/json'}}const r=await fetch(url,opts);let d;try{d=await r.json()}catch{throw Error('השרת אינו זמין כרגע')}if(!r.ok)throw Error(d.error||'שגיאת שרת');return d}
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.append(e);setTimeout(()=>e.remove(),4000)}
const run=fn=>async e=>{const btn=e?.currentTarget;const lock=btn instanceof HTMLButtonElement;if(lock&&btn.disabled)return;if(lock)btn.disabled=true;try{await fn(e)}catch(err){toast(err.message)}finally{if(lock)btn.disabled=false}};

async function stagedGeneration(kind,body,onProgress){
 let job,total=kind==='summary'?({short:1,medium:4,long:10}[body.length]):body.count/5;
 for(let i=0;i<total;i++){
  onProgress(i,total);
  const result=await api('generationStep',{...body,kind,job});
  job=result.job;
  if(result.completed!==i+1||result.total!==total)throw Error('התקדמות יצירה לא תקינה');
 }
 onProgress(total,total);
 return kind==='open'?api('studyTools',{...body,kind,job}):api(kind,{...body,job});
}
function generationProgress(el,done,total){
 el.replaceChildren();
 const label=document.createElement('div');label.textContent=done===total?'שומר את התוכן...':'מעבד חלק '+(done+1)+' מתוך '+total+' ('+Math.round(done/total*100)+'%)';
 const bar=document.createElement('progress');bar.max=total;bar.value=done;bar.style.width='100%';bar.setAttribute('aria-label','התקדמות יצירת תוכן');el.append(label,bar);
}
