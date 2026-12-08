const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const lock = path.join(__dirname, 'tabletop-shared.lock.json');
const blocked = new Set(['ui.js', 'online.js', 'localTable.js', 'sfx.js', 'bgm.js', 'tavernMenu.js', 'roleRecords.js', 'ratingLeaderboard.js']);
const safe = input => /^public\/(?:js\/kingdomTable\/[\w-]+\.(?:js|json)|css\/(?:tarot-common-board|kt-live-tutorial)\.css|assets\/tarot-kingdom-table\/(?:ability-fonts-v1\/(?:Almendra-Bold-latin\.woff2|Almendra-OFL\.txt)|tavern-v1\/chips\.webp|(?:rule-props|rule-prop-foley-v1|role-ship-v1)\/[\w-]+\.(?:webp|mp3|txt|json)))$/.test(input)
    && !blocked.has(path.posix.basename(input));
const isText = input => /\.(?:css|js|json|txt)$/.test(input);
const sha = buffer => createHash('sha256').update(buffer).digest('hex');
const lf = bytes => Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');

function manifest(file) {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(parsed.schema, 1, 'Unsupported tabletop manifest schema');
    assert.equal(parsed.source, 'TROY', 'TROY is the canonical tabletop source');
    assert.ok(Array.isArray(parsed.files) && parsed.files.length > 0, 'Manifest is empty');
    const seen = new Set();
    for (const e of parsed.files) {
        assert.ok(safe(e.sites), 'Shared manifest must not touch host adapters: ' + e.sites);
        assert.ok(!seen.has(e.sites), 'Duplicate manifest destination: ' + e.sites);
        assert.match(e.sha256, /^[0-9a-f]{64}$/);
        assert.ok(Number.isSafeInteger(e.size) && e.size > 0, 'Invalid shared file size');
        seen.add(e.sites);
    }
    return parsed;
}

function bytes(base, e) {
    const file = path.resolve(base, e.sites);
    const value = fs.readFileSync(file);
    assert.equal(value.byteLength, e.size, 'Shared file size drift: ' + e.sites);
    assert.equal(sha(value), e.sha256, 'Shared file checksum drift: ' + e.sites);
    return value;
}

const [option, stageDir] = process.argv.slice(2);
if (option === '--verify') {
    const current = manifest(lock);
    for (const e of current.files) bytes(root, e);
    console.log('Verified ' + current.files.length + ' shared tabletop files against TROY manifest.');
} else if (option === '--apply' && stageDir) {
    const stage = path.resolve(stageDir);
    const next = manifest(path.join(stage, 'tabletop-shared-manifest.json'));
    const prior = fs.existsSync(lock) ? manifest(lock) : null;
    const priorHashes = new Map(prior?.files.map(e => [e.sites, e.sha256]) ?? []);
    const plan = next.files.map(e => {
        const target = path.join(root, e.sites);
        const source = bytes(stage, e);
        if (fs.existsSync(target)) {
            const value = fs.readFileSync(target);
            const installed = sha(isText(e.sites) ? lf(value) : value);
            assert.ok(installed === e.sha256 || installed === priorHashes.get(e.sites),
                'Refusing to overwrite a local tabletop edit: ' + e.sites);
        }
        return [target, source];
    });
    for (const [target, source] of plan) {
        fs.mkdirSync(path.dirname(target), { recursive:true });
        fs.writeFileSync(target, source);
    }
    fs.writeFileSync(lock, JSON.stringify(next, null, 2) + '\n');
    for (const e of next.files) bytes(root, e);
    console.log('Installed and verified ' + next.files.length + ' TROY tabletop files.');
} else {
    console.error('Usage: node scripts/sync-tabletop-core.cjs --verify | --apply <TROY stage directory>');
    process.exitCode = 2;
}
