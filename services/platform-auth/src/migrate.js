import { readFile, readdir } from 'node:fs/promises';
import { Pool } from 'pg';
if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL is required');
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.PGSSL==='disable'?false:{rejectUnauthorized:true}});
try{const dir=new URL('../migrations/',import.meta.url);for(const file of (await readdir(dir)).filter(x=>/^\d+_.*\.sql$/.test(x)).sort())await pool.query(await readFile(new URL(file,dir),'utf8'));console.log('platform-auth migrations applied');}finally{await pool.end();}
