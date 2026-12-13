# Recovering reserve artwork, occupations and contact photos

Campaign spoilers. A08, D07, F01, F07 and H07 on `d1cf962d`. Used the built UI with private browser storage and four-seat seed 42 backups. A loopback proxy delayed selected WebP requests, returned HTTP 503 and then restored the original files. Checked 1440×932 and 1728×1117, including reduced motion at 1440. No document scroll or nested buttons in the inspected views.

## Debug first

- On `4fc6a136`, Files → Full reserve → Army Doctor showed the text and a broken image on page 105 of 152 with no way to retry. With the repair, **Retry images** stayed focused through another 503. Enter restored the picture and focused Find in Reserve. PageDown during a delayed retry settled on Forged Papers, page 106, with Next page focused.
- In Table & Turns, stage January forging and block all four Allied occupations. After a partial retry only Clinic Planner was still unavailable. Restoring it returned focus to the selected Research Assistant. Picking Clinic Planner preserved the typed name.
- Stage January upkeep. Switch from Shop Owner to Crime Boss during a delayed retry. Crime Boss kept focus and all four points remained. Open a failed contact in the booklet. Recovering the photo there also repaired the order sheet underneath. Returning to Upgrades focused the recipient.

## Live campaign rehearsals

- In December CIA, Army Doctor stayed on page 30 of 73. At 1728, frame samples across a 700 ms retry showed one image in the same 584×273 slot. Escape cleared the search, then closed the file and focused Field files.
- In a separate room the guest covered Agent 2 with the host's approval. Reloading the host originally replaced the guest's Retry button while leaving the actual image mounted. After the fix the same focused button survived disconnect and reconnect. Reloaded the host again during a 4.3 second retry. The guest kept the search, page and seat. Focus returned to Find in Reserve on success.
- In January forging, blocked the occupation illustrations and brass clip. Tab, Space and Enter recovered the credentials and then the open picker, including one still-blocked choice. Choosing Clinic Planner while a 1.4 second retry was pending kept Dana March unsigned and focused Change occupation · Clinic Planner. Late loads left that choice alone.
- In January upkeep, recovered Shop Owner from the order sheet, then Politician from Dr. Carter's preview. Tabbing to the contact during recovery kept the inspection open. Placement in Santiago produced one receipt and reduced four points to two. Reloading with the photo blocked still showed that receipt. Recovery retained the balance. In a separate run a single refund restored four points.

The Vite-loaded registry returned all 12 occupation illustrations and eight contact photos. Unknown IDs and a photo request for visa-1 threw named errors. A null occupation and assets outside the contact category require no corresponding image.

## Motion and checks

The existing PlayingCard notice adds zero declarative input bindings. The failed bitmap returns to its original keyed file, occupation, contact or upgrade slot. A changed page or selection retires its listener. A restored projection of the same page keeps the retry. No additional entrance, receipt transfer or campaign command runs. The editor, placement, upgrade and receipt anchors are unchanged.

All six root checks passed, including 193 tests. No earned campaign data was used.

## Picker focus after review

Reproduced both review findings on `3519bab3`. Repeated the following in the standalone character builder and the imported January setup at 1440×932 with reduced motion and 1728×1117 with ordinary motion. Both documents fit the viewport.

- Draft Research Assistant for April in seat two, then sign Alex in seat one with that occupation. Open April’s picker with the illustration blocked. A failed retry retained focus. After unblocking, Enter returned focus to Medical Conference Coordinator, the first available choice. A second Enter selected it and returned to Change occupation. April stayed unsigned.
- Block only Research Assistant. Start a 1.5 second retry from Credentials, open the picker and Tab to its Retry images button without activating it. The shared image recovered and focus returned to the selected Research Assistant inside the open dialog. Separately, tabbing to Medical Conference Coordinator before recovery left focus there.

The focus handoff is local to image recovery. The picker opening, selection and signing handlers are unchanged. All six checks passed again with 193 tests.

## Integrated Reserve

At `dc29db9d` I blocked the Army Doctor illustration in Files → Full reserve and a separate four-seat December CIA One screen import. Find in Reserve located the card. The blocked retry held focus on Retry images. After releasing the block, Enter restored the 640 px source in its existing 486 px or 584 px space. The same search and result stayed open, with Find in Reserve focused and no document overflow at either size. See [integrated signing](portrait-placement-check.md#integrated-signing) for the combined passport check.
