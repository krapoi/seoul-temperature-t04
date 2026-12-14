export const zone = 'Asia/Seoul';
export const source = 'https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=temperature_2m&timezone=GMT&timeformat=unixtime';
export const messages = {
  timeout: ['응답 지연', '잠시 뒤 다시 시도하세요.'],
  auth: ['외부 원천 접근 거부 (401/403)', '원천의 서비스 상태를 확인한 뒤 다시 시도하세요.'],
  rate_limit: ['호출 제한 (429)', '대기 시간이 지난 뒤 다시 시도하세요.'],
  offline: ['연결 실패', '네트워크 연결을 확인한 뒤 다시 시도하세요.'],
  schema_error: ['응답 형식 변경', '원천의 응답 형식을 확인한 뒤 다시 시도하세요.'],
  upstream: ['외부 서비스 오류', '원천이 복구되면 다시 시도하세요.']
};
export const day = iso => new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short' }).format(new Date(iso));

export function normalize(payload) {
  const { signal_id, normalized_value, unit, source_name, source_url, source_time, fetched_at, record_timezone, record_date } = payload ?? {};
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(signal_id ?? '') || signal_id.length > 100 ||
      !Number.isFinite(normalized_value) || ![unit, source_name].every(value => typeof value === 'string' && value.trim()) ||
      typeof source_url !== 'string' || new URL(source_url).protocol !== 'https:' ||
      (source_time !== null && (typeof source_time !== 'string' || !Number.isFinite(Date.parse(source_time)))) ||
      typeof fetched_at !== 'string' || record_timezone !== zone || day(fetched_at) !== record_date) {
    throw new TypeError('Invalid reading');
  }
  return { signal_id, normalized_value, unit, source_name, source_url, source_time, fetched_at, record_timezone, record_date };
}

export const recordId = reading => reading.signal_id + ':' + reading.record_date;
export const status = (error_code = 'none', retryAfter = null) => ({
  freshness: error_code === 'none' ? 'fresh' : 'stale', error_code, retryAfter
});
export function transportError({mode, status: code, delay_ms, deadline_ms}) {
  if (mode === 'timeout' || delay_ms > deadline_ms) return 'timeout';
  if (mode === 'offline') return 'offline';
  if (code === 401 || code === 403) return 'auth';
  if (code === 429) return 'rate_limit';
  if (code < 200 || code >= 300) return 'upstream';
  return 'none';
}

export function runFixture(state, fixture) {
  const failure = transportError(fixture.transport);
  if (failure !== 'none') return { ...state, status: status(failure, fixture.transport.headers['retry-after'] ?? null) };
  let reading;
  try { reading = normalize(fixture.payload); }
  catch { return { ...state, status: status('schema_error') }; }
  const daily = state.daily.filter(row => recordId(row) !== recordId(reading));
  daily.push(reading);
  daily.sort((a, b) => a.record_date.localeCompare(b.record_date));
  return { daily, status: status() };
}

export function change(daily) {
  const [prior, latest] = daily.slice(-2);
  if (!latest || prior.unit !== latest.unit) return null;
  const signed = Number((latest.normalized_value - prior.normalized_value).toFixed(9));
  return { signed, unit: latest.unit, prior, latest };
}
 
export function temperatureView(daily) {
  const sorted = [...daily].sort((a,b) => a.record_date.localeCompare(b.record_date));
  if (sorted.length < 2) return {delta:'—', message:'비교할 데이터 부족'};
  const [prior, latest] = sorted.slice(-2);
  if (![prior,latest].every(row => Number.isFinite(row.normalized_value))) {
    return {delta:'—', message:'잘못된 기온 데이터'};
  }
  if (prior.unit !== '°C' || latest.unit !== '°C') {
    return {delta:'—', message:'단위 불일치'};
  }
  if (prior.record_date === latest.record_date) {
    return {delta:'—', message:'서로 다른 날짜의 기록이 필요합니다.'};
  }
  const {signed} = change(sorted);
  const direction = signed > 0 ? '상승' : signed < 0 ? '하락' : '변화 없음';
  const delta = (signed > 0 ? '+' : '') + signed + latest.unit;
  const severity = Math.abs(signed) >= 5 ? '급격한 기온 변화 경고' : '정상 범위';
  return {delta, message:direction+' · '+severity};
}
