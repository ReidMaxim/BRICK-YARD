import {assemble,events,midi} from './score.mjs';

export const modes=['base','left','right','winner','duet'];

export function arrangement(edits){
  const score=assemble(edits);
  return {
    score,
    states:Object.fromEntries(modes.map(mode=>[mode,events(score,mode)])),
    files:Object.fromEntries(modes.map(mode=>[mode,midi(score,mode)]))
  };
}
