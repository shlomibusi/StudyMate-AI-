// These limits apply to generation calls, not to requests for the model catalogue.
export const MAX_GEMINI_ATTEMPTS=4;
export const MAX_GEMINI_JOB_CALLS=12;
export function retryDelay(attempt,retryAfter,now=Date.now(),random=Math.random()){
 const seconds=retryAfter!==null&&retryAfter!==undefined&&/^\d+(?:\.\d+)?$/.test(retryAfter)?Number(retryAfter)*1000:Date.parse(retryAfter||'')-now;
 // Never ignore a provider Retry-After by issuing a request sooner.
 const minimum=Math.max(1000*2**(attempt-1),Number.isFinite(seconds)?Math.max(0,seconds):0);
 return minimum+Math.floor(Math.max(0,Math.min(1,random))*750);
}
export function chooseModel(models,attempted,unavailable){
 // Try healthy alternatives first, preserve configured preference among equally healthy models.
 return models.filter(m=>!unavailable.has(m.name)).sort((a,b)=>
  (attempted.get(a.name)||0)-(attempted.get(b.name)||0))[0]||null;
}
