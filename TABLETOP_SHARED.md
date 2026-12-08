# Tarot Kingdom shared tabletop

TROY is the authoring source for the shared board stylesheet, rules, rules book
and the platform-neutral modules and assets named by the tabletop manifest.
The Sites copies are installed build inputs, not a second place to maintain the
same implementation.

1. From the TROY repository, use its tabletop export script to stage a checked
   copy of the manifest and the exact published-input files.
2. In this Sites repository, run
   `node scripts/sync-tabletop-core.cjs --apply <stage directory>`.
   The installer verifies every staged byte first and refuses to overwrite
   unrelated files, host adapters or unrecognized local edits.
3. Run `node scripts/sync-tabletop-core.cjs --verify`,
   `node scripts/verify-tabletop-parity.cjs <TROY checkout>`, and the Sites tests.

The static HTML entry selects its host: Sites uses the existing Sites room
connector; TROY uses its local table connector. Entry markers and URLs are not
authentication. LINE linking, session and authorization checks, rating storage,
room transport, music and records remain in their corresponding host modules.
A shared rules change still runs through the existing Sites server validation.

V3 adds the canonical rule-prop renderer and material/suit-to-foley mapping. Sites owns the live event and visibility gates and its audio mixer; TROY owns its local event and mixer adapters.

## App rulebook and tournament QR
The public Sites app's Japanese rulebook, `public/tarot-kingdom-table-rules.html`,
is the public copy to edit. Follow the current Sites engine for gameplay behavior.
The seven bodies tagged `data-shared-rule` also feed the tournament rulebook.
The tournament template owns only physical setup; web-specific UI instructions
are not tournament rules. Edit the English translation in
`public/js/kingdomTable/ruleDocumentEnglish.js` when Japanese text changes.

After a rulebook edit, run `npm run rules:sync` and `npm test`. The build refuses
a stale export. When approved for release, publish the Sites app and copy the
generated `exports/tarot-kingdom-real.html` to `public/tarot-kingdom-real.html`
in TROY's Render repository. Do not edit that generated page separately.
The existing QR destination and its chapter links stay the same. No network
request or JavaScript is needed to load the shared rules from the QR page.
