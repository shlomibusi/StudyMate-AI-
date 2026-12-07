import test from 'node:test';
import assert from 'node:assert/strict';
import {validHebrewOutput} from '../backend/lib/language.mjs';
test('Hebrew with technical terms and formulas',()=>assert.equal(validHebrewOutput({summary:'המודל LLM מחשב α + 2'}),true));
test('reject mixed foreign scripts',()=>{for(const word of ['عربي','中文','русский','日本語','한글'])assert.equal(validHebrewOutput({feedback:[{explanation:'תשובה '+word}]}),false)});
test('reject English-only output',()=>assert.equal(validHebrewOutput('This is a summary'),false));
