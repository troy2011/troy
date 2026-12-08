import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTableReleaseCheck,needsProtocolUpdate} from '../public/js/kingdomTable/tableRelease.js';
const installed={id:'a'.repeat(16),protocol:1},remote={id:'b'.repeat(16),protocol:2};
const store=()=>{
  const s=new Map();
  return {getItem:k=>s.get(k),setItem:(k,v)=>s.set(k,v)};
};
test('idle home is the only automatic reload path, once per version even across reloads',async()=>{
  let idle=false, loads=0,reloads=0;
  const options={installed,load:()=>{loads++;return remote;},idle:()=>idle,reload:()=>reloads++,storage:store()};
  const check=createTableReleaseCheck(options);
  assert.equal(await check.checkIdle(),false);
  assert.equal(loads,0);
  idle=true;
  assert.deepEqual(await Promise.all([check.checkIdle(),check.checkIdle()]),[true,false]);
  assert.equal(loads,1);
  assert.equal(reloads,1);
  assert.equal(await createTableReleaseCheck(options).checkIdle(),false);
});
test('becoming busy during fetch skips the reload even with a new release',async()=>{
  let idle=true,reloads=0,resolve;
  const check=createTableReleaseCheck({installed,load:()=>new Promise(r=>{resolve=r;}),idle:()=>idle,reload:()=>reloads++,storage:store()});
  const pending=check.checkIdle();
  await Promise.resolve();
  idle=false;resolve(remote);
  assert.equal(await pending,false);
  assert.equal(reloads,0);
});
test('unknown or same protocol leaves new online entry available, newer protocol can be prompted',async()=>{
  assert.equal(needsProtocolUpdate(installed,{...remote,protocol:1}),false);
  const check=createTableReleaseCheck({installed,load:()=>remote,idle:()=>false,reload:()=>{},storage:store()});
  assert.deepEqual(await check.newerProtocol(),remote);
  const offline=createTableReleaseCheck({installed,load:()=>{throw Error('offline');},idle:()=>true});
  assert.equal(await offline.newerProtocol(),null);
  assert.equal(await offline.checkIdle(),false);
});
