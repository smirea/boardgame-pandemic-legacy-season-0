# Aiming through the returning ferry

December 13, 2026 · B07, C03, C07 · Prologue

On `6b98b7ef` I imported a four-seat seed 42 Prologue play fixture with normal hands and moved only Agent 2 to Los Angeles in the backup. All runs used the production build in disposable Chrome contexts with private signaling.

In Table & Turns, resume the backup, press F8 and Tab to the map. Type syd, press Enter for Sydney, Enter for Drive or ferry and Enter to spend one action. After about 110 ms focus Undo and press Enter. Wait 600 ms, focus the map with the keyboard and type syd again. Measure the center of the aim button, which projects the city through the current camera. Click that center rounded to CSS pixels.

| Viewport | Resting Sydney | Before correction during return | After correction during return |
| --- | --- | --- | --- |
| 1440×932 | 1123.30, 638.13 | 1125.38, 638.97 | 1123.38, 638.16 |
| 1728×1117 | 1347.97, 765.11 | 1348.84, 765.47 | 1349.81, 765.86 |

These are individual samples. The camera moves slightly. At both sizes the original ray hit the ferry's MahoganyDeck and PrimaryBody before FoldedMap. The profile said Agent 2, Los Angeles. The cutout itself was absent from the ray.

The scene now passes hits over a city through the traveling pawn, including its pilot, vehicle and shrinking standee. The existing city tile and name bounds decide where this applies. Elsewhere the vehicle remains interactive. No new binding or motion path. Agent 2 leaves Los Angeles for Sydney. Early Undo starts at the current pose but uses the reverse route’s first interior waypoint near Sydney before continuing to Los Angeles. This pre-existing detour across land remains a B07 routing follow-up. The hit change leaves that path intact.

- In Table & Turns and One screen, ordinary and reduced motion at both sizes returned Sydney with Drive or ferry focused. The document height matched each viewport. In Table & Turns, clicking (73,325) and (306,300) at 1440 opened Agent 2 in Los Angeles and Agent 4 on the shared Washington stand. The same held at (88,390) and (367,360) at 1728. After a completed One screen crossing, (1348,735) opened Agent 2 in Sydney.
- In a private WebRTC room Agent 2 hosted and Agent 1 observed. Both aimed and clicked during the same retry. The host got the Sydney orders and the observer got Sydney inspection with Agent 2 back in Los Angeles. Repeated with sizes exchanged and with both reduced. Sydney's name also opened its orders at (1123,664) and (1348,797).
- In the One screen recording I stepped through Sydney and back at 1728 in ordinary motion and at 1440 in reduced motion. At 1440 the replay controls shifted Sydney's center to (1123,613). The returned portrait opened Los Angeles. Ordinary playback reached 7/7 at 1440. Stepping back at 1728 with reduced motion restored Los Angeles.

All six root checks passed, including 221 tests. I did not sample every transition frame, vehicle or stack arrangement.

## Landing after review of 711ec8b0

The settling spring drives the vehicle channel below zero while the pawn is still moving. The first fix used the clamped visual size, which let the base intercept city clicks again during that interval. The corrected hit check uses the raw channels and the horizontal distance to the assigned stand slot before hover offsets. The stand resumes ordinary targeting when the channels are zero and the pawn is in its slot.

In built Table & Turns at 1440, clicking (1123,638) about 1724 ms after confirming Sydney opened Coordinate for Sydney. After landing, (1123,613) opened Agent 2 in Sydney. On a fresh departure with Undo at 110 ms, the ferry over open water at (1154,642) about 590 ms after Undo opened Agent 2 in Los Angeles. In a copy starting Agent 2 in Tokyo, (61,354) about 1921 ms after confirming San Francisco opened Los Angeles orders while the log showed San Francisco.

Repeated the projected retry at both sizes in Table & Turns, One screen and a two-browser room with ordinary and reduced motion. Sydney orders and peer inspection were reachable. One observer sample showed no inspection at readout, then the repeat opened Sydney. Rechecked the shared Washington portrait, stepped replay from Sydney at 1728 to Los Angeles at 1440 and opened the returned portrait. All six checks passed again with 221 tests.
