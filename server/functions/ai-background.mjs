import handler,{localDocumentStore} from './api.mjs';
import {getConnectionString} from '@netlify/database';
import {getStore} from '@netlify/blobs';
export default async function(req,context){
 const url=new URL(req.url),job=url.searchParams.get('job'),action=url.searchParams.get('action');
 if(req.method!=='POST'||req.headers.get('origin')!==url.origin||!/^[a-f0-9-]{36}$/i.test(job||'')||!['summary','quiz','studyTools'].includes(action))return;
 const meUrl=new URL(url);meUrl.searchParams.set('action','me');
 const me=await handler(new Request(meUrl,{headers:req.headers}),context);
 const {user}=await me.json();if(!user)return;
 const connection=await getConnectionString();
 const local=['localhost','127.0.0.1','[::1]'].includes(new URL(connection).hostname);
 const jobs=local?localDocumentStore('studymate-local-ai-jobs'):getStore({name:'studymate-ai-jobs-'+(process.env.CONTEXT||'dev')+'-'+(process.env.REVIEW_ID||process.env.BRANCH||'default'),consistency:'strong'});
 const key=user.id+'/'+job;
 try{
 const response=await handler(req,context,true);
 const data=await response.json();
 const bytes=Buffer.from(JSON.stringify({done:true,ok:response.ok,data}));
 await jobs.set(key,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 }catch(e){
 const bytes=Buffer.from(JSON.stringify({done:true,ok:false,data:{error:'עיבוד התוכן נכשל. נסה שוב.'}}));
 await jobs.set(key,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 }
}
