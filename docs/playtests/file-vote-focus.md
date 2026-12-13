# Withdrawing while reading Intelligence

B02, B09, F07, F08, V04 · December 12 · base `d2fd4b85`

## Reproduce in Field Files

At 1440×932 in the built `/debug/files`, enable **Wait for group**. The 03-06 entry opens an evaluation. Use **04-01 · Transmission** for the next report with prior Intelligence. Select Airborne, Tab to **Propose to group** and press Enter. Open Intelligence, focus **Withdraw** and press Enter.

Before the fix, focus settled on the document body. The checked radio was enabled under the hidden form. After the fix, **Return to form** received focus and the file stayed open. Enter restored the form. Tab passed Close and reached the checked answer. With the form visible, proposing still focused **Withdraw** and withdrawing focused Airborne.

At 1728×1117 I repeated withdrawal with the form visible and with Intelligence open for 03-04, 223 and 08-10. The visible form returned focus to the checked answer for the assessment and deployment report, and to **Propose to group** for the pair of reports. The private view returned focus to **Return to form** in all three cases. The draft marks survived.

## Built campaign

I imported a synthetic backup through **Continue → Import a backup**. For the same position, clone the seed 42 two-player Prologue play milestone, replace its campaign with `newCampaign(42)` and read 00-05 followed by 04-01 in frame scope, setting the month, Legacy order and index as in the [file fixture](../../apps/ui/src/routes/debug/files/fixtures.ts). Save at the pending transmission decision. This exercised the decision in isolation from the campaign leading up to it.

- **One screen.** At 1728×1117 and 1440×932 I marked Airborne, opened Intelligence, tabbed to search and returned to the checked radio. Submitting at 1440×932 filed Airborne once.
- **Shared.** I hosted as p1 at 1440×932 and joined as p2 at 1728×1117 in separate storage namespaces on this worktree's signaling server. I exercised the guest's reduced-motion path by setting the built app's motion preference and enabling its reduced-motion CSS rules in the preview tab. The computed button transition was 1 ms. I did not change the OS preference.
- With both people inspecting Intelligence, I tabbed to **Withdraw** on the host and **Agree** on the guest. Enter on the host left both on **Return to form**. The host retained the search term “Coop”. Reversing roles also restored focus when the peer withdrew. Both return buttons had visible keyboard focus and passed center hit testing.
- A peer proposing and withdrawing left an active search and its query intact. With opposing proposals, the host's focused **Withdraw** stayed focused when the guest withdrew. When the host focused **Agree** instead and the guest withdrew, focus moved to the host's remaining **Withdraw**. Returning to each form preserved Airborne and Animal Contact respectively.
- Finally the guest used **Agree** from Intelligence. Both action logs showed one Airborne filing, both focused Turn 1 and the form and private inspection were gone. Document width and height matched the viewport at both sizes.

## Motion and input

No new input, tab stop, cue or moving object. The vote mark still settles in place. The open folio and search stay mounted through withdrawal. Only lost vote focus moves to the existing return button above the folio, without a page turn. A still-focused control keeps focus. The existing return gesture reveals the draft, and agreement clears the decision for both people.

## Integrated withdrawal

On `28310d17` the 04-01 workbench case returned focus from Withdraw to Return to form at both laptop sizes. In a three-person room on a copy of 08-10, Clare proposed Jellyfish. All opened Intelligence. Clare at 1728×1117 tabbed to Withdraw, Nina at 1440×932 to Agree and Martin at 1440×932 typed Coop into search. Clare pressed Enter. Both voters stayed in Intelligence with Return to form focused. Martin’s search retained the cursor and text. Returning to the form preserved the mark only on Clare’s sheet. No document scroll.
