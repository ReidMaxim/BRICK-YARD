import {readFileSync, statSync} from 'node:fs';
import {summarizeMap, toMapData, validateMap} from './map-data.mjs';
const [command,arg,...extra]=process.argv.slice(2);
try {
  if(arg===undefined||extra.length) throw new Error('Use export SEED or inspect FILE.');
  if(command==='export'){
    const {generate}=await import('./block.mjs');
    console.log(JSON.stringify(validateMap(toMapData(generate(arg)))));
  } else if(command==='inspect'){
    const file=statSync(arg);
    if(!file.isFile()||file.size>128_000) throw new Error('Use a JSON file under 128 kB.');
    console.log(summarizeMap(JSON.parse(readFileSync(arg,'utf8'))));
  } else throw new Error('Use export SEED or inspect FILE.');
} catch(error){
  console.error(error.message);
  process.exitCode=1;
}
