import {getStore} from '@netlify/blobs';
import {digest} from '../lib/security.mjs';
export default async function(req){
 const session=(req.headers.get('cookie')||'').match(/(?:^|;\s*)sm_session=([a-f0-9]{64})(?:;|$)/)?.[1];
 const job=new URL(req.url).searchParams.get('job')||'';
 const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
 if(req.method!=='GET'||!session||!/^[a-f0-9]{64}$/.test(job))return json({error:'בקשה לא תקינה'},400);
 const store=getStore({name:'generation-jobs',consistency:'strong'});
 const key=digest(session+':'+job);
 const result=await store.get(key,{type:'json'});
 if(!result)return json({pending:true});
 if(result.expires<Date.now()){await store.delete(key);return json({error:'תוקף הבקשה פג'},410)}
 return json(result);
}
