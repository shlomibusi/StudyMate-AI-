import {neon} from '@neondatabase/serverless';
import {readFile} from 'node:fs/promises';
const sql=neon(process.env.DATABASE_URL);
const statements=(await readFile(new URL('../db/001.sql',import.meta.url),'utf8')).split(';').map(s=>s.trim()).filter(Boolean);
await sql.transaction(statements.map(s=>sql.query(s)));
console.log('Migration complete');
