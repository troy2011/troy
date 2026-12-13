import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseKrakenEncounter, krakenRareChance, chooseRatedKrakenVariant, crimsonKrakenRareChance } from '../server/kraken-occurrence.mjs';

const unused = () => { throw new Error('A non-random decision drew randomness'); };

test('the first eligible start is guaranteed from 1300 through 1499; 1299 is ineligible', () => {
  assert.equal(chooseKrakenEncounter({ rating: 1299, seen: false }, unused), null);
  for (const rating of [1300, 1301, 1499]) {
    assert.equal(chooseKrakenEncounter({ rating, seen: false }, unused), 'first');
  }
});

test('after the guaranteed encounter, only a rating strictly above 1300 can roll', () => {
  for (const rating of [100, 1299, 1300]) {
    assert.equal(chooseKrakenEncounter({ rating, seen: true }, unused), null);
  }
  let rolls = 0;
  assert.equal(chooseKrakenEncounter({ rating: 1301, seen: true }, () => {
    rolls++;
    return 0;
  }), 'rare');
  assert.equal(rolls, 1);
});

test('repeat odds rise smoothly from 10% to the capped 30%', () => {
  const expected = [[1300, 0], [1301, .1], [1350, .25], [1375, .2625], [1400, .275], [1450, .30], [1499,.30], [1500,0], [3000,0]];
  for (const [rating,chance] of expected) {
    assert.equal(krakenRareChance(rating),chance);
    if (chance) {
      assert.equal(chooseKrakenEncounter({ rating, seen: true }, () => chance - 1e-8), 'rare');
      assert.equal(chooseKrakenEncounter({ rating, seen: true }, () => chance), null);
    }
  }
  let prior=0;
  for (let rating=1301;rating<=1450;rating++) {
    const chance=krakenRareChance(rating);
    assert.ok(chance>prior && (rating===1301 || chance-prior<=.005000001));
    prior=chance;
  }
});

test('malformed profile inputs and invalid random samples fail closed', () => {
  for (const rating of ['1300', 1300.5, Number.MAX_SAFE_INTEGER + 1, -1, NaN, Infinity, null, undefined]) {
    assert.throws(() => chooseKrakenEncounter({ rating, seen: false }, unused), RangeError);
  }
  for (const seen of [undefined, null, 'true', 0, 1]) {
    assert.throws(() => chooseKrakenEncounter({ rating: 1300, seen }, unused), TypeError);
  }
  assert.throws(() => chooseKrakenEncounter(null), TypeError);
  assert.throws(() => chooseKrakenEncounter({ rating: 1301, seen: true }, 0.01), TypeError);
  for (const invalid of ['0.01', NaN, Infinity, -1, 1]) {
    assert.throws(() => chooseKrakenEncounter({ rating: 1301, seen: true }, () => invalid), RangeError);
  }
});

test('Crimson becomes its own guaranteed tier at 1500; a missed red roll never falls back to a normal boss',()=>{
  assert.deepEqual(chooseRatedKrakenVariant({rating:1499,seen:false},unused),{encounter:'first',crimson:false});
  for(const [rating,prob] of [[1499,0],[1500,.1],[1501,.1],[1550,.25],[1575,.2625],[1600,.275],[1650,.30],[4000,.30]]) {
    assert.equal(crimsonKrakenRareChance(rating),prob);
    if(!prob) continue;
    assert.equal(chooseKrakenEncounter({rating,seen:false},unused),null);
    assert.deepEqual(chooseRatedKrakenVariant({rating,seen:false},unused),{encounter:'first',crimson:true});
    assert.deepEqual(chooseRatedKrakenVariant({rating,seen:true},()=>prob-1e-8),{encounter:'rare',crimson:true});
    assert.equal(chooseRatedKrakenVariant({rating,seen:true},()=>prob),null);
  }
  for(let r=1501;r<1650;r++) assert.ok(crimsonKrakenRareChance(r)<crimsonKrakenRareChance(r+1));
});
