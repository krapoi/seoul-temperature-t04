import {mkdir,readFile,writeFile,copyFile,cp} from 'node:fs/promises';
await mkdir('docs',{recursive:true});
for(const name of ['core.mjs','style.css']) await copyFile('public/'+name,'docs/'+name);
await cp('fixtures/aleph-t04/fixtures','docs/fixtures/aleph-t04/fixtures',{recursive:true});
const html=(await readFile('public/index.html','utf8')).replaceAll('="/','="./');
await writeFile('docs/index.html',html);
let js=(await readFile('public/app.mjs','utf8')).replace("fetch('/fixtures/","fetch('./fixtures/").replace("fetch('/api/live'","fetch('./live.json'").replace("stale?'다시 시도':'실제 데이터 조회 및 저장',()=>readLive('POST')","'저장 기록 새로고침',()=>readLive('GET')").replace('서로 다른 KST 날짜 2건을 수집하면 일별 기록을 확정합니다.','GitHub Actions가 다음 KST 날짜에 기온을 조회합니다.');
await writeFile('docs/app.mjs',js);
await writeFile('docs/.nojekyll','');
