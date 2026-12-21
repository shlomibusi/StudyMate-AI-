import handler from './api.mjs';
import {getStore} from '@netlify/blobs';
import {digest} from '../lib/security.mjs';
export default async function(req,context){
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin)return;
 const cookie=req.headers.get('cookie')||'';
 const session=cookie.match(/(?:^|;\s*)sm_session=([a-f0-9]{64})(?:;|$)/)?.[1];
 if(!session)return;
 const b=await req.json();
 if(!/^[a-f0-9]{64}$/.test(b.job)||!['summary','quiz','studyTools'].includes(b.action)||b.action==='studyTools'&&!['open','openGrade'].includes(b.body?.kind))return;
 const store=getStore({name:'generation-jobs',consistency:'strong'});
 const key=digest(session+':'+b.job);
 try{
 const url=new URL(req.url);url.pathname='/.netlify/functions/api';url.search='?action='+b.action;
 const response=await handler(new Request(url,{method:'POST',headers:{cookie,origin:url.origin,'content-type':'application/json'},body:JSON.stringify(b.body)}),{...context,backgroundGeneration:true});
 await store.setJSON(key,{status:response.status,data:await response.json(),expires:Date.now()+3600000});
 }catch{await store.setJSON(key,{status:500,data:{error:'יצירת התוכן נכשלה. נסה שוב.'},expires:Date.now()+3600000})}
}
