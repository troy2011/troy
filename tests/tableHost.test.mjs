import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTableHost } from '../public/js/kingdomTable/tableHost.js';
const adapter = kind => ({kind,online:{view:null},send(){},sendAction(){},returnToLobby(){},waitForCpuPresentation(){}});

test('table entry binds only a matching host connector', () => {
  for(const kind of ['sites','troy']){
    const good = adapter(kind);
    assert.equal(resolveTableHost(kind,good),good);
  }
  assert.throws(()=>resolveTableHost('troy',adapter('sites')),/Mismatched/);
  assert.throws(()=>resolveTableHost('sites',adapter('troy')),/Mismatched/);
  assert.throws(()=>resolveTableHost('unknown',adapter('sites')),/Mismatched/);
  assert.throws(()=>resolveTableHost('sites',{kind:'sites'}),/Incomplete/);
});
