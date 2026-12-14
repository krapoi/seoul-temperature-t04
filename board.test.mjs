import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {change,day,runFixture} from './public/core.mjs';
import {localDb} from './local.mjs';
import {createHandler} from './server.mjs';

const root = 'fixtures/aleph-t04/';
const json = async path => JSON.parse(await readFile(root+path,'utf8'));
const fixture = id=>json('fixtures/'+id+'.json');

test('원본 매니페스트 해시 및 크기',async()=>{
  const manifest = await json('asset-manifest.json');
  assert.equal(manifest.files.length,17);
  for (const entry of manifest.files) {
    const bytes = await readFile(root+entry.path);
    assert.equal(bytes.length,entry.bytes,entry.path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,entry.path);
  }
});

test('합성 실패 5종 및 복구',async()=>{
  let base = {daily:[],status:null};
  for (const id of ['normal-d1-a','normal-d1-b','normal-d1-b']) {
    base = runFixture(base,await fixture(id));
    assert.equal(base.daily.length,1);
  }
  assert.equal(base.daily[0].normalized_value,105);
  for (const [id,code] of Object.entries({
    timeout:'timeout','auth-401':'auth','rate-429':'rate_limit',offline:'offline','schema-break':'schema_error'
  })) {
    const failed = runFixture(base,await fixture(id));
    assert.deepEqual(failed.daily,base.daily);
    assert.equal(failed.status.freshness,'stale');
    assert.equal(failed.status.error_code,code);
    const recovered = runFixture(failed,await fixture('recover-d2'));
    assert.equal(recovered.daily.length,2);
    assert.equal(recovered.status.freshness,'fresh');
    assert.equal(recovered.status.error_code,'none');
    assert.equal(change(recovered.daily).signed,15);
  }
  assert.equal(change(runFixture(base,await fixture('normal-d2')).daily).signed,15);
  assert.equal(day('2026-08-24T14:59:59Z'),'2026-08-24');
  assert.equal(day('2026-08-24T15:00:00Z'),'2026-08-25');
});

test('HTTP 저장 경로에서 동시 조회 중복 방지 및 실패 시 값 유지',async()=>{
  const DB = await localDb(':memory:');
  try {
    let payload = {current:{time:Math.floor(Date.now()/1000),temperature_2m:2.5},current_units:{temperature_2m:'°C'}};
    const handle = createHandler({},async()=>Response.json(payload));
    const request = method=>new Request('http://localhost/api/live',{method});
    const responses = await Promise.all([handle(request('POST'),{DB}),handle(request('POST'),{DB})]);
    for (const response of responses) assert.equal(response.status,200);
    const state = await (await handle(request('GET'),{DB})).json();
    assert.equal(state.daily.length,1);
    assert.equal(state.daily[0].normalized_value,state.raw[0].current.temperature_2m);
    payload = {};
    const failed = await (await handle(request('POST'),{DB})).json();
    assert.equal(failed.status.error_code,'schema_error');
    assert.deepEqual(failed.daily,state.daily);
  } finally { DB.close(); }
});
