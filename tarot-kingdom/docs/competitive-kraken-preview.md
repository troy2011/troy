# Competitive Kraken preview

New raids use the competitive model only behind the existing raid preview gate. Previously saved voyages keep their existing model. Do not publish from this branch.

- Human plays build the same encounter chance. CPU play never contributes, responds or earns points. Active cues survive a first human decision; ordinary card rules still decide whether an effect actually takes place. Winning before expiry does not create a penalty.
- The round pot receives 5 points per Major Arcana played from hand and 20 for weather counters. The round winner alone banks it. If a CPU wins, nobody collects. Up to 150 normal points per person per sortie. New sorties pool the surviving human banks at return and pay a quarter of that base per eligible sailor, with whole-point rounding. JP remains personal.
- Wave: real 5 skip counters; failure deducts 6 mL. Rush: real 8 cut or a human five-card salvo cancels it; failure advances shared distance by 8 seconds. A normal 8 cut grants 3 seconds (6 against a charge). Five-card salvos grant 5–12 seconds by hand strength (9–16 against a charge) and add to any unspent pause. Oil continues to burn on playable turns during both kinds of holds. Ordinary animation grace still pauses both oil and distance separately. Undertow: a real 11 reversal in either direction counters; failure clears only this unbanked round pot.
- The fish is private to one live captain with five or fewer cards. A human lock recovers 6 mL; a lock of the displayed color recovers 12 mL. It can only recover oil already spent on that sortie and never revives a departed seat. The selected color never reads private hands; it follows the visible lead card if it has a single ordinary suit, otherwise it is random.
- First three rounds count actual human five-card plays, including taking a field card. Round 4 draws once: no qualifying hand means no draw; otherwise 2 + 2 per play + 2 per additional active human, capped at 18%. The bonus adds 5 points per actual hand card played in round 4, excluding a borrowed field card. The round winner alone banks this separately. Round 4 is not a voyage limit. If JP opens, the Kraken backs up by 12 seconds’ worth of distance and does not approach until the round ends. The player’s oil and the campaign deadline still apply.

QA: 501 automated tests, including a four-person API settlement that simulates rollback and same-request replay. Isolated Chromium rendered four actual human seats with wave, rush, undertow, private fish and JP at 320×568 and 390×844. Japanese event notices did not cross into the hand. No real-device or human playtest yet.

Isolated simulated legal play, 40 voyages per format, 2.5 seconds per human input: reached round 4 in 39 solo and 11 four-human voyages. JP opened 0 and 1 times respectively; sample too small for reliable JP rates. The fish resolved 0/29 solo and 2/36 four-human. Those figures were measured with the original four-minute limit.

The four-player competitive trial starts at five minutes (or less if the crew’s total oil is lower). The following sensitivity check uses four simulated 1100 seats, 160 deals, 3.5 seconds per play and 1 second for other actions, no automatic pass cost. A single forced outcome near enough to matter yields 72/160 fourth-round finishes at the base deadline, 97/160 with 15 seconds saved, and 66/160 with 8 seconds lost. Simulating the actual series of events at the five-minute setting gives 65/160 finishes without proactively selecting an available 8 and 74/160 when actively countering while still taking any immediate win. These are simulations, not playtester times. The fixed animation grace was not changed by this timing trial.

With the added 3-second salvo pause, the same 160 simulated deals completed round four in 90 cases versus 74 without. 503 automated tests pass.

With strength-based 2–9 second pauses, 91 of the same 160 simulated deals reached the end of round four (90 with a flat 3 seconds). 504 automated tests pass.

With the stronger cumulative salvos, handy 8 cuts, and a stopped approach during bonus round four, the same simulated sequence finished round 4 in 122/160 cases. 506 automated tests pass.

Competitive departure uses real participants (CPU arms do not count), and the starting distance stays fixed for that sortie even if someone runs out of oil. Solo 2 min/192 m; two 3 min/288 m; three 4 min/384 m; four 5 min/480 m. Total remaining oil can still shorten the approach at departure. In isolated 80-run simulations per format (3.5 s per card play, 1 s otherwise), the fourth round finished in 79 solo, 77 two-human, 71 three-human and 64 four-human outings. The sample is a pacing check rather than a measure of live difficulty.

Cannon sound is attached to the muzzle; each contact shares one delayed moment for the thud, impact art, and first HP reveal. Flight uses absolute distance (90 ms near 0 m, 280 ms at 240 m, 470 ms at 480 m). The boss loop ramps to +8% playback speed at or inside 120 m, returns to normal by 144 m or when JP starts, and does not restart on tempo changes. Normal boss scenes and muted audio are unchanged.

### Illustrated wave and whirlpool

- Failed wave and charge responses animate two separate water layers: the rear crest rises beyond the top of the viewport, then a separate inverted sheet descends in front of the full table from above and exits below. The front layer is visual only and does not capture input; reduced motion keeps the static fade instead. The warning ripple is unchanged.
- The whirlpool appears in the water below the Kraken's dive, rotates in place, and swells and fades after a missed response. A successful 11 clears it. The painted textures load only on entering a raid. Reduced-motion settings replace traversal and spinning with fades.
- Commentary stays on one line; the left-hand vertical range scale shows actual remaining metres and physically shrinks as the Kraken nears. Neither feature changes the underlying distance, oil, rewards, or normal matches.

- The registered deck plate and the offshore plate are separate; offshore scenery heaves 2 px over 7.8 seconds. Only the deck artwork rocks briefly at large waves and whirlpools, not cards, controls, avatars or HUD. Reduced motion disables both movements.
- Licensed raid foley uses locally served excerpts for wave cues, the hull creak, bubbles, the whirlpool and private deck fish; full credit is in the audio page. State transitions play a cue once, never on every redraw.

### Response window and anticipation

A response can succeed as soon as its forecast appears. The first actual field clear after the forecast (including a CPU/forced clear) reveals the instruction. There is no minimum number of human moves. The following field is the full response window. A counter on its closing move wins before expiry. An unfinished response is cancelled if the deal ends. The deck fish stays private and lasts for that deal until a human locks the field. It is no longer in the regular forecast rotation: a failed wave or charge can wash one fish onto a deck (trial: 25% per eligible large wave; select one live human with at most five cards; at most one fish per deal). It is already on the deck while the foreground wave covers it and has no separate entrance.

Before the shorter forecast experiment, in 600 paired simulated voyages for each crew size (1100-level proxies, card plays 3.5 s, other operations 1 s; prioritize a legal visible response, no spoken coordination), success per forecast changed as follows. Four humans: wave 276/992 → 380/994; charge 357/915 → 493/932; whirlpool 254/885 → 352/873; deck fish 34/879 → 30/842. Solo: wave 29/240 → 29/241; charge 27/214 → 26/217; whirlpool 24/192 → 26/193; deck fish 2/175 → 2/175. Unresolved deadlines, deal endings and voyage endings are in the forecast denominator. Actual player rates are not known.

The charge forecast closes one eye only; an earned hold or JP still closes both. The whirlpool starts about 0.4 s after the boss has submerged, with the sound dispatched from the actual visual animation start rather than from a detached delay timer.
