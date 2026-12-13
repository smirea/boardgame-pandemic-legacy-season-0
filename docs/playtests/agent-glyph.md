# Field agents in the annual review · G09 and M13

On `674b3253`, passing the printed [238](../game/records/debrief/238.md) evaluation through `parseRulesCopy` produced an Enemy Agent between “field” and “agents”. The fix checks the words around each mention independently. The explicit marker path and printed wording stay intact.

## Reading audit

I passed the story manifest’s dialogue through the production parser. Of 41 singular and plural mentions, the six remaining pawn cues all follow “Soviet” in 113, 137, 150, 225, 00-01 and sealed 11-04. In 00-01 the greeting, nervous new agent and Agent Sabik stayed plain before the Soviet agents. I also checked the introduction and rulebook greetings, Agent Cooper, the three Sabik name forms, an explicit `{agent}` and “Field agents remove 2 agents. Neutralize Agent.” Only the removal and action received pawns in that last example.

## Built Chrome rehearsal

I used fresh browser contexts at 1440×932 with reduced motion and 1728×1117 with ordinary motion.

- In Debug Story I selected 238, 237 and 240. Each visible evaluation had zero inline symbols. The escaped Soviet agent in 137 retained both the affiliation and pawn.
- I staged the four-seat December CIA milestone at seed 42 with five succeeding and six adequate prior months and exhausted the Player deck. The engine resolved the failed December and selected 238. I imported that synthetic backup through Continue → One screen at 12-08. After starting the private scan server I retried the card, advanced to 505 points and continued to Adequate. The complete recommendation appeared without a pawn on both screens. The printed text was 640 and 768 pixels wide respectively, with no document overflow. Reload restored 238 and Continue reached Draw card.

No earned save was used. No control, object movement, endpoint or interruption behavior changed. The glyph is part of the existing reading.

## Glossary follow-up

Neon XHigh cleared the story changes and found one more pawn in the Chronic Infection explanation. After excluding “agent passport” I opened Chronic Infection and Enemy Agent in built Debug Symbology at both sizes. The first retained only the D105 stamp. The fourth agent in the Incident rule retained its pawn. I reopened 238 in Story at both sizes and saw the recommendation without a glyph.
