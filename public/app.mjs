import {temperatureView,change,messages,runFixture,status} from './core.mjs';

const names = {
  'normal-d1-a':'첫날 조회 A', 'normal-d1-b':'첫날 조회 B', 'normal-d2':'다음 날 조회',
  timeout:'응답 지연', 'auth-401':'외부 원천 401', 'rate-429':'호출 제한', offline:'오프라인',
  'schema-break':'응답 형식 변경', 'recover-d2':'다음 날 복구'
};
const el = id => document.getElementById(id);
const format = value => value === null ? '원천 시각 없음' : new Intl.DateTimeFormat('sv-SE',{
  timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'medium'
}).format(new Date(value))+' KST';
const empty = () => ({daily:[],status:null});
let mode = 'live', live = empty(), demo = empty(), busy = false, notice = '', selected = 'normal-d1-a';

function append(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function button(parent, title, action, primary = false) {
  const node = append(parent,'button',title);
  node.disabled = busy;
  if (primary) node.className = 'primary';
  node.onclick = action;
}

function sourceLink(parent, row, synthetic) {
  if (synthetic) append(parent,'span',row.source_name);
  else append(parent,'a',row.source_name).href = row.source_url;
}

function render() {
  const synthetic = mode === 'demo';
  const state = synthetic ? demo : live;
  const reading = state.daily.at(-1);
  const error = state.status?.error_code;
  const stale = state.status?.freshness === 'stale';
  el('live').setAttribute('aria-pressed',String(!synthetic));
  el('demo').setAttribute('aria-pressed',String(synthetic));
  const controls = el('controls');
  controls.replaceChildren();
  if (synthetic) {
    const select = append(controls,'select','');
    select.setAttribute('aria-label','합성 fixture');
    for (const [id,label] of Object.entries(names)) append(select,'option',label).value = id;
    select.value = selected;
    select.onchange = () => { selected = select.value; };
    button(controls,'재생',()=>replay(selected),true);
    button(controls,'첫날 준비 (A → B)',()=>replay('normal-d1-a','normal-d1-b'));
    button(controls,'초기화',()=>{ demo = empty(); notice = ''; render(); });
    if (stale) button(controls,'다시 시도 (D2 복구)',()=>replay('recover-d2'),true);
    append(controls,'small','합성 시계 · 이 모드에서 재생한 데이터는 실제 기록에 반영되지 않습니다.');
  } else if (state.daily.length < 2 || stale) {
    button(controls,stale?'다시 시도':'실제 데이터 조회 및 저장',()=>readLive('POST'),true);
    append(controls,'small','서로 다른 KST 날짜 2건을 수집하면 일별 기록을 확정합니다.');
  } else append(controls,'small','실제 날짜의 일별 기록 2건이 확정되었습니다.');
  el('value').textContent = reading ? reading.normalized_value+' '+reading.unit : '—';
  el('status').classList.toggle('bad', Boolean(stale || notice));
  el('status').textContent = busy ? '처리 중' : notice || (stale
    ? (reading?'오래된 값 · stale':'조회 실패 · stale')+' · '+messages[error][0]+' · '+error
    : state.status ? '정상 · fresh / none' : '기록 대기');
  el('action').textContent = stale ? messages[error][1] +
    (/^\d+$/.test(state.status.retryAfter ?? '') ? ' 대기 '+state.status.retryAfter+'초.' : '') : '';
  const meta = el('metadata');
  meta.replaceChildren();
  for (const [label,value] of [['출처',null],['출처 시각',reading?format(reading.source_time):'—'],
    ['조회 시각',reading?format(reading.fetched_at):'—'],['기준 시간대','Asia/Seoul (KST)']]) {
    append(meta,'dt',label);
    const dd = append(meta,'dd',value ?? '—');
    if (label === '출처' && reading) { dd.replaceChildren(); sourceLink(dd,reading,synthetic); }
  }
  const comparison = change(state.daily);
  el('delta').textContent = comparison ? (comparison.signed>0?'+':'')+comparison.signed+' '+comparison.unit : '—';
  el('formula').textContent = comparison
    ? comparison.latest.record_date+' − '+comparison.prior.record_date+' · '+comparison.latest.normalized_value+' − ('+comparison.prior.normalized_value+')'
    : '서로 다른 날짜의 기록 2건이 필요합니다.';
  if (!synthetic) {
    const view = temperatureView(state.daily);
    el('delta').textContent = view.delta;
    el('formula').textContent = view.message;
  }
  el('count').textContent = state.daily.length+'건';
  el('rows').replaceChildren();
  if (!state.daily.length) append(append(el('rows'),'tr',''),'td','저장된 기록이 없습니다.').colSpan = 5;
  for (const row of [...state.daily].reverse()) {
    const tr = append(el('rows'),'tr','');
    append(tr,'td',row.record_date);
    append(tr,'td',row.normalized_value+' '+row.unit);
    sourceLink(append(tr,'td',''),row,synthetic);
    append(tr,'td',format(row.source_time));
    append(tr,'td',format(row.fetched_at));
  }
  el('proof').hidden = !reading;
  el('raw').textContent = JSON.stringify(state.daily.map((row,index)=>({
    record_id:row.signal_id+':'+row.record_date,
    ...(synthetic ? {} : {raw:state.raw[index],receipt_payload:{
      source_url:row.source_url,source_observed_at:row.source_time,normalized_value:row.normalized_value,unit:row.unit
    }}),stored:row
  })),null,2);
}

async function perform(task) {
  if (busy) return;
  busy = true;
  notice = '';
  render();
  try { await task(); }
  catch (error) { notice = error.message; }
  finally { busy = false; render(); }
}
function replay(...ids) {
  return perform(async()=>{
    let next = demo;
    for (const id of ids) {
      const response = await fetch('/fixtures/aleph-t04/fixtures/'+id+'.json');
      if (!response.ok) throw new Error('합성 데이터를 불러오지 못했습니다.');
      next = runFixture(next,await response.json());
    }
    selected = ids.at(-1);
    demo = next;
  });
}
function readLive(method) {
  return perform(async()=>{
    let response;
    try { response = await fetch('/api/live',{method,cache:'no-store'}); }
    catch { live = {...live,status:status('offline')}; return; }
    if (!response.ok) throw new Error('일별 저장소에 연결할 수 없습니다.');
    live = await response.json();
  });
}
for (const key of ['live','demo']) el(key).onclick = () => {
  if (busy) return;
  mode = key;
  notice = '';
  render();
  if (key === 'live') readLive('GET');
};
readLive('GET');

