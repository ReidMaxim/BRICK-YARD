import {readFileSync, statSync} from 'node:fs';
import {Chess} from 'chess.js';

try {
  const file = process.argv[2];
  if (!file || statSync(file).size > 128_000) throw Error('Provide one PGN file under 128 KB.');
  const game = new Chess();
  game.loadPgn(readFileSync(file, 'utf8'), {strict:true});
  const moves = game.history({verbose:true});
  if (!moves.length || moves.length > 240) throw Error('Use a single game with 1–240 plies.');
  const header = game.getHeaders();
  console.log(JSON.stringify({
    white: header.White ?? 'White', black: header.Black ?? 'Black',
    frames: [{fen:moves[0].before, label:'Starting position'}, ...moves.map((m,i)=>({
      fen:m.after, from:m.from, to:m.to, cue:m.san.endsWith('#') ? 'mate' : m.san.endsWith('+') ? 'check' : m.captured ? 'capture' : 'move', label:`${m.before.split(' ').at(-1)}${m.color==='w'?'.':'…'} ${m.san}`, ply:i+1
    }))]
  }));
} catch (err) {
  console.error('PGN error:', err.message);
  process.exitCode = 1;
}
