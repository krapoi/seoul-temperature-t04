import {day, normalize, source, status, transportError, zone} from './public/core.mjs';

export function createHandler(assets, upstream = fetch) {
  return async (request, {DB}) => {
    const url = new URL(request.url);
    if (url.pathname !== '/api/live') {
      const asset = assets[url.pathname];
      return asset ? new Response(asset.body,{headers:{'Content-Type':asset.type}}) : new Response('Not found',{status:404});
    }
    if (!['GET','POST'].includes(request.method)) return new Response('Method not allowed',{status:405});
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return new Response('Forbidden',{status:403});
    try {
      if (request.method === 'POST') {
        const checked = new Date().toISOString();
        const deadline = AbortSignal.timeout(6500);
        let state = status(), reading, raw;
        try {
          const response = await upstream(source,{signal:deadline});
          const error = transportError({status:response.status});
          if (error !== 'none') state = status(error,response.headers.get('retry-after'));
          else {
            try {
              const data = await response.json();
              const fetched = new Date().toISOString();
              if (!Number.isSafeInteger(data.current?.time) || data.current_units?.temperature_2m !== '°C') throw new TypeError();
              reading = normalize({
                signal_id:'seoul-temperature-2m', normalized_value:data.current.temperature_2m,
                unit:data.current_units.temperature_2m, source_name:'Open-Meteo', source_url:source,
                source_time:new Date(data.current.time * 1000).toISOString(), fetched_at:fetched,
                record_timezone:zone, record_date:day(fetched)
              });
              raw = {current:data.current,current_units:data.current_units};
            } catch { state = status(deadline.aborted ? 'timeout' : 'schema_error'); }
          }
        } catch { state = status(deadline.aborted ? 'timeout' : 'offline'); }
        const writes = [DB.prepare(`INSERT INTO monitor VALUES (1,?,?) ON CONFLICT(id)
          DO UPDATE SET checked=excluded.checked,status=excluded.status WHERE excluded.checked>=monitor.checked`)
          .bind(checked,JSON.stringify(state))];
        if (reading) writes.push(DB.prepare(`INSERT INTO daily SELECT ?,?,?
          WHERE (SELECT COUNT(*) FROM daily)<2 ON CONFLICT(day) DO UPDATE SET reading=excluded.reading,raw=excluded.raw
          WHERE json_extract(excluded.reading,'$.fetched_at')>json_extract(daily.reading,'$.fetched_at')`)
          .bind(reading.record_date,JSON.stringify(reading),JSON.stringify(raw)));
        await DB.batch(writes);
      }
      const [rows, monitor] = await DB.batch([
        DB.prepare('SELECT reading,raw FROM daily ORDER BY day'), DB.prepare('SELECT status FROM monitor WHERE id=1')
      ]);
      return Response.json({
        daily:rows.results.map(row=>JSON.parse(row.reading)), raw:rows.results.map(row=>JSON.parse(row.raw)),
        status:monitor.results[0] ? JSON.parse(monitor.results[0].status) : null
      },{headers:{'Cache-Control':'no-store'}});
    } catch { return Response.json({error:'일별 저장소에 연결할 수 없습니다.'},{status:503}); }
  };
}
