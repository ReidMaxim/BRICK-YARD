import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {demo,imageFrame,N} from './lantern.mjs';

export function loadFrames(input){
  return input==='--demo'?demo():Array.from({length:N},(_,i)=>{
    const path=join(input,`frame-0${i+1}.png`);
    if(statSync(path).size>500_000)throw new RangeError('Frame PNG must be under 500 kB.');
    return imageFrame(readFileSync(path));
  });
}
