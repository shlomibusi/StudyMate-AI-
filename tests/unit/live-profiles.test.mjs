import test from 'node:test';
import assert from 'node:assert/strict';
import {liveBudget,matrixPlan} from '../support/live-profiles.mjs';
test('model matrix allows bounded serial evaluation, rejects duplicates and excessive planned requests',()=>{
 const a='gemini-test-flash-a',b='gemini-test-flash-b',c='gemini-test-flash-c';
 assert.deepEqual(matrixPlan([a,b,c].join(','),'short'),{models:[a,b,c],profile:'short',perModel:3,total:9});
 assert.equal(matrixPlan([a,b].join(','),'grading').total,12);
 for(const [models,profile] of [[a,'short'],[[a,a].join(','),'short'],[[a,b].join(','),'long'],[[a,b,c].join(','),'chat'],[[a,b].join(','),'failover']])
  assert.throws(()=>matrixPlan(models,profile));
 assert.equal(liveBudget('practice',5),9);
 assert.equal(liveBudget('practice',20),12);
});
