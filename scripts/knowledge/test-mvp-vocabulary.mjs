import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RUNTIME_KNOWLEDGE_BUNDLE as bundle } from "../../src/lib/compiled-knowledge-data.ts";
import { interpretReframeSemantics } from "../../src/lib/reframe-generator.ts";
import { getIndexedPredicateCandidates, isCanonicalActionWord } from "../../src/lib/semantic-parser.ts";

const families = JSON.parse(readFileSync(new URL("../../knowledge/mvp-coverage/supported-situations.json", import.meta.url)));
// One small cross-section of everyday terms per family. ? marks a predicate,
// ! an explicit state. These are audit fixtures and do not populate the index.
const vocabulary = [
  "?wash;?rinse;mug;plate;sink;!unwashed",
  "?avoid;?scrub;frying pan;saucepan;!greasy",
  "?soak;?leave;baking tray;!dirty",
  "?scrub;?wipe;countertop;!sticky",
  "?unload;washing machine;laundry;!damp",
  "?forget;rubbish bin;trash can;wheelie bin;bin day;?take out the trash",
  "?shut;drawer;cupboard;!ajar",
  "?drape;?hang up;shirt;coat hanger;wardrobe;closet",
  "?kick off;slipper;trainer;sneaker;hallway",
  "?unpack;?flatten;cardboard box;parcel;package",
  "?straighten;blanket;throw pillow;cushion;!tangled",
  "?look for;?search;car key;key fob",
  "?misplace;?forget;wallet;headphones",
  "?wear;glasses;reading glasses;spectacles",
  "?switch off;?turn off;bathroom light;light switch",
  "?leave on;?watch;television;TV;!switched on",
  "?adjust;thermostat;radiator;!freezing;air conditioning",
  "?put back;carton;jug;!empty",
  "?load;start;dishwasher;washing machine",
  "?squeeze;toothpaste;toothpaste cap;toothbrush;!uncapped",
  "?drop;towel;bathmat;!soaking wet",
  "?shower;?spend;showerhead;makeup;?brush;shoelace",
  "?pour;?stir;milk;tea;teaspoon;litre;liter",
  "?overcomplicate;?cook;frying pan;skillet;scrambled eggs",
  "?taste;?stir;pasta sauce;ladle",
  "?nibble;?take;fries;chips;sandwich",
  "?finish;?ask;slice;leftovers",
  "?sip;?leave;bottle;crumb",
  "?snore;?burp;?sneeze;pillow",
  "?roll over;?hog;duvet;comforter",
  "?doze off;?fall asleep;film;movie",
  "?sleep through;?snooze;alarm clock;alarm",
  "?set;?snooze;wake-up alarm;phone alarm",
  "?wake up;?shuffle;coffee;!groggy",
  "?speak;?call;speakerphone;!loud",
  "?get louder;?tell;conversation;story",
  "?retell;?repeat;anecdote;holiday;vacation",
  "?squawk;?pull a face;funny face;sound effect",
  "?joke;?giggle;pun;dad joke",
  "?cry;?tear up;film scene;advert;commercial",
  "?get attached;cartoon;fictional character",
  "?watch;?binge-watch;video;documentary",
  "?count as;?argue;yoga;workout;audiobook",
  "?deliberate;?decide;takeaway menu;takeout menu",
  "?veto;?reject;restaurant;dinner option",
  "?nickname;?make up;pet name;nickname",
  "?dance;?celebrate;victory dance;ritual",
  "?tap;?hum;?fidget;fingertip",
  "?sing;?narrate;?improvise;made-up song",
  "?scroll;?refresh;phone;news feed",
  "?hoard;?close;browser tab;browser",
  "?rewatch;?stream;sitcom;episode",
  "?explain;?tinker;mechanical keyboard;keyboard switch",
  "?wait;?get ready;front door;jacket",
  "?pack;?rush;suitcase;carry-on",
  "?buy;?collect;coffee mug;cupboard",
  "?browse;?wander;supermarket aisle;shopping list",
  "?navigate;?detour;satellite navigation;GPS;bicycle",
  "?overpack;?pack;outfit;luggage",
  "?interrupt;?concentrate;noise-cancelling headphones;video call",
  "?stack;?tidy;desk;coffee mug",
  "?linger;?say goodbye;doorway;farewell",
  "?pose;?photograph;group photo;snapshot",
  "?water;?droop;houseplant;watering can;!wilted",
  "?greet;?coo;cat;baby talk;!squeaky",
];

