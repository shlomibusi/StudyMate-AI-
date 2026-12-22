// Run the same acceptance profile sequentially against separately approved models.
// Never automatically runs in CI; max planned actual generation calls = 12 total.
import {spawnSync} from 'node:child_process';
import {matrixPlan} from '../support/live-profiles.mjs';
const env=process.env;
if(env.STUDYMATE_LIVE_CONFIRM!=='I_ACCEPT_LIVE_REQUESTS'||env.STUDYMATE_GEMINI_FREE_TIER!=='YES'||!env.STUDYMATE_LIVE_GEMINI_KEY)
 throw Error('Configure explicit consent, confirmed free tier and the private local test key first');
const plan=matrixPlan(env.STUDYMATE_LIVE_MODELS,env.STUDYMATE_LIVE_PROFILE,Number(env.STUDYMATE_LIVE_QUESTION_COUNT||5));
console.log('Selected matrix:',plan);
for(const model of plan.models){
 const result=spawnSync(process.execPath,['--experimental-test-module-mocks','--test','tests/live/gemini-reference.test.mjs'],{
  stdio:'inherit',env:{...env,STUDYMATE_LIVE_MODEL:model}
 });
 if(result.error||result.status!==0){console.error('Matrix stopped after failed model:',model);process.exitCode=1;break}
}
