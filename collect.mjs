import {readFile,writeFile} from 'node:fs/promises';
import {source,day,normalize,status,zone,transportError} from './public/core.mjs';
const path='docs/live.json';
const state=JSON.parse(await readFile(path,'utf8'));
if(state.daily.length>=2 || state.daily.some(row=>row.record_date===day(new Date()))) process.exit(0);
let error='offline';
try {
  const response=await fetch(source,{signal:AbortSignal.timeout(15000)});
  error=transportError({status:response.status});
  if(error!=='none') throw Error(error);
  error='schema_error';
  const data=await response.json();
  if(!Number.isSafeInteger(data.current?.time)||data.current_units?.temperature_2m!=='°C') throw Error(error);
  const fetched=new Date().toISOString();
  const reading=normalize({signal_id:'seoul-temperature-2m',normalized_value:data.current.temperature_2m,unit:data.current_units.temperature_2m,source_name:'Open-Meteo',source_url:source,source_time:new Date(data.current.time*1000).toISOString(),fetched_at:fetched,record_timezone:zone,record_date:day(fetched)});
  state.daily.push(reading);
  state.raw.push({current:data.current,current_units:data.current_units});
  state.status=status();
} catch(e) {state.status=status(e.name==='TimeoutError'?'timeout':error);}
await writeFile(path,JSON.stringify(state,null,2)+'\n');
