const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

// This is an allowlist, not a directory mirror. Keep host auth, realtime
// transport, menu, storage, music, and every unreviewed dependency out of it.
const troyPrefix = 'public/tabletop-v65/';
const sitesPrefix = 'public/';
const entries = [
    "js/kingdomTable/abilityNames.js",
    "js/kingdomTable/ai.js",
    "js/kingdomTable/cardAbility.js",
    "js/kingdomTable/cardAbilityEnglish.js",
    "js/kingdomTable/cheerPlan.js",
    "js/kingdomTable/choiceFocus.js",
    "js/kingdomTable/effects.js",
    "js/kingdomTable/handInspect.js",
    "js/kingdomTable/handOrder.js",
    "js/kingdomTable/match.js",
    "js/kingdomTable/rating.js",
    "js/kingdomTable/roleAccents.js",
    "js/kingdomTable/roleCinematic.js",
    "js/kingdomTable/roleJuicePlan.js",
    "js/kingdomTable/roleJuiceSound.js",
    "js/kingdomTable/roleShip.js",
    "js/kingdomTable/roleRecordKey.js",
    "js/kingdomTable/rules.js",
    "js/kingdomTable/rulesBook.js",
    "js/kingdomTable/audioCreditsLocale.js",
    "js/kingdomTable/ruleDocumentEnglish.js",
    "js/kingdomTable/ruleDocumentLocale.js",
    "js/kingdomTable/ruleProps.js",
    "js/kingdomTable/rulePropMaterials.js",
    "js/kingdomTable/selectedCardEffect.js",
    "js/kingdomTable/sfxReal.js",
    "js/kingdomTable/tableFeedback.js",
    "js/kingdomTable/tableHost.js",
    "js/kingdomTable/tableLocale.js",
    "js/kingdomTable/tableEnglish.js",
    "js/kingdomTable/tavernTutorial.js",
    "js/kingdomTable/turnOrder.js",
    "js/kingdomTable/tutorialLocale.js",
    "js/kingdomTable/tutorialMode.js",
    "js/kingdomTable/tutorialPicker.js",
    "js/kingdomTable/tutorialQuickCopy.js",
    "js/kingdomTable/tutorialScript.js",
    "js/kingdomTable/package.json",
    "css/tarot-common-board.css",
    "css/kt-live-tutorial.css",
    "assets/tarot-kingdom-table/tavern-v1/chips.webp",
    "assets/tarot-kingdom-table/rule-props/hourglass-reference-shadow.webp",
    "assets/tarot-kingdom-table/rule-props/whisky-spill-shadow.webp",
    "assets/tarot-kingdom-table/rule-props/whisky-bottle-back.webp",
    "assets/tarot-kingdom-table/rule-props/knife-reference-shadow.webp",
    "assets/tarot-kingdom-table/rule-props/tankard-coin-shadow.webp",
    "assets/tarot-kingdom-table/rule-props/tankard-cup-shadow.webp",
    "assets/tarot-kingdom-table/rule-props/tankard-shadow.webp",
    "assets/tarot-kingdom-table/rule-props/tankard-sword-shadow.webp",
    "assets/tarot-kingdom-table/rule-props/tankard-wand-shadow.webp",
    "assets/tarot-kingdom-table/role-ship-v1/straight-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/straight-call-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/fire-flush-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/water-flush-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/wind-flush-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/earth-flush-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/full-house-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/full-house-call-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/four-card-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/four-card-call-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/elemental-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/elemental-call-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/world-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/world-call-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/five-card-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/five-card-call-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/straight-flush-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/straight-flush-call-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/royal-straight-flush-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/royal-straight-flush-call-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/straight-title.webp",
    "assets/tarot-kingdom-table/role-ship-v1/water-flush-title.webp",
    "assets/tarot-kingdom-table/role-ship-v1/full-house-title.webp",
    "assets/tarot-kingdom-table/role-ship-v1/four-card-title.webp",
    "assets/tarot-kingdom-table/role-ship-v1/elemental-title.webp",
    "assets/tarot-kingdom-table/role-ship-v1/high-elemental-title.webp",
    "assets/tarot-kingdom-table/role-ship-v1/world-title.webp",
    "assets/tarot-kingdom-table/role-ship-v1/five-card-title.webp",
    "assets/tarot-kingdom-table/role-ship-v1/straight-flush-title.webp",
    "assets/tarot-kingdom-table/role-ship-v1/royal-straight-flush-title.webp",
    "assets/tarot-kingdom-table/role-ship-v1/foam-pass-slow.mp3",
    "assets/tarot-kingdom-table/role-ship-v1/CREDITS.txt",
    "assets/tarot-kingdom-table/rule-prop-foley-v1/hourglass.mp3",
    "assets/tarot-kingdom-table/rule-prop-foley-v1/whisky-bottle.mp3",
    "assets/tarot-kingdom-table/rule-prop-foley-v1/knife.mp3",
    "assets/tarot-kingdom-table/rule-prop-foley-v1/mug-coin.mp3",
    "assets/tarot-kingdom-table/rule-prop-foley-v1/mug-cup.mp3",
    "assets/tarot-kingdom-table/rule-prop-foley-v1/mug-sword.mp3",
    "assets/tarot-kingdom-table/rule-prop-foley-v1/mug-wand.mp3",
    "assets/tarot-kingdom-table/rule-prop-foley-v1/CREDITS.txt",
    "assets/tarot-kingdom-table/rule-prop-foley-v1/tracks.json",
    "js/kingdomTable/shipMuzzles.js",
    "js/kingdomTable/shipScale.js",
    "assets/tarot-kingdom-table/ability-fonts-v1/Almendra-Bold-latin.woff2",
    "assets/tarot-kingdom-table/ability-fonts-v1/Almendra-OFL.txt",
    "assets/tarot-kingdom-table/role-ship-v1/adventure-galley-fresh-v2-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/bounty-canvas-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/constitution-canvas-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/galera-real-fresh-v2-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/mary-celeste-new-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/nameless-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/oseberg-fresh-v2-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/ranger-weathered-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/vasa-fresh-v2-ship.webp",
    "assets/tarot-kingdom-table/role-ship-v1/victoria-offset-sails-ship.webp",
    "js/kingdomTable/christmasPrizes.js",
    "js/kingdomTable/shipCannonPlan.js",
    "js/kingdomTable/clearSalvo.js",
    "js/kingdomTable/shipFlagLayout.js",
    "js/kingdomTable/rangerFlushLayout.js",
    "js/kingdomTable/raidFishCues.js",
    "assets/tarot-kingdom-table/ability-fonts-v1/TroyTableJP-Bold.otf",
    "assets/tarot-kingdom-table/role-ship-v1/role-ocean-backdrop-v1.webp"
];
const files = entries.map(name => ({ troy: troyPrefix + name, sites: sitesPrefix + name }));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const source = path.resolve(__dirname, '..');

