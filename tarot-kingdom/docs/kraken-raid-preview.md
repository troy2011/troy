# Kraken raid preview

## Current competitive preview
- A community raid lasts **seven days from opening**, independent of the 2–5 minute continuous approach budget of each voyage and of daily JST lantern refills. Every ten durable ordinary Kraken wins unlock one raid, queued behind an active campaign. Crimson wins don't count. Only a display name captured on the actual milestone win appears on the entrance.
- A deadline loss applies the wrecked harbor for one day, rebuilding for the next two, then restores the original artwork. Recovery advances automatically; opening a new raid does not end or block it. Normal matches, stored rewards and navigation stay intact.
- `KRAKEN_RAID_PREVIEW=1` enables the feature in an isolated preview. Leave it off on the existing production site during tests. `KRAKEN_RAID_ENTRY_PAUSED=1` independently pauses creation of new voyages while letting already-open crews finish and reconnect; it never pauses normal tables. Verify this switch before a release. This is not a destructive ledger reset.
- Raw ship multipliers are private, capped internally at 200%. Small integer variation affects both the live damage number and the ledger. Test end-to-end on a separate database; do not transfer fixture damage, names, oil or wallets.
- The competitive rules are described in the in-game guide. The material below is historical development history, not the authoritative current release specification.

## Historical trial notes
- Disabled by default. Use `KRAKEN_RAID_PREVIEW=1` only on a local build or an isolated preview with its own database. Apply all D1 migrations locally first, including 0015 and 0016. Do not set this flag in the existing live environment for trial runs.
- Open the tabletop homepage and choose クラーケン襲来. The normal Kraken/Crimson encounters and rated matches are unchanged.
- One shared boss on the Japan calendar day, one saved four-seat match per profile. Sail solo against three arms, or invite up to three people through the waiting room link. With two or three humans, the arms fill the unused seats; with four, the boss remains in the scenery and all seats are human. No daily entry is used until a match actually starts. Every person uses the same damage ranking, and only the firing player earns that strike. Leaving to the tavern does not consume a second attempt on resume. No fresh entry after defeat; matches already underway can still place their damage on the same day's ranking until midnight JST. Previous-day data is retained. The standings count the full credited strike, including any overkill.
- Normal one- to three-card plays deal 1 base damage when they take the field, including an eight-cut that actually clears the field. A five-card play or Call deals 3 base damage immediately, even if beaten. It does not fire again on clear. No damage from CPU arms, opening cards, or chip settlement. Overkill still counts in the ranking.
- Each ship's locked multiplier (100%–110%) is applied once to cumulative base damage, rounded down, so bonuses eventually appear even with small integer hits. Attack credit and the visible event are persisted atomically with the accepted room revision. Normal game chip settlement still ends the match but never adds raid damage. HP 3,000 is a trial placeholder and must be retuned for the new damage scale before release.
- Global defeat does not grant a separate participation reward. The preview pays only completed voyage event rewards and any jackpot. Select final boss HP before public release.
- No rating, normal achievements or regular encounter counters are awarded through the raid. Do not merge local preview fixtures or storage into production.
- Cannon contact shakes the painted creature only. The hull size used for the gun sound and the charge of each individual shot determine its travel, settle time, and smoke. A light gun gives a quick tremor; a flagship rocks harder and settles more slowly. Every recorded barrage accent still lands, without restarting an animation or awarding extra HP loss. Reduced motion disables the visual hit.
- The registered foreground sea softly breaks up the cropped edge of the painted Kraken. A low ambient wash follows its breathing. Each shell drives foam along the contact and, for a heavier gun, pushes two broken crests out onto visible water below the nameplates. No HUD movement, idle flashing or reduced-motion spray.

- Raid presentation: the original ocean texture softly overlaps the creature and slowly laps at its submerged edge. Cannon contact now gives a short, ship-weighted camera shake to the scene/table and effects together, not a separate creature jitter. Reduced-motion disables the shake and water lap; no damage rule changed.

