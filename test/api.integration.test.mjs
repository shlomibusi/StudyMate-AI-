import test,{before,after,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createHarness,expectJson,MATERIAL,PASSWORD,ORIGIN} from '../test-support/harness.mjs';
import {sampleFile} from '../test-support/fixtures.mjs';
let h;
before(async()=>{h=await createHarness()});
after(async()=>{await h?.close()});
afterEach(()=>{h.state.aiStatus=null;h.state.aiMalformed=false;h.state.blobFailure=false});
const get=(action,s,id)=>h.request(action,{cookie:s?.cookie,id});
const post=(action,s,body)=>h.request(action,{cookie:s?.cookie,body});
const j=(res,status=200)=>Promise.resolve(res).then(r=>expectJson(r,status));
const material=async()=>{const s=await h.login();return {s,id:await h.upload(s)}};
const runJob=async(action,s,body,status=200)=>{
 const id=await h.job(action,s,body);const result=await j(get('aiJobStatus',s,id));
 assert.equal(result.done,true);assert.equal(result.ok,status===200);
 return result.data;
};
test('database migrations: health checks real schema',async()=>{assert.deepEqual(await j(get('health')),{database:true,tables:8});const {rows}=await h.db.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public'");assert.equal(rows.length,11)});
test('unauthenticated list/upload/AI/delete are denied',async()=>{
 for(const action of ['list','document','download','examHistory','aiJobStatus'])await j(get(action,null,randomUUID()),401);
 for(const action of ['summary','quiz','studyTools','delete','clearHistory','submit'])await j(post(action,null,{id:randomUUID()}),401);
 await j(h.request('upload',{file:new File([MATERIAL],'a.txt')}),401);
});
test('login rejects malformed credentials and unverified identities',async()=>{
 await j(h.request('login',{body:{email:'bad',password:'short'}}),400);
 const email='unconfirmed@example.test';h.signup(email);
 assert.equal(h.providerLogin(email),null);
 await j(h.request('login',{body:{email,password:PASSWORD}}),401);
});
test('registration through identity, confirm, login, secure session, logout',async()=>{
 const email='register@example.test';h.signup(email);
 await j(h.request('register',{body:{email,password:PASSWORD}}),400);
 await j(h.request('identityConfirm',{body:{token:'bad'}}),400);
 await j(h.request('identityConfirm',{body:{token:'confirm-'+email}}));
 const profile=h.providerLogin(email);assert.ok(profile);
 const r=await h.request('login',{profile,body:{email,password:PASSWORD}});
 const {user}=await j(r);const flags=r.headers.get('set-cookie');
 assert.match(flags,/HttpOnly; Secure; SameSite=Strict/);assert.equal(user.email,email);
 const cookie=flags.split(';')[0];assert.equal((await j(h.request('me',{cookie}))).user.id,user.id);
 assert.equal((await h.db.query('SELECT count(*)::int AS n FROM sessions WHERE user_id=$1',[user.id])).rows[0].n,1);
 await j(h.request('logout',{cookie,body:{}}));assert.equal((await j(h.request('me',{cookie}))).user,null);
});
test('login denies identity mismatch and wrong password at identity provider',async()=>{
 const s=await h.login();assert.equal(h.providerLogin(s.user.email,'wrong'),null);
 await j(h.request('login',{profile:s.profile,body:{email:'other@example.test',password:PASSWORD}}),401);
});
test('returning login preserves user and invalidates old session',async()=>{
 const s=await h.login();const r=await h.request('login',{cookie:s.cookie,profile:s.profile,body:{email:s.user.email,password:PASSWORD}});
 assert.equal((await j(r)).user.id,s.user.id);assert.equal((await j(get('me',s))).user,null);
});
test('expired session loses access',async()=>{const s=await h.login();await h.db.query("UPDATE sessions SET expires_at=now()-interval '1 minute' WHERE user_id=$1",[s.user.id]);await j(get('list',s),401)});
test('password recovery and reset through mocked Identity service',async()=>{
 const s=await h.login();const email=s.user.email,newPassword='New-test-password-123';
 await j(h.request('identityRecover',{body:{email}}));assert.ok(h.recovery.has('recovery-'+email));
 await j(h.request('identityReset',{body:{token:'bad',password:newPassword}}),400);
 await j(h.request('identityReset',{body:{token:'recovery-'+email,password:'tiny'}}),400);
 await j(h.request('identityReset',{body:{token:'recovery-'+email,password:newPassword}}));
 assert.equal(h.providerLogin(email,PASSWORD),null);assert.ok(h.providerLogin(email,newPassword));
 await j(h.request('login',{profile:h.providerLogin(email,newPassword),body:{email,password:newPassword}}));
});
test('POST rejects cross-origin, unsupported content types and bad methods',async()=>{
 const url=new URL('/.netlify/functions/api?action=login',ORIGIN);
 await j(h.dispatch(new Request(url,{method:'POST',headers:{origin:'https://attacker.invalid','content-type':'application/json'},body:'{}'})),403);
 await j(h.dispatch(new Request(url,{method:'POST',headers:{origin:ORIGIN,'content-type':'text/plain'},body:'{}'})),415);
 await j(h.dispatch(new Request(url,{method:'PUT'})),405);
});
test('TXT upload persists exact text and original bytes; library and download',async()=>{
 const {s,id}=await material();const doc=await j(get('document',s,id));
 assert.equal(doc.text,MATERIAL.trim());assert.equal(doc.summary,null);assert.ok((await j(get('list',s))).docs.some(x=>x.id===id));
 const download=await get('download',s,id);assert.equal(download.status,200);assert.equal(await download.text(),MATERIAL);
 assert.match(download.headers.get('content-disposition'),/attachment/);
});
for(const ext of ['pdf','jpg','jpeg','png','webp'])test('upload valid '+ext.toUpperCase()+' fixture',async()=>{
 const s=await h.login(),file=sampleFile(ext),id=await h.upload(s,file);const doc=await j(get('document',s,id));assert.ok(doc.text.length>=100);
 const r=await get('download',s,id);assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),Buffer.from(await file.arrayBuffer()));
});
test('upload rejects invalid format, mismatching image signatures, short text, invalid UTF-8 and oversized files',async()=>{
 const s=await h.login();
 for(const [file,status] of [[new File(['text'],'a.exe'),415],[new File(['not png'],'fake.png'),415],[new File([await sampleFile('png').arrayBuffer()],'fake.webp'),415],[new File(['too short'],'small.txt'),422],[new File([Uint8Array.of(255,254,253)],'invalid.txt'),422],[new File([new Uint8Array(4000001)],'huge.txt'),400],[new File([],'empty.txt'),400]])await j(h.request('upload',{cookie:s.cookie,file}),status);
 assert.equal((await j(get('list',s))).docs.length,0);
});
test('storage failure does not create orphan database records',async()=>{
 const s=await h.login();h.state.blobFailure=true;await j(h.request('upload',{cookie:s.cookie,file:new File([MATERIAL],'a.txt')}),502);
 assert.equal((await j(get('list',s))).docs.length,0);
});
test('all 3 summary lengths through background worker, status polling and persisted versions',async()=>{
 const {s,id}=await material();const results=[];
 for(const length of ['short','medium','long']){const jobId=randomUUID();assert.deepEqual(await j(get('aiJobStatus',s,jobId)),{pending:true});await h.job('summary',s,{id,length},{id:jobId});const job=await j(get('aiJobStatus',s,jobId));assert.equal(job.ok,true,JSON.stringify(job));assert.match(job.data.summary,/סיכום לימודי/);results.push(length);}
 const doc=await j(get('document',s,id));assert.deepEqual(doc.versions.map(v=>v.variant).sort(),results.sort());
 assert.equal((await h.db.query('SELECT count(*)::int AS n FROM summary_versions WHERE document_id=$1',[id])).rows[0].n,3);
 await j(post('deleteSummary',s,{id,variant:'medium'}));assert.deepEqual((await j(get('document',s,id))).versions.map(v=>v.variant).sort(),['long','short']);
});
test('summary changes replace only the selected variant; invalid setting rejected',async()=>{
 const {s,id}=await material();await j(post('summary',s,{id,length:'short'}));await j(post('summary',s,{id,length:'short'}));await j(post('summary',s,{id,length:'wrong'}),400);
 assert.equal((await j(get('document',s,id))).versions.length,1);
});
test('Gemini quota error is presented and no summary is saved',async()=>{
 const {s,id}=await material();h.state.aiStatus=429;await j(post('summary',s,{id,length:'short'}),429);
 assert.equal((await j(get('document',s,id))).versions.length,0);
});
test('malformed AI response is rejected without saving',async()=>{
 const {s,id}=await material();h.state.aiMalformed=true;await j(post('quiz',s,{id,count:5,difficulty:'easy'}),502);
 assert.equal((await j(get('list',s))).quizzes.length,0);
});
for(const count of [5,10,20])for(const difficulty of ['easy','medium','hard'])test('multiple-choice '+count+' '+difficulty+' generated via background job',async()=>{
 const {s,id}=await material();const quiz=await runJob('quiz',s,{id,count,difficulty});
 assert.equal(quiz.questions.length,count);assert.equal(new Set(quiz.questions.map(x=>x.prompt)).size,count);
 for(const q of quiz.questions){assert.equal(q.options.length,4);assert.equal(Object.hasOwn(q,'correct'),false);assert.equal(Object.hasOwn(q,'explanation'),false);}
 assert.equal((await j(get('resume',s,quiz.id))).questions.length,count);
});
test('quiz submission grades on server, rejects incomplete and repeated submissions, persists history',async()=>{
 const {s,id}=await material();const quiz=await j(post('quiz',s,{id,count:5,difficulty:'medium'}));
 await j(post('submit',s,{id:quiz.id,answers:{[quiz.questions[0].id]:0}}),400);
 const answers=Object.fromEntries(quiz.questions.map((q,i)=>[q.id,i===0?1:0]));
 const grade=await j(post('submit',s,{id:quiz.id,answers,grade:100}));assert.equal(grade.grade,80);assert.equal(grade.feedback.length,5);
 await j(post('submit',s,{id:quiz.id,answers}),404);await j(get('resume',s,quiz.id),404);
 const history=await j(get('examHistory',s,quiz.id));assert.equal(history.grade,80);assert.equal(history.questions.length,5);
 assert.equal((await j(get('list',s))).scores[0].grade,80);
});
for(const count of [5,10,20])for(const difficulty of ['easy','medium','hard'])test('open questions '+count+' '+difficulty+' generated via background job',async()=>{
 const {s,id}=await material();const q=await runJob('studyTools',s,{id,kind:'open',difficulty,count});
 assert.equal(q.questions.length,count);assert.equal(new Set(q.questions).size,count);assert.equal(Object.hasOwn(q,'modelAnswers'),false);
});
test('open question grading, meaningless answers receive zero, repeated submits are idempotent',async()=>{
 const {s,id}=await material(),q=await runJob('studyTools',s,{kind:'open',id,count:10,difficulty:'hard'});
 await j(post('studyTools',s,{kind:'openGrade',id,item:q.id,answers:['short']}),400);
 const answers=Array(10).fill('תשובה נכונה ומפורטת');answers[0]='אאא';answers[1]='???';
 const grade=await runJob('studyTools',s,{kind:'openGrade',id,item:q.id,answers});
 assert.equal(grade.grade,80);assert.equal(grade.feedback[0].score,0);assert.equal(grade.feedback[1].score,0);
 const repeated=await j(post('studyTools',s,{kind:'openGrade',id,item:q.id,answers}));
 assert.equal(repeated.id,grade.id);assert.equal((await j(get('examHistory',s,grade.id))).grade,80);
 const scores=(await j(get('list',s))).scores;assert.equal(scores.length,1);assert.equal(scores[0].type,'open');
});
test('chat saves history and uses prior chat context; clear chat',async()=>{
 const {s,id}=await material();await runJob('studyTools',s,{kind:'chat',id,question:'מהו תהליך?'});
 await runJob('studyTools',s,{kind:'chat',id,question:'ומה ההבדל מתהליכון?'});
 assert.ok(h.calls.at(-1).input.history.length===1);
 const result=await j(post('studyTools',s,{kind:'chatList',id}));assert.equal(result.items.length,2);
 await j(post('studyTools',s,{kind:'chatClear',id}));assert.equal((await j(post('studyTools',s,{kind:'chatList',id}))).items.length,0);
});
test('user isolation across documents, AI, quizzes, history and job results',async()=>{
 const {s,id}=await material(),other=await h.login();const quiz=await j(post('quiz',s,{id,count:5}));const jobId=await h.job('summary',s,{id,length:'short'});
 for(const action of ['document','download'])await j(get(action,other,id),404);
 for(const action of ['summary','quiz','delete','deleteSummary'])await j(post(action,other,{id,variant:'short'}),404);
 await j(post('studyTools',other,{id,kind:'chat',question:'שאלה'}),404);
 await j(get('resume',other,quiz.id),404);await j(get('examHistory',other,quiz.id),404);
 assert.deepEqual(await j(get('aiJobStatus',other,jobId)),{pending:true});
 assert.equal((await j(get('list',other))).docs.length,0);assert.equal((await j(get('list',s))).docs.length,1);
});
test('clear history removes scores but preserves pending quizzes and source materials',async()=>{
 const {s,id}=await material();const closed=await j(post('quiz',s,{id,count:5}));await j(post('submit',s,{id:closed.id,answers:Object.fromEntries(closed.questions.map(q=>[q.id,0]))}));
 const pending=await j(post('quiz',s,{id,count:5}));const open=await j(post('studyTools',s,{kind:'open',id,count:5,difficulty:'easy'}));
 await j(post('studyTools',s,{kind:'openGrade',id,item:open.id,answers:Array(5).fill('תשובה נכונה ומפורטת')}));
 assert.equal((await j(get('list',s))).scores.length,2);await j(post('clearHistory',s,{}));
 const list=await j(get('list',s));assert.equal(list.scores.length,0);assert.equal(list.docs.length,1);assert.equal(list.quizzes[0].id,pending.id);
});
test('document delete removes original blob and cascades summary versions',async()=>{
 const {s,id}=await material();await j(post('summary',s,{id,length:'short'}));const key=s.user.id+'/'+id;
 assert.ok([...h.stores.values()].some(x=>x.has(key)));await j(post('delete',s,{id}));
 assert.ok(![...h.stores.values()].some(x=>x.has(key)));await j(get('document',s,id),404);
 assert.equal((await h.db.query('SELECT count(*)::int AS n FROM summary_versions WHERE document_id=$1',[id])).rows[0].n,0);
});
test('invalid quiz count/difficulty and invalid chat body do not invoke AI',async()=>{
 const {s,id}=await material();const before=h.calls.length;
 await j(post('quiz',s,{id,count:6,difficulty:'easy'}),400);await j(post('quiz',s,{id,count:5,difficulty:'unknown'}),400);
 await j(post('studyTools',s,{id,kind:'chat',question:''}),400);assert.equal(h.calls.length,before);
});
