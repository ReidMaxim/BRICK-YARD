import * as Merge from '@automerge/automerge';
import Midi from 'midi-writer-js';

export const BPM=96, STEPS=16, TICKS=64;
export const original=Object.freeze([57,0,60,64,62,0,65,69,55,0,62,67,60,0,64,69]);
export const example={
  left:{1:57,3:65,6:64,10:60,14:67},
  right:{3:69,5:62,6:67,10:64,14:71}
};
export function goodPitch(value){
  return Number.isInteger(value)&&(value===0||value>=48&&value<=83);
}
function branch(base,edits,actor){
  if(!edits||typeof edits!=='object'||Array.isArray(edits))throw Error('Edits must be step-to-pitch objects.');
  for(const [step,value] of Object.entries(edits)){
    if(!/^(?:[0-9]|1[0-5])$/.test(step)||!goodPitch(value))throw Error('Use steps 0–15, MIDI pitches 48–83, or 0 for rest.');
  }
  return Merge.change(Merge.clone(base,{actor}),{time:0},draft=>{
    for(const [step,value] of Object.entries(edits))draft.notes[step]=value;
  });
}
function values(doc){
  return Array.from({length:STEPS},(_,slot)=>{
    const pitch=doc.notes[slot];
    const all=Merge.getConflicts(doc.notes,String(slot));
    const choices=[...new Set(all?Object.values(all):[pitch])].sort((a,b)=>a-b);
    return {slot,pitch,choices,disputed:choices.length>1};
  });
}
export function assemble(edits=example,reverse=false,{notes=original,bpm=BPM}={}){
  if(!Array.isArray(notes)||notes.length!==STEPS||Array.from(notes).some(v=>!goodPitch(v))||!Number.isInteger(bpm)||bpm<40||bpm>240)
    throw Error('A seed needs exactly 16 in-range notes and a tempo between 40 and 240 BPM.');
  if(!edits||typeof edits!=='object'||Array.isArray(edits)||Object.keys(edits).some(k=>k!=='left'&&k!=='right'))
    throw Error('Provide left and right edit objects.');
  const base=Merge.from({notes:Object.fromEntries(notes.map((n,i)=>[i,n]))},{actor:'01'});
  const left=branch(base,edits.left,'02'),right=branch(base,edits.right,'03');
  // Re-open both independent saves, like two locally exchanged score files.
  const a=Merge.load(Merge.save(left),{actor:'04'}), b=Merge.load(Merge.save(right),{actor:'05'});
  const joined=reverse?Merge.merge(b,a):Merge.merge(a,b);
  const union=values(joined);
  return {bpm,steps:STEPS,base:values(base),left:values(left),right:values(right),union,
    conflicts:union.filter(e=>e.disputed).map(({slot})=>slot)};
}
export function events(score,mode){
  if(!['base','left','right','winner','duet'].includes(mode))throw Error('Unknown listening mode.');
  const rows=mode==='winner'||mode==='duet'?score.union:score[mode];
  return rows.flatMap(row=>(mode==='duet'?row.choices:[row.pitch]).flatMap((pitch,voice)=>
    pitch?[{slot:row.slot,pitch,channel:voice+1,disputed:row.disputed}]:[]));
}
const name=pitch=>['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][pitch%12]+(Math.floor(pitch/12)-1);
export function midi(score,mode){
  const track=new Midi.Track();track.setTempo(score.bpm);
  // Use sorted delta-timed events: the explicit NoteEvent startTick path
  // in MidiWriterJS 3.2.1 appends two end-of-track markers.
  const timeline=events(score,mode).flatMap(e=>[
    {time:e.slot*TICKS,on:true,...e},{time:e.slot*TICKS+52,on:false,...e}
  ]).sort((a,b)=>a.time-b.time||a.channel-b.channel);
  let last=0;
  for(const e of timeline){
    const cls=e.on?Midi.NoteOnEvent:Midi.NoteOffEvent;
    track.addEvent(new cls({pitch:name(e.pitch),duration:'T52',wait:'T'+(e.time-last),delta:e.time-last,
      velocity:e.disputed?62:72,channel:e.channel}));
    last=e.time;
  }
  return new Midi.Writer([track]).buildFile();
}
