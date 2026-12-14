# Reading a contact during a turn

October spoilers · F03, F07, B02, E06 and M10 · Jo 3436.

On `b95b1e7a` I opened Passports → Used this turn, then loaded a synthetic October game in Table & Turns. In both, hover and keyboard focus showed the Politician rule. Clicking the contact or pressing Enter on the focused button removed the slip while the button kept focus. The full rule was already in its accessible description. On a three-asset page the visible contact had only a name and city.

## Rehearsal

Use `toSave(createMilestoneScenario("october-play", { playerCount: 3, seed: 42 }))`. On pink Allied, give Dr. Mercer Politician in Washington, deceased Shop Owner in Paris and Suitcase Full of Money with all three boxes checked. Set the liability to Recognized in North America. The parsed copy had no invariant violations. Agent 3 starts in Washington with four actions and three cards. No earned save or recording was used.

I ran the built app in isolated Chrome profiles at 1440×932 and 1728×1117. Both sizes had zero document scroll. I used reduced motion on the smaller One screen view and the guest, and ordinary motion on the larger One screen view and the host.

- **Passports, then Table & Turns.** I pinned the used Johannesburg Politician and tabbed to Code 424. On Spent the crossed-out Shop Owner still explained the trade and the suitcase showed three of three used. In the October copy I opened Agent 3 and read the action cost, location, once-per-turn limit and unrestricted recipient location. Escape dismissed the slip first, then returned to Agent 3.
- **One screen.** Hover and Tab previewed the rule. Click, Enter and Space held it open. The same popover stayed mounted from preview through activation. Moving across a neighboring credential left the pinned rule up. Selecting another sticker replaced it, even through the paper. Repeating the activation or clicking the occupation dismissed it. I checked Recognized, changed booklets and turned pages in both directions. Returning to Identity left no stale slip. Allied stayed active.
- **Photo recovery.** With the Politician image returning HTTP 503, the effect remained readable. Retry images kept focus after another failure. Restoring the image and pressing Enter loaded the 368 px source and returned focus to Credentials. Tab reached Politician.
- **Pass intel.** I gave Paris to Agent 1. The log recorded one transfer, Agent 3 had two cards left and Pass intel became unavailable. The button and slip both showed Used this turn. Chrome’s accessibility tree exposed the contact, city and status in the button name, the rule as its description and the pressed state.
- **Local room.** The host covered Agent 3. An observer pinned Politician while the host inspected the spent suitcase. Only the host could open Agent 3’s wardrobe. I swapped viewport sizes and sent Paris to Agent 1 from the host. The observer’s pinned slip updated to Used this turn. After the guest took Agent 1 with approval and pinned the contact again, the host undid the transfer. The stamp cleared in place. No page errors appeared.

## After Neon review

On `ba63269b` I reproduced two blocked clicks on Passports → Used this turn. The Recognized slip intercepted Code 424, and the Politician slip intercepted Retry images. Static rule slips now pass pointer input through to the page. Only credential triggers opt into retaining a preview during activation.

- At both sizes I clicked through Recognized to Code 424 and through Politician to Retry images. Chrome hit the retry button at (1187, 511) and (1425, 611). A failed retry kept focus and a successful one restored the picture. Moving up from Recognized also previewed 424.
- After clicking Politician and pressing Escape, I switched Chrome tabs. Restoring window focus could reopen the dismissed preview even with the keyboard focus check. With the correction the rule stayed dismissed on return and Tab then Shift+Tab previewed it again.
- Repeated One screen and two-client October at both sizes. The centers of the spent suitcase and deceased Shop Owner remained clickable through Recognized. The guest's Space-pinned Politician updated on the host’s Pass intel and Undo. Escape twice returned focus to Inspect Agent 3.

## Motion handoff

The asset and liability buttons each add one click binding. Their container adds one focusout binding. That adds three DOM bindings in one previously uncounted passport component. InspectSlip reuses its existing handlers. The existing sticker lift stays while pressed. The same paper rises into the anchored top layer above the sticker and stays there until dismissed or replaced. Escape leaves focus on the trigger. Outside input, page turns and covered or removed pages release the inspection. A separate inspection such as the outfit can still claim the shared layer. No new cue, order or saved state.

All six root checks passed, including 202 logic tests.

## Contact voices · December 13, 2026

On isolated copies in Table & Turns at 1440×932 and 1728×1117, used September with Sal Moretti on the Allied passport in New York. Drove from Washington as his own operative, the same operative on a Neutral passport and a teammate. Verified the distinct greeting, disguise remark and visitor line. Used Remove agent, undid it in silence and used it again for the second take. On a three-seat copy, Major Owen Price spoke when he prevented exposure in Atlanta. In Moscow, Dr. Robert spoke when the two Action tokens arrived after the surveillance check. The six explicit contact actions each selected their own voice in the engine. With one token left and a Plastics Technician, only the occupation received a token and Dr. Robert stayed silent.

In January upkeep, previewed Arthur Bell on the passport, chose Atlanta and heard the greeting only after Place. Checked the named passport stickers and the contact audition controls in Story & Sound. All 48 final recordings decoded in FFmpeg. Gemini checked the scripts against the recordings. The listening pass with people at the table is still open.

## Voices around the table · December 13, 2026

Used isolated saves in the built Table & Turns at 1440×932 and 1728×1117. The document stayed at the viewport height. Checked actual clip requests, speaker captions and the Story & Sound output meter. In Story & Sound, Jack’s American question led into Helen’s Neutral reply. In live play, drove Helen between colleagues in Atlanta and Washington four times. Three different greetings played before the fourth visit led to Jack’s reply.

- Coordinated Jack to Atlanta and got his passenger line. Undo returned him without another line. Drove into New York with a cube and saw the Symptom reserve drop from 12 to 11 with Jack’s illness line. Used Get Treatment in Washington and got his recovery line as the reserve refilled.
- Drew a Threat in occupied Paris, built a safehouse in Toronto, completed North America, used Tracking Device, started a second attempt and played Extended Time from the other seat. Helen reacted to each result. The equipment preview stayed quiet.
- Signed a Neutral passport, prevented a scratch with the suitcase and identified Rome. Jack used the signing accent, relief and discovery takes respectively. The suitcase preview stayed quiet until Confirm.
- Assembled an Allied team with four cards, drove it to Atlanta and cleared an occupied Washington at Mop Up. Verified Bluebird’s three reports. Replayed Teams Compromised with a Neutral team in Atlanta and checked Kestrel’s recall on arrival in Washington. The general handler call now yields to the crew for this Incident.

All 732 new MP3s decoded with FFmpeg. Gemini compared the speech against the scripts. Replaced an improvised passage and two distracting lead-ins, then checked their replacements. A human listening pass for accent and performance remains open.