- Current appearance supersedes the splash and water-lap previews: only the original Kraken illustration slowly rises and sinks behind a stationary, feathered ocean foreground. No added whitecaps. Cannon contact still shakes the whole view briefly.

- The two original pupils now drift together, pausing between glances. The painted face, sea mask and placement are unchanged. Reduced-motion freezes both the body and gaze.

- Historical prototype (superseded): raid voyage up to five actual rounds, including dealer repeats. If nobody runs out of chips earlier, the fifth settlement ends the voyage and keeps the contribution to shared boss HP. Round changes gradually scale only the original Kraken (87%, 93.5%, 100%, 106.5%, 113% of the approved normal size) around its fixed lower anchor. The tentative tentacle counter has been removed. Ordinary matches retain their original limits.

- The approach no longer pins the contact line. The Kraken and its feathered overlap with the ocean travel together while the deck and painted ocean both stay registered. The animated ship, flag, and guns move down with each stage only within the safe water/field-card gap. No extra foam or counterattack.

- Raid-only rule markers: a small mackerel and suit-colored accent for a lock, and a Kraken arm for reversed ranks. The shared Double Grog cue, card rules, and non-raid visuals are unchanged.

- Raid-only live cues replace the temporary static nautical props: fish match the lock's suits and jump once; a school forms a left-pointing arrow while ranks are reversed; a shark tail winds up and strikes on the light 8-cut. In reduced motion, the lock/reversal markers remain still. The common cut/lock/back logic, Double Grog, and damage ledger are unchanged.

- The 8-cut now erupts vertically from under the actual field card using a shark dorsal fin, not a tail. The buildup can draw a shared surprise lunge. A human minor 8-cut stops only this extra approach and returns the boss to that round's regular distance. Missing the cue does not change HP, turn rights, or rewards.

- Eight raid events: approach, cross-current, private shoal, closed eye, ship bell, floating coins, deck lights and still sea. No departure lottery. A human pair adds 1, a triple or a five-card role adds 2; actual card effects add 1 (max 3 per move). Passes, draws, declined choices and CPU actions do not feed the player's buildup. At 2/3/4/5, the event chance is 10%/23%/45%/100%; misses preserve buildup. Earned buildup is retained while responding, but only one normal forecast is active, and the triggering move never solves the cue. A private shoal needs at least one active human with five cards or fewer, and only that captain sees and hears the signal.
- The enemy has a separate buildup. Shared active clock time builds its pressure in every mode; actual effective plays by CPU arms accelerate it in solo or mixed crews. There are at most two enemy bursts per voyage, with an early floor and a gap between bursts. An enemy burst never displaces a live normal forecast; it opens an approach (or a cross-current when the last forecast was an approach). CPU arms cannot activate the player buildup, fulfill a response, or win a jackpot.
- The normal reward accumulates across all successfully answered forecasts (20 partial, 50 great; an upgrade adds 30), capped at 150 per voyage. Two different great responses qualify for one rare chance at the jackpot forecast (preview 12% of qualifying voyages, not 4% of all voyages). Before the next deal ends, make both a five-card role (stealing to form one counts) and one real 8-cut, 11-back or lock, in either order, on distinct human actions. Marks remain after a deal changes; a voyage end still stops the opportunity. A won jackpot adds a separately displayed test amount of 300 above the normal cap; oil-out gets neither. Genuine settlement is atomic and repeat-proof.
- The accepted card starts with its usual foley unless the authoritative move raised the omen or revealed a forecast. Distinct short hull resonances announce rising/high, the cue, or JP; the weakest resonance is slightly late. The private shoal's sound is removed from every other viewer's event stream. A new normal event is already playable during its unlabelled first cue. The next eligible accepted play/pass unveils the instructions if the crew has not solved it; a private cue waits for its owner to act. A correct early answer earns the same reward, marked as early. The card controls never wait for a cue. A separate visual change keeps muted gameplay readable.
- Full notices lead with the action, not the animation. On narrow screens, the 17–21px, action-first commentary stays below the field and the longer details (or a simultaneous JP objective) use the bottom guidance strip. Invalid-move reasons and meaningful card effects still take precedence there. The private fish remains visible and announced only to its captain; the audio-accessible hint describes what that person would see, not how to solve it.
- Still sea quietly lowers the existing BGM to 82% and restores it on resolution, without stopping, changing position, or restarting the loop. Sea ambience and effects remain independent.
- The shark dorsal sprite now stays at a fixed position during its impact; a torn edge and short fragments make the cut visible while preserving the card number.
- Historical prototype (superseded): any crew size uses the same eight-minute thinking clock. CPU decisions, between-round waits and bounded animation windows do not consume it. Boss scale and sea overlap advance continuously with remaining time, not with deal count. The fifth deal is still the secondary cap. At zero, the ship retreats without a normal result and keeps damage and any earned event reward.

