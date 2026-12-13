import assert from 'node:assert/strict';
import test from 'node:test';
import { ABILITY, choiceAbility, playAbility } from '../public/js/kingdomTable/abilityNames.js';
const card=(num,major=true)=>({id:(major?'major-':'cup-')+num,num,major});
test('only the exact triggering card and choice phase label a combined ability',()=>{
 for(const [phase,n,major,name] of [
  ['give',12,true,ABILITY.hang], ['trash',12,false,ABILITY.banish], ['retrieve',20,true,ABILITY.resurrection],
  ['deathSwap',15,true,ABILITY.devil], ['exchange',15,true,''], ['ferry',13,true,''], ['trash',13,true,''],
  ['retrieve',15,true,''], ['trash',12,true,''], ['give',12,false,'']
 ]) assert.equal(choiceAbility({phase},card(n,major)),name);
});
test('major immediate cues require the matching engine consequence; ordinary, finishing, and role plays are unrenamed',()=>{
 for(const [num,marker,name] of [[8,'clear',ABILITY.mighty],[14,'reset',ABILITY.clearance],[21,'clear',ABILITY.world]]){
  const c=card(num), e={type:'play',kind:'normal',cards:[c]};
  assert.deepEqual(playAbility(e,[{type:marker}]),{card:c,label:name});
  assert.equal(playAbility(e,[]),null);
  assert.equal(playAbility(e,[{type:marker},{type:'win'}]),null);
  assert.equal(playAbility({...e,cards:[card(num,false)]},[{type:marker}]),null);
  assert.equal(playAbility({...e,kind:'role'},[{type:marker}]),null);
 }
 assert.equal(playAbility({type:'play',kind:'normal',cards:[card(11)]},[{type:'back',on:true}]),null);
 assert.equal(playAbility({type:'play',kind:'normal',cards:[card(11)]},[{type:'back',on:false},{type:'justiceHan'}]),null);
 assert.equal(playAbility({type:'play',kind:'normal',cards:[card(20)]},[{type:'back'}]),null);
 assert.equal(playAbility({type:'play',kind:'normal',cards:[card(13)]},[{type:'deathDecree'}]),null);
});