function covers(assets, term) {
  const type = term.startsWith("?") ? "predicate" : term.startsWith("!") ? "state" : "noun";
  const word = term.replace(/^[?!]/, "").toLowerCase();
  const types = (assets.indexes.lexical[word] || []).map(
    (id) => assets.tables.types[assets.entities.concepts[id][1]],
  );
  if (type === "predicate") return types.some((t) => t === "action" || t === "behavior") ||
    assets.indexes.verbnetByVerb[word] !== undefined;
  if (type === "state") return types.some((t) => t === "state" || t === "sensory_experience");
  return types.some((t) => !["action", "behavior", "state"].includes(t));
}

assert.equal(vocabulary.length, families.length);
const previous = process.argv[2] ? JSON.parse(readFileSync(process.argv[2])) : undefined;
const coverage = {};
for (const [index, family] of families.entries()) {
  const number = Number(family.id.match(/^sit_([0-9]+)_/)?.[1]);
  assert.equal(number, index + 1, family.id);
  const words = vocabulary[index].split(";");
  const category = coverage[family.cat] ??= { families: 0, total: 0, covered: 0, prior: 0 };
  category.families++;
  category.total += words.length;
  category.covered += words.filter((word) => covers(bundle, word)).length;
  if (previous) category.prior += words.filter((word) => covers(previous, word)).length;
}
assert.equal(Object.keys(coverage).length, 24);

const examples = [
  ["She avoids the saucepan.", "avoids", "the saucepan", "avoid"],
  ["She drapes her shirt on the chair.", "drapes", "her shirt", "drape"],
  ["She misplaces her reading glasses.", "misplaces", "her reading glasses", "misplace"],
  ["He loads the dishwasher.", "loads", "the dishwasher", "load"],
  ["She spends an hour doing her makeup.", "doing", "her makeup"],
  ["He tastes the pasta sauce.", "tastes", "the pasta sauce", "taste"],
  ["She sips her tea.", "sips", "her tea", "sip"],
  ["He hogs the duvet.", "hogs", "the duvet", "hog"],
  ["She sets the wake-up alarm.", "sets", "the wake-up alarm"],
  ["He retells his anecdote.", "retells", "his anecdote", "retell"],
  ["She squawks very loudly.", "squawks", undefined, "squawk"],
  ["He watches the cartoon.", "watches", "the cartoon"],
  ["She watches the documentary.", "watches", "the documentary"],
  ["He checks the takeaway menu.", "checks", "the takeaway menu"],
  ["She dances very slowly.", "dances", undefined, "dance"],
  ["He hums very loudly.", "hums", undefined, "hum"],
  ["She refreshes her email every thirty seconds.", "refreshes", "her email", "refresh"],
  ["He rewatches the sitcom.", "rewatches", "the sitcom", "rewatch"],
  ["He keeps his suitcase by the door.", "keeps", "his suitcase"],
  ["He buys a coffee mug.", "buys", "a coffee mug", "buy"],
  ["She overpacks her suitcase.", "overpacks", "her suitcase", "overpack"],
  ["He stacks coffee mugs on the desk.", "stacks", "coffee mugs", "stack"],
  ["She photographs the group.", "photographs", "the group", "photograph"],
  ["He leaves the houseplants on the windowsill.", "leaves", "the houseplants"],
];

assert.equal(examples.length, Object.keys(coverage).length);
let outsideActionList = 0;
for (const [text, predicate, object, indexedLemma] of examples) {
  const event = interpretReframeSemantics(text).canonical?.groundedEvent;
  assert.equal(event?.predicate, predicate, text);
  assert.equal(event.directObject, object, text);
  if (indexedLemma) {
    assert.equal(event.predicateLemma, indexedLemma, text);
    assert.ok(event.predicateEvidence.some((candidate) => candidate.lemma === indexedLemma), text);
    if (!isCanonicalActionWord(predicate)) outsideActionList++;
  }
}
for (const [word, type] of [
  ["refreshes", "predicate"], ["spent", "predicate"], ["makeup", "noun"], ["outfits", "noun"],
  ["shoelaces", "noun"], ["bicycles", "noun"], ["sticky", "state"],
]) {
  assert.ok(covers(bundle, (type === "predicate" ? "?" : type === "state" ? "!" : "") + word), word);
}
assert.ok(getIndexedPredicateCandidates("refreshes").some(({ lemma }) => lemma === "refresh"));
assert.equal(interpretReframeSemantics(examples[16][0]).proposition.frequency, "every thirty seconds");
assert.ok(outsideActionList >= 10);
console.table(coverage);
console.log(`${outsideActionList} extracted new predicates are outside the hardcoded action list`);
console.log(`24/24 production semantic substitutions across 24 categories, ${families.length} families audited`);
