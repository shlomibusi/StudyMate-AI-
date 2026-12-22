import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewItems,reviewStatus} from '../support/quality-review.mjs';
test('factual review requires every summary paragraph, quiz question and open answer to be reviewed',()=>{
 const evidence={summary:{output:'ראשון\n\nשני'},practice:{questions:[{prompt:'שאלה',options:['א','ב'],correct:0}],openQuestions:['פתוחה'],modelAnswers:['תשובה']}};
 const ids=reviewItems(evidence).map(x=>x.id);
 assert.deepEqual(ids,['summary-1','summary-2','summary-coverage','multiple-1','open-1']);
 const results=ids.map(id=>({id,status:'pass',evidence:'checked against synthetic source'}));
 assert.equal(reviewStatus(ids,results),'passed-manual-review');
 assert.equal(reviewStatus(ids,results.slice(1)),'not-complete');
 assert.equal(reviewStatus(ids,results.map((x,i)=>i?x:{...x,status:'not-tested'})),'not-complete');
 assert.equal(reviewStatus(ids,results.map((x,i)=>i?x:{...x,status:'fail'})),'failed');
 assert.equal(reviewStatus(ids,results.map((x,i)=>i?x:{...x,evidence:''})),'not-complete');
});
