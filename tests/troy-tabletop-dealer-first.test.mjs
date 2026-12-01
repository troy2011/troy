import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDeck,createRound,numberKey} from '../public/tabletop-v65/js/kingdomTable/rules.js';
test('the deck reveals a card but never uses up the dealer’s first turn',()=>{
 const deck=buildDeck();
 for(const seats of [3,4])for(const dealer of [0,seats-1])for(const id of ['wand-3','cup-5','major-5','major-21','major-11']){
    const first=deck.find(c=>c.id===id);
    assert.ok(first,id);
    const rest=deck.filter(c=>c!==first);
    const dealt=rest.splice(-seats*8);
    const round=createRound({players:seats,dealer,deck:[...rest,first,...dealt]});
    assert.equal(round.phase,'play',id);
    assert.equal(round.turn,dealer,id);
    assert.equal(round.field.plays[0].cards[0].id,first.id,id);
    assert.equal(round.events.some(event=>event.type==='skip'),false,id);
    if(numberKey(first)===11)assert.equal(round.back,true);
 }
});
