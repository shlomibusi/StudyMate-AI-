import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for(const file of ['index.html','app.js','study-tools.js']) await copyFile('frontend/'+file,'dist/'+file);
