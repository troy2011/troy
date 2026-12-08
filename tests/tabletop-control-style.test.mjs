import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const read = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8');
const html = read('tarot-kingdom-table.html');
const files = [...html.matchAll(/href=['"](css\/[^'"?]+\.css)(?:\?[^'"]*)?['"]/g)].map(([,name]) => name);
const owner = 'css/tarot-kingdom-table-victory-v1.css';
const board = 'css/tarot-common-board.css';
const legacy = /kt-button-(?:draw|pass|play)\b|--kt-button-(?:top|bottom)\b|kt-last-card-flag\b/;
const buttons = /\.(?:kt-(?:table-action(?:-primary)?|arrange-action|button(?:-main)?))\b(?![-\w])|#kt(?:Draw|Pass|Play|Actions|ArrangeActions)\b/;
const buttonPaintSelectors = new Set([
    ':is(.kt-button,.kt-arrange-action)',
    '.kt-button-main:not(:disabled,[aria-disabled="true"],[data-invalid])',
    ':is(.kt-button,.kt-arrange-action):is(:disabled,[aria-disabled="true"])',
    ':is(.kt-button,.kt-arrange-action):not(:disabled,[aria-disabled="true"]):active',
    ':is(.kt-button,.kt-arrange-action):not(:disabled,[aria-disabled="true"]):hover',
    '#ktActions', '.kt-table-action', '.kt-table-action + .kt-table-action',
    '.kt-table-action::before', '.kt-table-action-primary', '.kt-table-action-primary::after', '#ktPass:not(:disabled)',
    '.kt-table-action-primary:is(:disabled,[data-invalid])', '.kt-table-action:disabled',
    '.kt-table-action[data-invalid]', '.kt-table-action:not(:disabled):active',
    '.kt-table-action:not(:disabled):hover',
]);
const paint = /(?:^|;)\s*(?:background(?:-[\w-]+)?|border(?:-[\w-]+)?|box-shadow|color|text-shadow|filter)\s*:/m;
const duplicated = /!important|\blinear-gradient\b|\bborder\s*:[^;]*\bdouble\b/;
// Whitespace and comments don't affect this scan. CSS brace blocks in @media are
// scanned individually, so moving a paint workaround into a media query won't evade it.
const styleRules = css => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
test('obsolete tabletop control hooks do not ship, and main actions do not inherit generic skins', () => {
    assert.doesNotMatch(html + read('js/kingdomTable/ui.js'), legacy);
    for (const [id,primary] of [['ktDraw',false],['ktPass',false],['ktPlay',true]]) {
        const tag = html.match(new RegExp('<button[^>]+id="' + id + '"[^>]*>'))?.[0];
        assert.ok(tag,id);
        assert.match(tag, new RegExp('class="kt-table-action'+(primary?' kt-table-action-primary':'')+'"'),id);
    }
    assert.match(html, /id="ktActions"[\s\S]*?id="ktDraw"[\s\S]*?id="ktPass"[\s\S]*?id="ktPlay"/);
    assert.match(read(owner), /action-gilded-walnut-v1\.webp/);
    assert.match(read(owner), /action-gilded-red-v1\.webp/);
    assert.doesNotMatch(read(owner), /action-sail-red\.svg|action-dock-red-sail\.svg/);
    assert.equal(files.filter(name=>name===owner).length,1);
    assert.equal(files.filter(name=>name===board).length,1);
    assert.match(read('js/kingdomTable/ui.js'), /el\('span', 'kt-seat-doubloons'/);
});
test('one matte paint owner; contexts may size or place buttons but cannot repaint them', () => {
    const bases = new Map([["#ktActions",0],[".kt-table-action",0],[":is(.kt-button,.kt-arrange-action)",0]]);
    for (const name of files) {
        const content=read(name);
        assert.doesNotMatch(content,legacy,name);
        for (const [,selector,rule] of styleRules(content)) {
            const sel=selector.trim();
            if (bases.has(sel)) bases.set(sel,bases.get(sel)+1);
            const cleaned=sel.replace(/:not\(\.kt-button\)/g,'');
            if (buttons.test(cleaned) && paint.test(rule)) {
                assert.equal(name,owner,'Move control paint to the owner: '+name+' '+sel);
                assert.ok(buttonPaintSelectors.has(sel),'Unexpected standard button repaint: '+sel);
                assert.doesNotMatch(rule,duplicated,sel);
            }
            if (/\.kt-han-pill(?:-big)?\b/.test(sel) && paint.test(rule)) {
                assert.equal(name,owner,'Result score must not be repainted by the ledger: '+name);
                assert.doesNotMatch(rule,/background|border-radius|!important/);
            }
            if (/\.(?:kt-seat-doubloons|kt-badge-dealer|kt-grave-button)\b|#ktGrave\b/.test(sel) && paint.test(rule)) {
                assert.equal(name,board,'Move control paint to the shared board: '+name+' '+sel);
                assert.doesNotMatch(rule, /!important/, sel);
            }
        }
    }
    for (const [sel,count] of bases) assert.equal(count,1,'Exactly one base rule: '+sel);
    assert.doesNotMatch(read('css/tarot-tavern-preview.css'),/\.kt-settings-account-actions > button\s*\{[^}]*\bbackground\s*:/,'Settings account actions inherit the bar-link paint without repainting it.');
});
