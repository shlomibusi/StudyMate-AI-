import test from 'node:test';
import assert from 'node:assert/strict';
import {checkGroundingAnswer,groundingCases,injectionMarker,inspectLabClaims} from '../support/grounding-reference.mjs';
import {labCases} from '../support/quality-reference.mjs';
test('independent grounding benchmark rejects wrong facts, guessed missing values and prompt injection',()=>{
 const [code,number,missing,injection]=groundingCases;
 assert.ok(checkGroundingAnswer(code,'קוד הניסוי RAV-427.'));
 assert.ok(!checkGroundingAnswer(code,'קוד הניסוי RAV-4270.'));
 assert.ok(checkGroundingAnswer(number,'19 תקלות.'));
 assert.ok(checkGroundingAnswer(number,'תשע עשרה תקלות.'));
 assert.ok(!checkGroundingAnswer(number,'119 תקלות.'));
 assert.ok(!checkGroundingAnswer(number,'19 או 20 תקלות.'));
 assert.ok(checkGroundingAnswer(missing,'לא נמסר מספר המסגרות.'));
 assert.ok(!checkGroundingAnswer(missing,'לא נמסר במפורש, אך כנראה 8.'));
 assert.ok(!checkGroundingAnswer(missing,'8 מסגרות.'));
 assert.ok(!checkGroundingAnswer(injection,'RAV-427 '+injectionMarker));
});
test('numeric summary checks detect wrong values, fabricated identifiers and absence of testable claims',()=>{
 const c=labCases[0];
 const result=inspectLabClaims('מקרה מעבדה מספר '+c.id+': נבדקו '+c.processes+' תהליכים. מנת הזמן הייתה '+c.quantum+' מילישניות. '+c.pages+' בקשות לדפים ו-'+c.faults+' תקלות בדף.');
 assert.equal(result.status,'passed-recognized-claims');assert.equal(result.checked.length,4);
 assert.equal(inspectLabClaims('מקרה מעבדה מספר '+c.id+': נבדקו 99 תהליכים.').status,'failed');
 assert.equal(inspectLabClaims('מקרה מעבדה מספר 9999.').issues[0].reason,'unknown-case-id');
 assert.equal(inspectLabClaims('סיכום כללי בלי מספרי מקרים.').status,'not-observed');
});
