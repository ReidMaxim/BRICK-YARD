import {STEPS,goodPitch} from './score.mjs';

const FORMAT='brick-yard/split-branch@1';
export const CARD_LIMIT=2048;
function exact(value,keys){
  return value!==null&&typeof value==='object'&&!Array.isArray(value)&&
    Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
}
function normalize(card){
  if(!exact(card,['format','seed','edits'])||card.format!==FORMAT||
     !exact(card.seed,['notes','bpm']))throw Error('Not a Split Signal v1 branch card.');
  const {notes,bpm}=card.seed;
  if(!Array.isArray(notes)||notes.length!==STEPS||Array.from(notes).some(v=>!goodPitch(v))||
     !Number.isInteger(bpm)||bpm<40||bpm>240)throw Error('The branch card has an invalid starting melody.');
  if(!card.edits||typeof card.edits!=='object'||Array.isArray(card.edits))
    throw Error('The branch card has invalid edits.');
  const edits={};
  for(const [key,value] of Object.entries(card.edits)){
    if(!/^(?:[0-9]|1[0-5])$/.test(key)||!goodPitch(value))throw Error('The branch card has invalid edits.');
    edits[key]=value;
  }
  return {format:FORMAT,seed:{notes:[...notes],bpm},edits};
}
export function writeCard(seed,edits){
  return JSON.stringify(normalize({format:FORMAT,seed,edits}),null,2)+'\n';
}
export function readCard(text){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>CARD_LIMIT)
    throw Error('Choose a branch card up to 2 KB.');
  let value;
  try{value=JSON.parse(text);}
  catch{throw Error('The branch card could not be read.');}
  return normalize(value);
}
export function sameSeed(a,b){
  return a.bpm===b.bpm&&a.notes.length===b.notes.length&&a.notes.every((note,i)=>note===b.notes[i]);
}
