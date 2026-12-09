import {randomBytes,scrypt as rawScrypt,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(rawScrypt);
export const digest=s=>createHash('sha256').update(s).digest('hex');
export const token=()=>randomBytes(32).toString('hex');
export async function hashPassword(p){const salt=randomBytes(16).toString('hex');return salt+':'+(await scrypt(p,salt,64)).toString('hex')}
export async function verifyPassword(p,h){const [salt,key]=h.split(':');const a=await scrypt(p,salt,64);const b=Buffer.from(key,'hex');return a.length===b.length&&timingSafeEqual(a,b)}
export function gradeQuestions(qs,answers){return Math.round(100*qs.filter(q=>answers[q.id]===q.correct).length/qs.length)}
export function validQuestion(q){return q&&typeof q.question==='string'&&q.question.length>0&&q.question.length<=1000&&Array.isArray(q.options)&&q.options.length===4&&q.options.every(o=>typeof o==='string'&&o.length>0&&o.length<=500)&&new Set(q.options).size===4&&Number.isInteger(q.correct)&&q.correct>=0&&q.correct<4&&typeof q.explanation==='string'&&q.explanation.length<=2000}
export function validQuiz(qs){return Array.isArray(qs)&&qs.length>=2&&qs.length<=20&&qs.every(validQuestion)}
