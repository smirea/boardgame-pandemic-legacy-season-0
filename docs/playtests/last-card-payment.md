# The last card in an Incident

B02, B05–07, C04, E03, V04 · December 13, 2026. Built Table & Turns first, then local rooms from imported synthetic backups. Base `eece8151`. Both 1440×932 and 1728×1117 had zero document overflow. See also [the order of an Incident](incident-order.md#inspection-and-the-next-draw) and [hand transfers](hand-continuity-check.md).

## Paying from the hand

In Prologue play, seed 42, stage two Threat draws left. Give Paris three agents and subtract three from supply. Leave Paris first and Lagos last. Put only the second temporary holder in Paris. Host as the first seat and approve the guest for the second. Draw Paris. Focus a City in the guest's hand and press Enter, then Confirm. Escape from Confirm returns to the card without payment.

Before the fix the guest briefly regained Jakarta, then lost focus to the page when the host accepted the payment. After the fix the guest still has the card while waiting. When it leaves, the Incident remembers that holder's return until Lagos lands. Orders chooses the next available control.

- With two seats the 1728 guest returned to Turn 1. With the guest on duty at 1440 in a three-person room, paying Los Angeles returned to Draw threat with one left. The third player kept focus on Peking.
- Reloading at Confirm restored the outstanding choice. After payment the 1440 guest reached Turn 1 and the 1728 host reached Draw threat. In a separate handover, the guest left at Confirm and another person took the seat with approval. Pressing Tab just after confirming Los Angeles kept focus on Jakarta through the bottom draw.
- Repeated the handover in Chrome with native reduced motion. The former holder rejoined as an observer, focused the miniature Jakarta and got no draw control or forced return. The new 1728 holder paid once and reached Turn 1. In a separate two-person room the 1440 guest on duty went from Confirm to Jakarta to Draw threat after Lagos. The local network samples cover the wait for the host reply. Internet latency was outside this rehearsal.

## Keeping the last slot

Move all but the second holder's first card to Player discard before drawing. The payment is automatic. The table owns the single waiting face and the flight to Player discard. The hand keeps an inaccessible vacancy while that card waits and travels. The portrait can move once the payment lands. Coordinates are rounded left edges in CSS pixels.

| View | Portrait positions through Paris | Vacancy and waiting card | Portraits after payment |
| --- | --- | --- | --- |
| Two seats, 1440 | 517 | Jakarta at 734 | 577 |
| Three seats, 1728 | 359 and 881 | Los Angeles at 590 | 407 and 833 |

Before the fix at 1440 the two-seat portrait moved from 517 to 577 as soon as Paris started moving. With three seats the portraits moved from 299 and 734 to 339 and 694 while Los Angeles waited. After the fix the two-seat reduced-motion room and the three-person full-motion room held the positions above through Paris. The Incident supply went from seven to six before Lagos.

In Debug, putting the third holder in Paris with only Peking also paid both hands in order. In October play, seed 42, use Atlanta and Washington instead. Give the second holder Research Assistant, only Pyongyang and two Action tokens from supply. In reduced motion the badge and accessible description kept both tokens at both sizes. The hand finished at 0/7 with no vacancy.

For Undo, leave the first Prologue seat only Saigon in Washington. Take a commercial flight there and build a safehouse. Press Undo during the payment. At both sizes Saigon returned once, Undo kept focus and no vacancy, waiting face or flight remained.

No controls, input bindings or animation cues changed. All six root checks passed, including 199 tests.

## Review follow-up after `5c6d704a`

- In January play, seed 42, give seat two Collective Manager, put that holder in Paris on duty and stage the same two draws. Inspect Johannesburg, choose Use card and confirm protection. In Debug the next draw already took focus. In the room the guest regained Johannesburg while waiting for the host, then lost focus to the page. Including a paid cover mitigation in the Incident return brought focus to Draw threat after Lagos.
- In Debug pin seat two and hover the first seat’s lone Saigon. Build the safehouse there, move the pointer away and Undo during the flight. The stale hover reported in review did not reproduce here. The change explicitly releases the stack’s pointer tracking when the last card leaves, even while the vacancy stays. At both sizes Saigon returned to a closed fan. With three seats, focus Saigon instead and use Encoded Messages from the third hand to trade it for Los Angeles. The miniature slot stayed inert while empty and the replacement stayed folded at both sizes.

In the built rooms the Collective Manager guest reached Draw threat at 1728 with full motion and 1440 with reduced motion. I also swapped the laptop sizes between host and guest during the Saigon rehearsal. On the guest the inert slot held at x734 or x880 while the card was in flight. The host kept Undo focus and the guest's returning card stayed folded after the pointer moved away. No document overflow. The six root checks passed again with 199 tests.

## Integrated check after `f7d33066`

Replayed the Paris and Lagos setup at both laptop sizes. With Jakarta alone in the second hand, the miniature portrait stayed at x 517 or 620 while the card waited at x 734 or 880 through the 1.75 s sample. By 2.7 s the empty fan had released and the portrait was at x 577 or 692. In a separate shared run with a choice of discards, Martin clicked Jakarta in hand and pressed Enter on Confirm. After Lagos the waiting guest had focus on Turn 1 and Clare on Draw threat with one left. Repeated with host and guest viewport sizes exchanged. Zero document overflow.
