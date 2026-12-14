import {build} from 'esbuild';
import {mkdir,readFile,writeFile,cp} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
const read=p=>readFile('frontend/'+p,'utf8');
let html=await read('index.html');
for(const match of [...html.matchAll(/<!-- include:(pages\/[\w-]+\.html) -->/g)])html=html.replace(match[0],await read(match[1]));
await writeFile('dist/index.html',html);
await cp('frontend/css','dist/css',{recursive:true});
await cp('frontend/js','dist/js',{recursive:true});
const bundle=async (target,names)=>writeFile('dist/'+target,(await Promise.all(names.map(n=>read('js/'+n+'.js')))).join('\n'));
await bundle('app.js',["api","router","library","progress","auth","upload","summary","practice","events","speech"]);
await build({stdin:{contents:"export {signup,login,logout,handleAuthCallback,requestPasswordRecovery,updateUser} from '@netlify/identity'",resolveDir:process.cwd()},bundle:true,platform:'browser',format:'iife',globalName:'StudyIdentity',outfile:'dist/identity-sdk.js'});
await writeFile('dist/index.html',html.replace('<script src="/app.js" defer>','<script src="/identity-sdk.js" defer></script><script src="/app.js" defer>'));
await bundle('study-tools.js',['chat','summary-export']);

// Publish explicit SPA route rewrites alongside the built site.
await writeFile('dist/_redirects',['home','upload','library','summary','practice','progress','chat'].flatMap(route=>['/'+route+' /index.html 200','/'+route+'/ /index.html 200']).join('\n')+'\n');
