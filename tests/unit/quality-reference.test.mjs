import test from 'node:test';
import assert from 'node:assert/strict';
import {wordCount,longMaterial,summaryTargets,labCases,gradingCases,checkGrade} from '../support/quality-reference.mjs';
test('rich synthetic source covers long-summary target and respects document character limit',()=>{
 assert.ok(wordCount(longMaterial)>summaryTargets.long[1]);
 assert.ok(longMaterial.length<120000);
 assert.equal(new Set(labCases.map(x=>x.id)).size,labCases.length);
 assert.ok(labCases.every(x=>x.faults<x.pages));
});
test('independent fixed-question marking key accepts appropriate scores and rejects semantic grading failures',()=>{
 const marks=values=>values.map(score=>({score}));
 assert.equal(gradingCases.length,7);
 assert.ok(checkGrade(marks([100,95,50,0,0,0,0])));
 assert.equal(checkGrade(marks([100,85,50,0,0,0,0])),false);
 assert.equal(checkGrade(marks([100,95,100,0,0,0,0])),false);
 assert.equal(checkGrade(marks([100,95,50,100,0,0,0])),false);
 assert.equal(checkGrade(marks([100,95,50,0,100,0,0])),false);
 assert.equal(checkGrade(marks([100,95,50,0,0,0,100])),false);
 assert.equal(checkGrade(marks([100])),false);
});
