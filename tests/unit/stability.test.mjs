import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gradeQuestions,validQuiz,hashPassword,verifyPassword} from '../../server/lib/security.mjs';
const api=readFileSync(new URL('../../server/functions/api.mjs',import.meta.url),'utf8');
const app=readFileSync(new URL('../../client/js/progress.js',import.meta.url),'utf8');
test('grades use submitted answers',()=>assert.equal(gradeQuestions([{id:'a',correct:0},{id:'b',correct:1}],{a:0,b:2}),50));
test('invalid quiz rejected',()=>assert.equal(validQuiz([{question:'x',options:['a','a','b','c'],correct:0}]),false));
test('password verification',async()=>{const h=await hashPassword('test-password-123');assert.equal(await verifyPassword('test-password-123',h),true);assert.equal(await verifyPassword('wrong',h),false)});
test('progress and history wiring',()=>{assert.match(api,/UNION ALL SELECT i\.id/);assert.match(app,/data-exam=/);assert.match(api,/action==='examHistory'/)});
test('summary text and retry wiring',()=>{assert.match(api,/responseMimeType:action==='summary'\?'text\/plain'/);assert.match(api,/MAX_TOKENS/);assert.match(api,/action==='deleteSummary'/)});

