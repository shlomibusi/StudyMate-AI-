import {modelName} from './live-gemini-policy.mjs';
export const profileBudgets=Object.freeze({short:3,medium:6,long:12,practice:12,grading:6,chat:6,ocr:3,grounding:8,failover:4,outage:4});
export function liveBudget(profile,count=5){
 if(!Object.hasOwn(profileBudgets,profile))throw Error('Unknown live profile');
 if(![5,10,20].includes(count))throw Error('Invalid question count');
 return profile==='practice'&&count===5?9:profileBudgets[profile];
}
export function matrixPlan(list,profile,count=5){
 if(['failover','outage'].includes(profile))throw Error('Run two-model recovery profiles separately');
 const models=String(list??'').split(',').map(modelName);
 if(models.length<2||models.length>3||new Set(models).size!==models.length)throw Error('Select two or three distinct free-tier model IDs');
 const perModel=liveBudget(profile,count),total=perModel*models.length;
 if(total>12)throw Error('Matrix exceeds 12 generation calls; run one model at a time');
 return {models,profile,perModel,total};
}
