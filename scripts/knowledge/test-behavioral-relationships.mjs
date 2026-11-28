import assert from "node:assert/strict";
import { bindSituation } from "../../src/lib/knowledge-resolver.ts";
import { identifyBehavioralRelationship, parseToCanonicalSemantics } from "../../src/lib/semantic-parser.ts";
import { preservesRelationship } from "../../src/lib/gtvh/relationship-experiment.ts";

const examples = [
  ["My partner claims any dinner cuisine is wonderful then vetoes four distinct restaurant proposals in a row.", "contradiction"],
  ["She gets annoyed when I interrupt her but interrupts me all the time.", "double_standard"],
  ["My partner is hoarding eighty-four open research tabs on mobile safari and refusing to close any of them.", "refusal"],
  ["My partner squeezes the peppermint toothpaste from the exact center and forgets to screw the lid back on.", "omission"],
  ["He takes longer to say goodbye than the actual visit lasts.", "disproportion"],
  ["He uses nine towels just to dry the dog.", "disproportion"],
  ["She opens a new bottle of shampoo before finishing the previous one.", "incomplete"],
  ["My partner is stuffing mismatched socks into the bag three minutes before the airport shuttle arrives.", undefined],
  ["The living room ferns are thirsty and sagging because nobody gave them water all fortnight.", "consequence"],
  ["My partner busts into the home study with internet gossip while I am on a video call.", "interference"],
  ["She can only fall asleep when the radio is playing.", "dependency"],
  ["My partner is rewatching the entire comfort sitcom series for the twelfth time instead of starting anything new.", "repetition"],
  ["She watches the same documentary repeatedly but refuses to watch anything I recommend.", "preference"],
  ["He washes the dishes while I make dinner.", undefined],
  ["She opens the drawer and then closes it.", undefined],
  ["Searching the room for glasses while wearing them.", "search_overlap"],
  ["She searches the drawers for keys while holding them.", undefined],
  ["He buys another baking tray when the cupboard is already overflowing.", "capacity_conflict"],
  ["He buys a baking tray when the shop opens.", undefined],
  ["She makes everyone pose for six photos before we can leave.", "prerequisite"],
];

for (const [text, expected] of examples) {
  const bound = bindSituation(text);
  const hints = new Set(bound.allConcepts.filter(({ conceptType }) => ["action", "behavior"].includes(conceptType)).map(({ surfaceText }) => surfaceText));
  const parsed = parseToCanonicalSemantics(text, hints);
  const link = parsed.events[0]?.sourceForm ? parsed.relations[0] : undefined;
  const source = parsed.events.find(({ id }) => id === link?.sourceEventId);
  const target = parsed.events.find(({ id }) => id === link?.targetEventId);
  const actual = source && target && identifyBehavioralRelationship(source, target, link, bound.humorOpportunity);
  assert.equal(actual, expected, text);
}

assert.equal(preservesRelationship(
  "“She makes a promise but acts differently”. The last step seems to have missed its cue.",
  "contradiction", "gentle", "She makes a promise", "but", "acts differently",
), false);
console.log(`${examples.length}/${examples.length} behavioural interpretations and the mismatched-payoff guard passed`);
