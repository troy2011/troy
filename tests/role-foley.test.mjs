import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roleAccentKey,roleAccent,roleAccentClips} from '../public/js/kingdomTable/roleAccents.js';
import {ROLE_HAN,roleName,roleHan} from '../public/js/kingdomTable/rules.js';
import {stat} from 'node:fs/promises';

test('foley has one distinct preset per displayed five-card role and the eight current hands get distinct foley', async () => {
  const normal=ROLE_HAN.flatMap((n,rank)=>n ? [{rank,tb:[0]}] : []);
  const labels=new Map();
  for(const role of normal) {
    const name=roleName(role), kind=roleAccentKey(role), preset=roleAccent(role);
    assert.ok(kind && preset, name);
    if(labels.has(name))assert.equal(kind,labels.get(name),name);
    labels.set(name,kind);
    assert.equal(preset[0]==='gun',kind==='royal',name);
    assert.ok(preset[1]>0,name);
  }
  assert.equal(labels.size,8);
  assert.equal(new Set(labels.values()).size,8);
  assert.equal(roleAccentKey({rank:6,tb:[15]}),'royal');
  assert.equal(roleAccentKey(null),null);
  for(const stem of roleAccentClips) {
    const file=new URL('../public/assets/tarot-kingdom-table/role-foley-v1/'+stem+'.mp3',import.meta.url);
    const fileStat=await stat(file);
    assert.ok(fileStat.size>0&&fileStat.size<128000,stem);
  }
});