- The shared clock is presented as distance to the Kraken (480 m to 0 m in the trial); an extra surge closes 80 m, a partial cannon response halves that extra approach, and an eligible 8-cut clears it. Actual timeout and rewards still come from the server clock.
- A shoal forecast now nominates one human ship only. That captain alone receives the private card-suit cue and sees a fish land on their foreground deck. Other players receive no cue in their rendered state or API response. Any human can still perform the response after speaking with the captain, and the final voyage reward still applies equally to the crew.

### Community appearance trigger
- A new shared boss is available each time all players reach another 10 recorded normal Kraken wins (10, 20, etc.). A real first-place result contributes once; Crimson encounters, this raid, defeats, and unfinished or forfeited games do not count. Known past ordinary receipts count. If another boss is active, the next milestone waits instead of replacing it.
- Each boss has a 24-hour window after opening. The milestone key, not the calendar day, scopes attempts, totals, and rankings. When the current boss is repelled or expires, the next queued milestone opens upon the next raid check; midnight alone does not spawn a boss. Each account may take additional voyages if it still has oil.
- Public flags default off. For evaluation, use an isolated database and seed normal receipts; never mutate the live win counter to try the feature.

The timed raid no longer ends at five deals and uses a shared action clock capped at four minutes, or the departing crew’s total remaining oil if less. The shared approach clock and chip exhaustion remain the end conditions for an individual voyage.

The 8-cut uses the normal knife marker lifecycle with an alternate, painted fin-and-paper-rupture sprite. The 11-back uses left-facing shadows that enter from the right and stop in arrow formation. The suit-lock marker jumps and settles on the field card.

### Lantern oil and repeat voyages

- One 360 mL allowance per account per Japan calendar day (shared across bosses), burning
  1 mL per second only while that player can act. Rejoin an active voyage; carry
  unused oil between finished voyages on the same day. Midnight refills the next departure, not a voyage already in progress, and never changes boss HP or ranking. No oil while waiting on allies, CPU or
  presentation grace. Voyage ceiling is the smaller of 4 minutes and crew oil
  on entry; solo simply uses their oil. The shared HUD stays a distance display. The on-table lantern gauge keeps its center, with a marked halfway point and no redundant digits. Exact mL remains in the lobby and accessible label.
- Oil at zero: departing viewer alone fades to dark and sees a clear exit.
  Keep seat/table cardinality fixed; automatically pass, hand off an empty
  lead and decline optional choices, without the CPU trying to win for them.
  Remaining crew keep playing; departed players earn no encounter rewards.
  Already-fired cannon damage remains historical contribution for boss HP.
- Keep all this off production. Validate one account cannot have simultaneous
  voyages and treasury settlements cannot be credited twice.

### The fate of the kingdom
- One campaign spans all ships. Reaching 0 boss HP before its real deadline ends the campaign for every table, including rooms waiting to launch. The campaign's victory time is recorded with the winning cannon shot, so retries cannot land another shot or pay twice.
- At the deadline with HP remaining, the kingdom falls. The harbor goes dark and this campaign stops accepting voyages. A ship's own four-minute return, exhausting one captain's oil, or an ordinary round ending does **not** destroy the kingdom.
- An interrupted voyage at the campaign deadline earns no unsettled reward. Earlier payouts, avatars, standings and ordinary play remain intact. A new milestone starts a separate campaign.
