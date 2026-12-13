# Aiming through the returning ferry

December 13, 2026 · B07, C03, C07 · Prologue

On `6b98b7ef` I imported a four-seat seed 42 Prologue play fixture with normal hands and moved only Agent 2 to Los Angeles in the backup. All runs used the production build in disposable Chrome contexts with private signaling.

In Table & Turns, resume the backup, press F8 and Tab to the map. Type syd, press Enter for Sydney, Enter for Drive or ferry and Enter to spend one action. After about 110 ms focus Undo and press Enter. Wait 600 ms, focus the map with the keyboard and type syd again. Measure the center of the aim button, which projects the city through the current camera. Click that center rounded to CSS pixels.

| Viewport | Resting Sydney | Before correction during return | After correction during return |
| --- | --- | --- | --- |
| 1440×932 | 1123.30, 638.13 | 1125.38, 638.97 | 1123.38, 638.16 |
| 1728×1117 | 1347.97, 765.11 | 1348.84, 765.47 | 1349.81, 765.86 |

These are individual samples. The camera moves slightly. At both sizes the original ray hit the ferry's MahoganyDeck and PrimaryBody before FoldedMap. The profile said Agent 2, Los Angeles. The cutout itself was absent from the ray.

The scene now passes hits over a city through the traveling pawn, including its pilot, vehicle and shrinking standee. The existing city tile and name bounds decide where this applies. Elsewhere the vehicle remains interactive. No new binding or motion path. Agent 2 still leaves the Los Angeles stand for Sydney and Undo takes the current pose back to Los Angeles. The stationary stand regains normal targeting when the vehicle morph reaches zero.

- In Table & Turns and One screen, ordinary and reduced motion at both sizes returned Sydney with Drive or ferry focused. The document height matched each viewport. In Table & Turns, clicking (73,325) and (306,300) at 1440 opened Agent 2 in Los Angeles and Agent 4 on the shared Washington stand. The same held at (88,390) and (367,360) at 1728. After a completed One screen crossing, (1348,735) opened Agent 2 in Sydney.
- In a private WebRTC room Agent 2 hosted and Agent 1 observed. Both aimed and clicked during the same retry. The host got the Sydney orders and the observer got Sydney inspection with Agent 2 back in Los Angeles. Repeated with sizes exchanged and with both reduced. Sydney's name also opened its orders at (1123,664) and (1348,797).
- In the One screen recording I stepped through Sydney and back at 1728 in ordinary motion and at 1440 in reduced motion. At 1440 the replay controls shifted Sydney's center to (1123,613). The returned portrait opened Los Angeles. Ordinary playback reached 7/7 at 1440. Stepping back at 1728 with reduced motion restored Los Angeles.

All six root checks passed, including 221 tests. I did not sample every transition frame, vehicle or stack arrangement.
