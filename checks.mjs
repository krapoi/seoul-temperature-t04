import { temperatureView } from './public/core.mjs';

const row = (value, date='2026-08-25', unit='°C') => ({
  normalized_value:value, record_date:date, unit, record_timezone:'Asia/Seoul'
});
const pair = (a,b) => [row(a,'2026-08-24'), row(b)];
const cases = [
  ['T05-01', pair(10,13), '+3°C', '상승 · 정상 범위'],
  ['T05-02', pair(15,12), '-3°C', '하락 · 정상 범위'],
  ['T05-03', pair(10,10), '0°C', '변화 없음 · 정상 범위'],
  ['T05-04', pair(10,15), '+5°C', '상승 · 급격한 기온 변화 경고'],
  ['T05-05', pair(10,5), '-5°C', '하락 · 급격한 기온 변화 경고'],
  ['T05-06', pair(-3,1.9), '+4.9°C', '상승 · 정상 범위'],
  ['T05-07', [row(10)], '—', '비교할 데이터 부족'],
  ['T05-08', pair(10,null), '—', '잘못된 기온 데이터'],
  ['T05-09', [row(10,'2026-08-24'),row(50,'2026-08-25','°F')], '—', '단위 불일치'],
  ['T05-10', [row(10),row(15)], '—', '서로 다른 날짜의 기록이 필요합니다.']
];
let passed = 0;
for (const [id, input, delta, message] of cases) {
  try {
    const actual = temperatureView(input);
    const ok = actual.delta === delta && actual.message === message;
    if (ok) passed++;
    console.log(id, ok ? 'PASS' : 'FAIL', actual.delta, actual.message);
  } catch (error) { console.log(id,'FAIL',error.message); }
}
console.log(passed + '/10');
if (passed !== 10) process.exitCode = 1;
