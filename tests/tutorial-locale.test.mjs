import assert from 'node:assert/strict';
import test from 'node:test';
import { setTableLanguage } from '../public/js/kingdomTable/tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
import { CHAPTERS, perform, startChapter, tutorialNames } from '../public/js/kingdomTable/tutorialScript.js';
import { tutorialPageUrl, tutorialText } from '../public/js/kingdomTable/tutorialLocale.js';
import { quickAction, quickOutcome } from '../public/js/kingdomTable/tutorialQuickCopy.js';

test('all authored tutorial chapter and step text has distinct English copy', () => {
    for (const chapter of CHAPTERS) {
        for (const text of [chapter.title, chapter.intro, chapter.outro, ...chapter.steps.flatMap(s => [s.before, s.after])].filter(Boolean)) {
            assert.equal(tutorialText(text, 'ja'), text);
            assert.notEqual(tutorialText(text, 'en'), text, `Missing English for ${text}`);
            assert.doesNotMatch(tutorialText(text, 'en'), /[\u3040-\u30ff\u3400-\u9fff]/u);
        }
    }
    assert.deepEqual(tutorialNames('en'), ['You', 'Kai', 'Mina']);
    assert.deepEqual(tutorialNames('ja'), ['あなた', 'カイ', 'ミナ']);
});

test('tutorial taps and errors follow the selected language', () => {
    setTableLanguage('en');
    assert.equal(quickAction('pass', 0, 0, ''), 'Tap Pass');
    assert.equal(quickAction('play', 4, 4, 'コール'), 'Tap Call');
    assert.equal(quickOutcome('majors', 3), 'Kai passed.');
    assert.equal(perform(startChapter(0), { seat: 0, type: 'play', ids: [] }).reason, 'Select all the glowing cards and no others.');
    setTableLanguage('ja');
    assert.equal(quickAction('pass', 0, 0, ''), '「パス」をタップ');
    assert.equal(quickOutcome('majors', 3), 'カイがパス');
    setTableLanguage('auto');
});

test('tutorial links carry an explicit language only across same-origin pages', () => {
    const from = 'https://example.com/tabletop-v65/tarot-kingdom-tutorial.html?lang=en';
    assert.equal(tutorialPageUrl('/tarot-kingdom-table.html?tutorial=3#x', from), '/tarot-kingdom-table.html?tutorial=3&lang=en#x');
    assert.equal(tutorialPageUrl('tarot-kingdom-table-rules.html', from), '/tabletop-v65/tarot-kingdom-table-rules.html?lang=en');
    assert.equal(tutorialPageUrl('https://elsewhere.example', from), 'https://elsewhere.example');
    assert.equal(tutorialPageUrl('/tarot-kingdom-table.html', from.replace('en', 'auto')), '/tarot-kingdom-table.html');
});
