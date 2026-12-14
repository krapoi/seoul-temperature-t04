import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {pathToFileURL} from 'node:url';
import {assets} from './build.mjs';
import {createHandler} from './server.mjs';

export async function localDb(path) {
  const sqlite = new DatabaseSync(path);
  sqlite.exec('PRAGMA busy_timeout=5000');
  sqlite.exec(await readFile('drizzle/0001.sql','utf8'));
  const statement = (sql,args) => ({sql,args,bind:(...values)=>statement(sql,values)});
  return {prepare:sql=>statement(sql,[]), close:()=>sqlite.close(),
    batch(commands) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const results = commands.map(({sql,args})=>({results:sqlite.prepare(sql).all(...args)}));
        sqlite.exec('COMMIT');
        return results;
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    }};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = await localDb(process.env.T04_DB || 'monitor.sqlite');
  const handler = createHandler(await assets());
  const port = Number(process.env.PORT || 8787);
  createServer(async (req,res) => {
    const response = await handler(new Request('http://'+req.headers.host+req.url,{
      method:req.method,headers:req.headers
    }),{DB:db});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(await response.text());
  }).listen(port,'0.0.0.0',()=>console.log('http://localhost:'+port));
}

