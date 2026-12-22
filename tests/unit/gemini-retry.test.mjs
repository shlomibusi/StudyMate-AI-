import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_GEMINI_ATTEMPTS,MAX_GEMINI_JOB_CALLS,retryDelay,chooseModel} from '../../server/lib/gemini-retry.mjs';
test('retry delay grows, includes bounded jitter, honors numeric and HTTP-date Retry-After',()=>{
 const now=Date.UTC(2026,0,1);
 assert.equal(retryDelay(1,null,now,0),1000);
 assert.equal(retryDelay(2,undefined,now,1),2750);
 assert.equal(retryDelay(3,'invalid',now,0.5),4375);
 assert.equal(retryDelay(1,'7',now,0),7000);
 assert.equal(retryDelay(1,new Date(now+9000).toUTCString(),now,0),9000);
 assert.equal(retryDelay(2,new Date(now-1000).toUTCString(),now,-1),2000);
 assert.equal(retryDelay(1,'0',now,2),1750);
 assert.ok(MAX_GEMINI_ATTEMPTS===4&&MAX_GEMINI_JOB_CALLS===12);
});
test('choose different healthy model before retrying; skip permanently missing models',()=>{
 const a={name:'a'},b={name:'b'},models=[a,b];
 assert.equal(chooseModel(models,new Map(),new Set()),a);
 assert.equal(chooseModel(models,new Map([['a',1]]),new Set()),b);
 assert.equal(chooseModel(models,new Map([['a',1],['b',1]]),new Set()),a);
 assert.equal(chooseModel(models,new Map(),new Set(['a'])),b);
 assert.equal(chooseModel(models,new Map(),new Set(['a','b'])),null);
});
