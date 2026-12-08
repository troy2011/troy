import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import * as M from '../public/js/kingdomTable/match.js';
const all=R.buildDeck(),get=id=>all.find(card=>card.id===id),cards=ids=>ids.split(' ').map(get);
function table(own,field,deck='cup-9') {
 const state=R.createRound({players:3});Object.assign(state,{players:[own,'cup-2 coin-2','cup-3 coin-3'].map(ids=>({hand:cards(ids),grave:[],exiled:[]})),
 deck:deck?cards(deck):[],aside:[],field:{kind:field?'normal':null,count:field?1:0,role:null,plays:field?[{by:2,cards:cards(field),start:true}]:[]},
 back:false,lock:null,direction:1,cut:false,passed:[],trashBy:null,trashKind:null,judgement:false,han:[0,0,0],majorClearHan:[0,0,0],devilHan:[0,0,0],phase:'play',turn:0,last:2,winner:null,openingWin:null,events:[]});return state;
}
const ok=result=>assert.equal(result.ok,true,result.reason);
test('all six qualifying high majors award exactly one han on their own single-card clear',()=>{
 for(let num=16;num<=21;num++) {
  const target=({16:'sword-15',17:'cup-15',18:'coin-15',19:'wand-15',20:'wand-9',21:'major-7'})[num];
  const s=table('major-'+num+' wand-2',target);ok(R.play(s,0,['major-'+num],'normal'));
  if(num!==21){assert.equal(s.han[0],0);ok(R.pass(s,1));ok(R.pass(s,2));}
  assert.equal(s.han[0],1);assert.equal(s.majorClearHan[0],1);assert.equal(s.events.filter(e=>e.type==='majorClear').length,1);
  assert.equal(s.field.kind,null);assert.equal(s.turn,0);assert.equal(s.phase,num===20?'retrieve':'play');
  if(num===20)ok(R.retrieve(s,0,null));assert.equal(s.phase,'play');
 }
 const final=table('major-21','major-7');ok(R.play(final,0,['major-21'],'normal'));assert.equal(final.lastCardHan,1);assert.equal(final.han[0],0);
});

test('Ace beats Devil normally and loses to Devil on 11-back; other rank checks stay unchanged',()=>{
 for (const back of [false,true]) for (const suit of R.SUITS) {
  const ace=`${suit}-15`;
  const answer=table(ace+' cup-10','major-15');
  answer.back=back;
  assert.equal(R.play(answer,0,[ace],'normal').ok,!back);
  const reject=table('major-15 cup-10',ace);
  reject.back=back;
  assert.equal(R.play(reject,0,['major-15'],'normal').ok,back);
 }
 for (const [field,back,allowed] of [['cup-7',false,true],['major-14',false,true],['cup-14',true,false],['major-17',true,true],['major-17',false,false]]) {
  const s=table('major-15 cup-10',field);
  s.back=back;
  assert.equal(R.play(s,0,['major-15'],'normal').ok,allowed);
 }
 const opening=table('major-15 cup-10',null);
 ok(R.play(opening,0,['major-15'],'normal'));
 ok(R.pass(opening,1));ok(R.pass(opening,2));
 assert.equal(opening.han[0],0);assert.equal(opening.phase,'deathSwap');
 for (const seat of opening.deathSwap.seats) ok(R.deathSwap(opening,seat,null));
 assert.equal(opening.turn,0);
 const locked=table('major-15 cup-10','cup-14');
 locked.lock='cup';
 assert.equal(R.play(locked,0,['major-15'],'normal').ok,false);
 const final=table('major-15',null);
 ok(R.play(final,0,['major-15'],'normal'));
 assert.equal(final.lastCardHan,1);
});
