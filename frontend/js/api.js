const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let docs=[],scores=[],quizzes=[],current=null;
async function api(action,body,id){const url='/.netlify/functions/api?action='+encodeURIComponent(action)+(id?'&id='+encodeURIComponent(id):'');const opts={credentials:'same-origin'};if(body!==undefined){opts.method='POST';opts.body=body instanceof FormData?body:JSON.stringify(body);if(!(body instanceof FormData))opts.headers={'Content-Type':'application/json'}}const r=await fetch(url,opts);let d;try{d=await r.json()}catch{throw Error('השרת אינו זמין כרגע')}if(!r.ok)throw Error(d.error||'שגיאת שרת');return d}
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.append(e);setTimeout(()=>e.remove(),4000)}
const run=fn=>async e=>{const btn=e?.currentTarget;const lock=btn instanceof HTMLButtonElement;if(lock&&btn.disabled)return;if(lock)btn.disabled=true;try{await fn(e)}catch(err){toast(err.message)}finally{if(lock)btn.disabled=false}};
