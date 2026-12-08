import {test} from 'node:test';
import assert from 'node:assert/strict';
import {specialRoleTitle} from '../public/js/kingdomTable/specialRoleTitles.js';
test('all nine recordable special role events have distinct English-only captions',()=>{
 const known=[
  [{type:'tripletHan'},'THREE OF A KIND'],
  [{type:'fiveCardFinishHan'},'FULL SAIL'],
  [{type:'temperanceHan'},'CHRISTENING'],
  [{type:'justiceHan'},'PIRATE CODE'],
  [{type:'win',openingWin:'even'},'PIECE OF EIGHT'],
  [{type:'broadsideHan',add:3},'BROADSIDE'],
  [{type:'broadsideHan',add:6},'DOUBLE BROADSIDE'],
  [{type:'noQuarterWin'},'NO QUARTER'],
  [{type:'plunderAndBurn'},'PLUNDER & BURN']
 ];
 for (const [event,title] of known) assert.equal(specialRoleTitle(event),title);
 for (const type of ['play','noQuarter','han','win','start']) assert.equal(specialRoleTitle({type}),null);
 assert.equal(specialRoleTitle({type:'win',openingWin:'odd'}),'PIECE OF EIGHT');
});
