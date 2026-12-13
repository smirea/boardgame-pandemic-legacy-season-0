# Retrying a guest’s turn start

December 13, 2026 · E03, B09, D04 · based on `a81cd91f`

I opened Table & Turns, staged January, skipped the guide and confirmed End actions. For the room checks I used the built app with local signaling, two fresh Chrome profiles per room and the interaction harness. I imported a synthetic January Turn 1 backup through Continue and chose Host online. The three-seat fixture used seed 42 with the surveillance frames restored over the action stack. Agent 1 hosted and Agent 2 joined in Washington. The third seat stayed away. I delayed WebRTC sends and left motion at 1×.

On the original build I held the automatic start until Begin turn appeared, clicked it once and delivered the retry first. Releasing the original after the introduction reproduced [the stale warning](start-turn-and-undo.md#a-slow-response) despite a single recorded start.

## Both delivery orders

I repeated each order with the guest at 1440×932 and the host at 1728×1117, then with the sizes reversed. Neither page scrolled.

- **Retry first.** I released the manual start, watched Your turn appear and clear, then released the original.
- **Automatic start first.** I let the automatic request reach the host and held the returning table update. The host introduced Dr. Bennett while the guest still had Begin turn. I clicked it once, delivered that request and released the host update in order.

Both requests carried the same player and revision. Each guest saw Your turn, then four actions without a dismissal prompt. Each host recorded one BEGIN_TURN. At 1440 I also resent the original with the player changed to Agent 3. The stale warning appeared.

## Two different moves

At each guest size I chose Drive or ferry to Atlanta and held the request. I chose New York from the same revision and delivered it first. When Atlanta arrived, the guest saw “The table has moved on. Choose again.” Both peers showed three actions and the host recorded one ACTION after the start.

The host remembers only its latest successful turn start, in memory. An exact retry still requires current control of the operative. A new start replaces that information and restarting the host discards it. I did not rehearse host replacement, Forecast or delayed draws here.
