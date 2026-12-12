# 006 · Character builder and wardrobe

Owner direction, December 11, 2026. Revises [operatives](002-operatives.md) and [travel](003-travel.md) within the [UI reset](005-reset.md).

## The mirror

Keep the full-screen dressing room. The cast should evoke a Washington intelligence office in 1962, from a young field officer with a close crew cut to a balding senior analyst. Preserve the identities of existing players. Give the face enough room to see a change of expression, the edge of a lens and the join at a collar. Keep alias entry, occupation and the act of signing easy to reach.

Show distinct choices together. A silhouette should identify a piece at cabinet size. Thin out similar hats, keep about a quarter of the spectacles and remove most pins. Add expressive hair as a travel reward alongside the clothes. Some full booklets should unlock daring cuts such as a plunging evening dress or a leather vest open over bare muscle.

Design separate collections of hairstyles and hats for men and women. Give each its own silhouettes. Offer earrings to women and facial hair to men. Remove locked pieces and other wearers' choices from the regular cabinet. Keep the current look visible and removable. Hover or focus to see the actual fit, who earned it, when and how.

**December 12 revision.** Choosing an operative changes the contents of a single Hairstyle shelf and a single Hats shelf. Omit gender labels. Enforce the same compatibility everywhere, including comparisons, previews and rewards. Changing from Jack to Helen returns his fedora and moustache from every alias and keeps compatible gear. Show a shared prize that the traveler cannot wear on felt. This replaces unrestricted debug combinations. Debug still reveals unearned and borrowed pieces locally.

Keep the cast’s complexions. Give the fair faces enough variation in age, expression, nose, jaw and cheekbones that two operatives in the same cut still look like different people. Frank’s broad grin and Otto’s narrow, weathered face should remain recognizable even under matching hats.

## One passport for the alias

**December 12 revision.** Give the full mirror to the portrait. Put the name and history of a piece beside its tile on hover or keyboard focus. Keep the shirt, lapels and pins visible while trying things on. The top-right **Passport** button opens the actual booklet. In debug, **Compare** keeps both fitting grids together.

![Frank tries a boxed beard with his jacket and rose still in view](../reference/wardrobe-mirror.webp)

Write the alias on the identity page, choose the occupation on the facing page and sign on the signature line. **Wardrobe** returns to the same disguise. Preserve the draft through a change of clothes. If another player signs for the chosen occupation first, identify the signer and keep the rest of the draft.

![Frank's passport ready to sign](../reference/wardrobe-alias.webp)

When placing a passport upgrade, open the same spread with a preview of the new asset. Keep the selected city while the owner dresses the alias. Only **Place** spends budget. Let players reopen the destination from the receipt. Viewing another player's passport gives no control over their wardrobe.

![The Shop Owner in Santiago previewed on Dr. Bennett's passport](../reference/wardrobe-placement.webp)

See the [rehearsal](../../playtests/passport-edit.md) for the signed, shared and read-only cases. The [earlier builder](../reference/character-builder-1280x720.png) records the previous layout.

## Fit first

One face stays in place under every cut. Register the hat to the skull, tame the hair under its brim and preserve visible locks below it. Check the lips and corners of the mouth, ears, nose bridge, jaw and collar. Inspect the entire matrix of hats and hair on the production painter when changing a fit.

**December 12 reference.** With Helen’s French twist, follow the roll over her far temple. It should meet the forehead once. On the near side, the swept hair passes behind her ear and leaves the inner ear clear.

| Owner’s example | Refitted in the dressing room |
| --- | --- |
| ![Hair crosses Helen’s ear and forms a second point near her eyebrow](../reference/wardrobe-helen-before.png) | ![Helen’s ear and forehead with the same French twist refitted](../reference/wardrobe-helen-after.png) |

A pillbox can perch on a beehive. A close-fitting cloche calls for a lower arrangement. Preserve the bangs and temple rolls in both. Seat a cap closer to the ear on a shaved head. Removing it restores the entire cut. Spectacles, a pipe and two lapel pins should stay in place through those changes.

## Implementation choices

Travel still has one award per region and a full outfit per booklet. A new regional award can be specific to one frame. Starting haircuts are personal. Earned cuts share the same reservation rules as clothes. A mouth holds one prop at a time. Each pin can be attached and removed independently.

See the [illustration notes](../operative-art.md) and [wardrobe rules](../../wardrobe.md) for implementation details.
