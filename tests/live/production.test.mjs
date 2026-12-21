import test from 'node:test';
import assert from 'node:assert/strict';
import {consent,deployment} from './settings.mjs';
test('live Netlify read-only smoke: published UI, database schema, session and protected API',{skip:!consent&&'Requires STUDYMATE_LIVE_CONFIRM=I_ACCEPT_LIVE_REQUESTS'},async()=>{
 const base=deployment();
 const get=path=>fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(15000)});
 const home=await get('/');assert.equal(home.status,200);assert.match(await home.text(),/StudyMate/i);
 assert.equal(home.headers.get('x-content-type-options'),'nosniff');
 const health=await get('/.netlify/functions/api?action=health');assert.equal(health.status,200);assert.deepEqual(await health.json(),{database:true,tables:8});
 const me=await get('/.netlify/functions/api?action=me');assert.equal(me.status,200);assert.equal((await me.json()).user,null);
 const locked=await get('/.netlify/functions/api?action=list');assert.equal(locked.status,401);
});
