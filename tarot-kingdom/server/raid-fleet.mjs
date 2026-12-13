import {numberKey, suitsOf} from '../public/js/kingdomTable/rules.js';
import {raidSeatLeft} from './raid-oil.mjs';

// Each started voyage keeps the fleet rules saved at departure.
export function availableFleetShip(room, seat) {
  const {raid,members}=room;
  if(raid?.fleetVersion!==1 || !raid.competitive || !raid.competition ||
     !members[seat]?.id || raidSeatLeft(room,seat) || raid.competition.fleetUsed?.includes(seat)) return null;
  return members[seat].shipId;
}
export function useFleetSkill(room, seat) {
  (room.raid.competition.fleetUsed??=[]).push(seat);
}

const colors=cards=>new Set(cards.flatMap(suitsOf));
const minorColors=cards=>new Set(cards.filter(c=>!c.major).map(c=>c.suit));
const sameNumber=cards=>cards.length>0 && cards.every(c=>numberKey(c)===numberKey(cards[0]));
const heaviestColor=cards=>Math.max(0,...[...colors(cards)].map(s=>cards.filter(c=>suitsOf(c).includes(s)).length));

export function fleetHoldBonus(ship, play, events, eightCut, counteredRush) {
  if(play?.kind!=='normal')return 0;
  if(ship==='ranger' && eightCut)return counteredRush?4000:2000;
  if(ship==='bounty' && play.cards.every(c=>c.num===11) && events.some(e=>e.type==='back'))return 3500;
  if(ship==='oseberg' && [2,3].includes(play.cards.length) && sameNumber(play.cards))return 3000;
  return 0;
}

function clearPercent(ship, cards, prior, play, amount) {
  const sameCount=prior?.kind==='normal' && prior.by!==play.by &&
    cards.length>=1 && cards.length<=3 && prior.cards.length===cards.length;
  switch(ship){
    case 'nameless': return 5;
    case 'swallow': return sameCount?25:0;
    case 'mary-celeste': return colors(cards).has('cup')?16:0;
    case 'palatine': return colors(cards).has('wand')?18:0;
    case 'caleuche': return sameCount && [...colors(cards)].some(s=>colors(prior.cards).has(s))?23:0;
    case 'constitution': return colors(cards).has('coin')?23:0;
    case 'whydah': return amount>=40?23:0;
    case 'octavius': return cards.some(c=>c.num>=2 && c.num<=5)?36:0;
    case 'adventure-galley': return colors(cards).has('sword')?28:0;
    case 'deering': return cards.some(c=>c.num===12)?42:0;
    case 'galera-real': return cards.length===2 && sameNumber(cards)?25:0;
    default: return 0;
  }
}
function rolePercent(ship, play, cards, remaining) {
  switch(ship){
    case 'cutty-sark': return play.role?.rank===1?24:0;
    case 'fancy': return play.role?.rank===3?28:0;
    case 'golden-hind': return colors(cards).has('coin')?24:0;
    case 'beagle': return minorColors(cards).size>=3?28:0;
    case 'satisfaction': return remaining<=5?26:0;
    case 'queen-anne': return heaviestColor(cards)>=3?60:0;
    case 'naglfar': return cards.some(c=>c.major && (c.num===0 || c.num===15))?55:0;
    case 'vasa': return cards.some(c=>c.major)?34:0;
    case 'dutchman': return play.kind==='call'?38:0;
    case 'royal-fortune': return cards.some(c=>!c.major && c.num===15)?45:0;
    default: return 0;
  }
}
export function fleetShotPercent(ship,event,amount,shot,remaining) {
  if(!ship || !shot)return 0;
  if(ship==='victoria')return shot.minorSuitCount>=3?17:0;
  const {play,cards,prior}=shot;
  if(event.type==='clear'){
    if(play?.kind!=='normal' || play.by!==event.by)return 0;
    return clearPercent(ship,cards,prior,play,amount);
  }
  return cards.length===5?rolePercent(ship,play,cards,remaining):0;
}
