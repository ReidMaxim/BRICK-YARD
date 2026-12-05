import {writeCard,readCard,sameSeed,CARD_LIMIT} from './branch-card.mjs';
import {initializeWasm} from '@automerge/automerge/slim';
import {importMidi,MIDI_LIMIT} from './import-midi.mjs';
import {example} from './score.mjs';
import {arrangement} from './arrangement.mjs';

(async()=>{
  try{
    // The gzip blob is built from the locked npm package, not fetched.
    const compressed=Uint8Array.from(atob(SPLIT_WASM_GZIP),c=>c.charCodeAt(0));
    const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    await initializeWasm(new Uint8Array(await new Response(stream).arrayBuffer()));
    window.dispatchEvent(new CustomEvent('split-ready',{detail:{arrangement,example,importMidi,MIDI_LIMIT,writeCard,readCard,sameSeed,CARD_LIMIT}}));
  }catch{
    window.dispatchEvent(new Event('split-error'));
  }
})();
