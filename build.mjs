import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export async function assets() {
  const base = 'fixtures/aleph-t04/fixtures/';
  const types = {html:'text/html',css:'text/css',mjs:'text/javascript',json:'application/json'};
  const paths = ['index.html','style.css','app.mjs','core.mjs',...(await readdir(base)).map(name=>base+name)];
  const result = {};
  for (const path of paths) {
    result['/'+path] = {body:await readFile(path.startsWith(base)?path:'public/'+path,'utf8'),
      type:types[path.split('.').at(-1)]+'; charset=utf-8'};
  }
  result['/'] = result['/index.html'];
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await mkdir('dist/server',{recursive:true});
  const core = (await readFile('public/core.mjs','utf8')).replaceAll('export ','');
  const worker = (await readFile('server.mjs','utf8')).replace(/^import .*\r?\n/,'');
  const head = spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).stdout?.trim();
  let sourceHandler = 'createHandler(files)';
  if (/^[a-f0-9]{40}$/.test(head ?? '')) {
    const zip = spawnSync('git',['archive','--format=zip','--prefix=t04-seoul-temperature/',head]);
    if (zip.status !== 0) throw new Error('Unable to archive source commit');
    sourceHandler = `((handle)=>(request,env)=>new URL(request.url).pathname==='/source/${head}.zip'
      ? new Response(Uint8Array.from(atob('${zip.stdout.toString('base64')}'), c=>c.charCodeAt(0)), {
          headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="t04-${head}.zip"'}
        })
      : handle(request,env))(createHandler(files))`;
  }
  await writeFile('dist/server/index.js', core+'\n'+worker+'\nconst files='+JSON.stringify(await assets())+
    ';\nexport default {fetch:'+sourceHandler+'};');
}
