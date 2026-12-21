import test from 'node:test';
import assert from 'node:assert/strict';
import {hashPassword,verifyPassword,gradeQuestions,validQuiz,digest,token} from '../../backend/lib/security.mjs';
test('salted passwords',async()=>{const a=await hashPassword('test-password-123');assert.notEqual(a,await hashPassword('test-password-123'));assert.ok(await verifyPassword('test-password-123',a));assert.equal(await verifyPassword('wrong',a),false)});
test('server grading',()=>{assert.equal(gradeQuestions([{id:'a',correct:0},{id:'b',correct:2}],{a:0,b:1}),50)});
test('reject malformed model output',()=>{assert.equal(validQuiz([{correct:9}]),false);const q={question:'Q',options:['a','b','c','d'],correct:0,explanation:'E'};assert.ok(validQuiz([q,q]));assert.equal(validQuiz([q,{...q,correct:4}]),false)});
test('session tokens',()=>{assert.equal(token().length,64);assert.notEqual(token(),token());assert.equal(digest('x').length,64)});
