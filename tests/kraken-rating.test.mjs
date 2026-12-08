import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateKrakenRating, calculateRating } from '../public/js/kingdomTable/rating.js';
import { forfeitCpuGame } from '../server/game.mjs';

test('Kraken uses ordinary placement scoring against equally rated seats', () => {
  for (const rating of [1300, 1350, 1400, 2400]) {
    for (const [armChips,change] of [[[900,800],16],[[1100,900],0],[[1100,1100],-16],
      [[900,800,700],16],[[1100,900,800],5],[[1200,1100,900],-5],[[1200,1100,1050],-16]]) {
      const result=calculateKrakenRating(rating,1000,armChips);
      assert.equal(result.previous,rating);
      assert.equal(result.change,change);
      assert.ok(result.comparisons.every(c=>c.rating===rating && c.expected===.5));
    }
  }
  assert.equal(calculateRating({playerRating:1400,opponentRatings:[1400,1400],playerChips:1000,opponentChips:[1200,900]}).change,0);
});

test('previously started unrated Kraken stays unrated upon surrender', () => {
  const legacy = {kraken:true,status:'playing',owner:'p',members:[{id:'p',rating:1400},{id:null,rating:1300},{id:null,rating:1300}],match:{}};
  assert.equal(forfeitCpuGame(legacy,0).ok,true);
  assert.equal(legacy.results[0],null);
});
