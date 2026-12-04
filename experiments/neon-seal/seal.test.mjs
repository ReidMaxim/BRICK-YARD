import {test} from 'node:test';
import assert from 'node:assert/strict';
import {issue,check,alter,poster,fingerprint,content} from './seal.mjs';

const a=new Uint8Array(32).fill(11), b=new Uint8Array(32).fill(22);
const sample=content('GHOST MARKET','MIDNIGHT / ALL FREQUENCIES');

test('valid signature does not imply trust, and wrong pinned key stays distinct',async()=>{
 const one=await issue(sample,a), two=await issue(sample,b);
 assert.equal((await check(one)).status,'untrusted');
 assert.equal((await check(one,fingerprint(one.publicKey))).status,'trusted');
 assert.equal((await check(two,fingerprint(one.publicKey))).status,'wrong-key');
 assert.equal((await check(one,'42')).status,'bad-pin');
});
test('changing payload or replacing key does not verify old signature',async()=>{
 const one=await issue(sample,a), two=await issue(sample,b);
 assert.equal((await check(alter(one))).status,'invalid');
 assert.equal((await check({...one,publicKey:two.publicKey})).status,'invalid');
 assert.equal((await check({...one,unexpected:'ignored?'})).status,'malformed');
});
test('poster derivation is deterministic and imported text stays inert',async()=>{
 const one=await issue(content('<script>alert(1)</script>','SALT & WATER'),a);
 const other=await issue(one.payload,b);
 assert.equal(poster(one),poster(one));
 assert.ok(poster(one).includes('&lt;script&gt;'));
 assert.ok(!poster(one).includes('<script>'));
 assert.notEqual(poster(one),poster(other));
 assert.throws(()=>content('A\nB','TEST'));
});