function manifest() {
    const entries = files.map(spec => {
        const bytes = fs.readFileSync(path.join(source, spec.troy));
        if (/\.(js|css|json|txt)$/.test(spec.troy) && bytes.toString('utf8').includes('\r\n')) {
            throw Error('Shared text must use LF: ' + spec.troy);
        }
        return { ...spec, bytes, sha256: digest(bytes) };
    });
    const closure = new Set(entries.map(entry => entry.troy));
    for (const { troy, bytes } of entries.filter(e => e.troy.endsWith('.js') || e.troy.endsWith('.css'))) {
        // Static ESM imports and stylesheet URLs, not dynamically chosen runtime assets.
        const pattern = troy.endsWith('.js')
            ? /^(?:import|export)\b[^\n]*?\bfrom\s*['"]([^'"]+)['"]/gm
            : /url\(['"]?([^'")]+)['"]?\)/g;
        for (const [, specifier] of bytes.toString('utf8').matchAll(pattern)) {
            if (!specifier.startsWith('.')) continue;
            const target = path.posix.normalize(path.posix.join(path.posix.dirname(troy), specifier.split(/[?#]/)[0]));
            if (!closure.has(target)) throw Error('Unpackaged static dependency: ' + troy + ' -> ' + target);
        }
    }
    return entries;
}

function verify(sitesRoot, entries) {
    const mismatch = [];
    for (const item of entries) {
        const absolute = path.join(sitesRoot, item.sites);
        if (!fs.existsSync(absolute)) mismatch.push('MISSING ' + item.sites);
        else if (digest(fs.readFileSync(absolute)) !== item.sha256) mismatch.push('DIFF    ' + item.sites);
    }
    if (mismatch.length) throw Error(mismatch.join('\n'));
    console.log('Tabletop shared renderer/rules subset: ' + entries.length + ' files match byte-for-byte.');
}

function exportBundle(destination, entries) {
    // A new external staging directory only. No user checkout is ever modified
    // and no existing destination file can be overwritten by this command.
    const target = path.resolve(destination);
    const within = path.relative(source, target);
    if (!within || (!within.startsWith('..' + path.sep) && !path.isAbsolute(within))) {
        throw Error('Export outside the source checkout to a new staging directory.');
    }
    fs.mkdirSync(target);
    for (const item of entries) {
        const name = path.join(target, item.sites);
        fs.mkdirSync(path.dirname(name), { recursive: true });
        fs.writeFileSync(name, item.bytes, { flag: 'wx' });
    }
    const sha = entries.map(({troy,sites,sha256,bytes}) => ({troy,sites,sha256,size:bytes.length}));
    fs.writeFileSync(path.join(target, 'tabletop-shared-manifest.json'),
        JSON.stringify({ schema: 1, source: 'TROY', files: sha }, null, 2) + '\n', {flag:'wx'});
    console.log('Staged ' + entries.length + ' verified shared files.');
}

try {
    const [action, target, ...extras] = process.argv.slice(2);
    if (extras.length || !target || !['--verify-sites','--export-sites'].includes(action)) {
        throw Error('Usage: node scripts/tabletop-shared.cjs [--verify-sites <checkout> | --export-sites <new staging dir>]');
    }
    const entries = manifest();
    if (action === '--verify-sites') verify(path.resolve(target), entries);
    else exportBundle(target, entries);
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
