import test from 'node:test';
import assert from 'node:assert/strict';
import {roleFlags,flagProgress} from '../public/js/kingdomTable/roleFlags.js';
import {readFileSync} from 'node:fs';

test('all 19 achievement flags have one canonical key, artwork, and the agreed exact boundary',()=>{
 const groups={1:['7','6','8','piece-of-eight','double-broadside','plunder-and-burn','broadside'],10:['5','five-card-finish'],30:['4','triplet','justice-execution','temperance-clear','no-quarter-win'],100:['1','2','3','final-trump','careening']};
 assert.equal(roleFlags.length,19);assert.equal(new Set(roleFlags.map(f=>f.image)).size,19);
 for(const [goal,keys] of Object.entries(groups))assert.deepEqual(roleFlags.filter(f=>f.goal===+goal).map(f=>f.id).sort(),keys.sort());
 for(const f of roleFlags){
  assert.equal(readFileSync(new URL('../public/'+f.image,import.meta.url)).toString('ascii',8,12),'WEBP');
  assert.equal(flagProgress(f,{[f.id]:f.goal-1,'no-quarter':1000},{cpu:{},online:{[f.id]:999}}).unlocked,false);
  assert.equal(flagProgress(f,{[f.id]:f.goal-1},{cpu:{[f.id]:f.goal},online:{}}).unlocked,true);
  assert.equal(flagProgress(f,{[f.id]:f.goal},{cpu:{},online:{}}).unlocked,true);
  assert.equal(flagProgress(f,{},null).online,null);
 }
});

test('the special flag is separate from achievements and cannot be used as a browser-local practice flag',async()=>{
 const {findFlag,savePracticeFlag,practiceFlag}=await import('../public/js/kingdomTable/flagPresentation.js');
 const {troyFlag}=await import('../public/js/kingdomTable/privateFlags.js');
 assert.ok(!roleFlags.some(f=>f.id===troyFlag.id));
 assert.equal(findFlag(troyFlag.id).image,'/api/troy-flag-art');
 assert.equal(findFlag(troyFlag.id,'123456').image,'/api/troy-flag-art?room=123456');
 globalThis.localStorage={getItem:()=>troyFlag.id,setItem:()=>assert.fail('private flag is not local')};
 try {
  assert.equal(savePracticeFlag(troyFlag.id),false);
  assert.equal(practiceFlag(),null);
 } finally {delete globalThis.localStorage;}
});

test('the exclusive flag art uses the same transparent 640x320 canvas as the achievement flags',()=>{
 const art=readFileSync(new URL('../server/assets/troy-flag.webp',import.meta.url));
 assert.equal(art.toString('ascii',8,16),'WEBPVP8X');
 assert.equal(art[20]&16,16,'flag background must be transparent');
 assert.equal(art.readUIntLE(24,3)+1,640);
 assert.equal(art.readUIntLE(27,3)+1,320);
});

test('hidden flags use their own practice and account eligibility',async()=>{
 const {secretRoleFlags,collectibleFlags}=await import('../public/js/kingdomTable/roleFlags.js');
 const {findFlag,crossedFlags}=await import('../public/js/kingdomTable/flagPresentation.js');
 for(const f of secretRoleFlags){
  assert.equal(f.goal,1);
  assert.ok(collectibleFlags.includes(f));
  assert.ok(!roleFlags.includes(f));
  assert.equal(findFlag(f.id).image,f.image);
  assert.equal(flagProgress(f,{},null).unlocked,false);
  assert.equal(flagProgress(f,{[f.id]:f.goal-1},null).unlocked,false);
  assert.equal(flagProgress(f,{[f.id]:f.goal},null).unlocked,!f.pvpOnly);
  assert.equal(flagProgress(f,{},{cpu:{},online:{[f.id]:f.goal}}).unlocked,true);
  assert.equal(flagProgress(f,{},{cpu:{[f.id]:f.goal},online:{}}).unlocked,!f.pvpOnly);
  assert.ok(crossedFlags({},{[f.id]:f.goal}).some(x=>x.id===f.id));
 }
});

test('Crimson flag accepts only the separate rated Crimson record, never ordinary wins or practice',async()=>{
 const {crimsonKrakenSlayerFlag:f,krakenSlayerFlag:regular}=await import('../public/js/kingdomTable/roleFlags.js');
 const {findFlag,savePracticeFlag}=await import('../public/js/kingdomTable/flagPresentation.js');
 assert.equal(flagProgress(f,{[f.id]:99},{krakenDefeats:12}).unlocked,false);
 assert.equal(flagProgress(f,{},{krakenDefeats:12,crimsonKrakenDefeats:0}).known,true);
 assert.equal(flagProgress(f,{},{krakenDefeats:12,crimsonKrakenDefeats:0}).unlocked,false);
 assert.equal(flagProgress(f,{},{krakenDefeats:0,crimsonKrakenDefeats:1}).unlocked,true);
 assert.equal(flagProgress(regular,{},{krakenDefeats:0,crimsonKrakenDefeats:1}).unlocked,false);
 assert.equal(savePracticeFlag(f.id),false);
 assert.deepEqual(findFlag(f.id),f);
 assert.equal(f.secret,true);
 assert.match(regular.image,/kraken-slayer-v2\.webp$/);
 assert.equal(readFileSync(new URL('../public'+regular.image,import.meta.url)).toString('ascii',8,12),'WEBP');
 const art=readFileSync(new URL('../public'+f.image,import.meta.url));
 assert.equal(art.toString('ascii',8,16),'WEBPVP8X');
 assert.equal(art[20]&16,16);
 assert.equal(art.readUIntLE(24,3)+1,640);
 assert.equal(art.readUIntLE(27,3)+1,320);
});
