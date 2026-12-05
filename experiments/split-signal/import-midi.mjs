import MIDIFile from 'midi-file';

export const MIDI_LIMIT=8192;

// The pinned parser accepts an array-like byte source. Never let malformed
// embedded lengths overrun or move its cursor backward.
class CheckedBytes extends Uint8Array{
  slice(from,to){
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<from||to>this.length)
      throw Error('MIDI event length is invalid.');
    return super.slice(from,to);
  }
}

export function importMidi(bytes){
  if(!(bytes instanceof Uint8Array)||bytes.byteLength<22||bytes.byteLength>MIDI_LIMIT)
    throw Error('Choose a Standard MIDI file up to 8 KB.');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const goodHeader=view.getUint32(0)===0x4d546864&&view.getUint32(4)===6;
  const format=view.getUint16(8), count=view.getUint16(10), ppq=view.getUint16(12);
  if(!goodHeader||format>1||count<1||count>16||(format===0&&count!==1)||ppq<1||ppq>=32768)
    throw Error('Use a type 0/1 MIDI file with musical tick timing.');
  let cursor=14;
  for(let i=0;i<count;i++){
    if(cursor+8>bytes.length||view.getUint32(cursor)!==0x4d54726b)
      throw Error('MIDI file contains a missing track.');
    const size=view.getUint32(cursor+4);
    cursor+=8+size;
    if(size<4||cursor>bytes.length||
       bytes[cursor-3]!==255||bytes[cursor-2]!==47||bytes[cursor-1]!==0)
      throw Error('MIDI track is incomplete.');
  }
  if(cursor!==bytes.length)throw Error('Unexpected bytes after MIDI tracks.');
  let tracks;
  try{({tracks}=MIDIFile.parseMidi(new CheckedBytes(bytes)));}
  catch{throw Error('This MIDI file could not be read.');}
  const notes=Array(16).fill(0);
  let trackUsed,channel,tempo,amount=0;
  for(const [i,track] of tracks.entries()){
    if(track.at(-1)?.type!=='endOfTrack'||track.slice(0,-1).some(e=>e.type==='endOfTrack'))
      throw Error('MIDI track has an invalid ending.');
    let tick=0, active;
    for(const event of track){
      if(!Number.isInteger(event.deltaTime)||event.deltaTime<0||event.deltaTime>0xfffffff)
        throw Error('MIDI note timing is invalid.');
      tick+=event.deltaTime;
      if(event.type==='setTempo'){
        if(tick!==0||(tempo!==undefined&&tempo!==event.microsecondsPerBeat))
          throw Error('Export a clip with one fixed tempo.');
        tempo=event.microsecondsPerBeat;
      }
      if(event.type==='noteOn'&&event.velocity>0){
        if(active!==undefined||notes[tick*2/ppq]||event.channel===9||
           (trackUsed!==undefined&&(i!==trackUsed||channel!==event.channel)))
          throw Error('Export a single melody, without chords or drums.');
        const step=tick*2/ppq;
        if(!Number.isInteger(step)||step<0||step>=16)
          throw Error('Use up to 16 steps on the eighth-note grid, starting from the clip origin.');
        if(event.noteNumber<48||event.noteNumber>83||!Number.isInteger(event.noteNumber))
          throw Error('Keep pitches between C3 and B5.');
        notes[step]=event.noteNumber;amount++;
        active=event.noteNumber;trackUsed=i;channel=event.channel;
      }else if(event.type==='noteOff'){
        if(active===undefined||active!==event.noteNumber||event.channel!==channel)
          throw Error('The clip contains unmatched note endings.');
        active=undefined;
      }
    }
    if(active!==undefined)throw Error('The clip contains an unfinished note.');
  }
  if(!amount)throw Error('The clip contains no melody notes.');
  const bpm=tempo===undefined?120:Math.round(60_000_000/tempo);
  if(!Number.isInteger(bpm)||bpm<40||bpm>240)throw Error('Keep tempo between 40 and 240 BPM.');
  return {notes,bpm,amount};
}
