export function validStudyLanguage(value){
 if(typeof value==='string'){
  for(const c of value)if(/\p{M}/u.test(c)&&/\p{Script_Extensions=Arabic}/u.test(c))return false;
  for(const c of value)if(/[\p{L}\p{M}]/u.test(c)&&!/[\p{Script=Hebrew}\p{Script=Latin}\p{Script=Greek}\p{Script=Common}\p{Script=Inherited}]/u.test(c))return false;
  if(/[\p{Script=Hebrew}][\p{Script=Latin}\p{Script=Greek}]|[\p{Script=Latin}\p{Script=Greek}][\p{Script=Hebrew}]/u.test(value))return false;
  return true;
 }
 if(Array.isArray(value))return value.every(validStudyLanguage);
 if(value&&typeof value==='object')return Object.values(value).every(validStudyLanguage);
 return true;
}
export function validHebrewOutput(value){
 if(!validStudyLanguage(value))return false;
 const strings=[];
 function collect(v){if(typeof v==='string')strings.push(v);else if(v&&typeof v==='object')Object.values(v).forEach(collect)}
 collect(value);
 return strings.some(v=>/\p{Script=Hebrew}/u.test(v));
}
