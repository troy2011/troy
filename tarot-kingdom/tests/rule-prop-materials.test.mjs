import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { rulePropSoundBase, rulePropSounds, rulePropSoundKey, rulePropSuits } from '../public/js/kingdomTable/rulePropMaterials.js';

test('shared prop cues resolve to the six physically shipped samples', () => {
  const cueKeys = [
    rulePropSoundKey('cut'), rulePropSoundKey('back'),
    ...['coin', 'sword', 'wand', 'cup'].map(suit => rulePropSoundKey('lock', suit))
  ];
  assert.deepEqual(new Set(cueKeys), new Set(rulePropSounds));
  for (const cue of cueKeys) assert.ok(existsSync(new URL(cue + '.mp3', rulePropSoundBase)), cue);
});

test('a lock cue selects the first actual bound suit, without inventing a default', () => {
  assert.deepEqual(rulePropSuits(['invalid', 'cup', 'cup', 'wand']), ['cup', 'wand']);
  assert.equal(rulePropSoundKey('lock', ['invalid', 'cup', 'cup', 'wand']), 'mug-cup');
  assert.equal(rulePropSoundKey('lock', []), '');
  assert.equal(rulePropSoundKey('unknown', 'coin'), '');
});
