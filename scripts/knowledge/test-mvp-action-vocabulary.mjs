import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { interpretReframeSemantics } from "../../src/lib/reframe-generator.ts";
import { getIndexedPredicateCandidates, isCanonicalActionWord } from "../../src/lib/semantic-parser.ts";

const families = JSON.parse(readFileSync(new URL("../../knowledge/mvp-coverage/supported-situations.json", import.meta.url)));
const concepts = JSON.parse(readFileSync(new URL("../../knowledge/concepts/concepts.json", import.meta.url)));

// Audit fixtures in canonical family order. Only compiled concepts populate the runtime index.
const inventory = `
wash;rinse;wipe;rinse off;stack;clear away;put away;leave;tidy;dry;air-dry;scour
refuse;avoid;wash;scrub;handwash;scour;deal with;skip;delegate;ignore;leave behind;clean up
soak;leave;drain;submerge;fill;rinse;degrease;loosen;steep;immerse;empty;dunk
scrub;polish;buff;rub;wipe down;clean;disinfect;sanitize;scour;spray;shine;mop
load;unload;rewash;hang;dry;tumble-dry;wring out;peg out;fold;sort;iron;launder
forget;remember;empty;take out;drag;wheel;replace;recycle;sort;collect;bin;dispose of
open;close;shut;leave open;pull out;push in;slide;slam;latch;lock;unlatch;jam
drop;drape;hang up;fold;rearrange;pile up;put away;stash;throw;bundle;straighten;spread
kick off;slip off;remove;lace;unlace;untie;tie;scatter;trip;step over;line up;pair up
unpack;unbox;flatten;break down;collapse;crush;tear;cut;recycle;stack;unwrap;discard
straighten;fluff;plump;shake out;tuck;arrange;smooth;crumple;tangle;untangle;twist;roll up
look for;search;hunt;rummage;dig;check;pat;retrace;scan;locate;uncover;find
misplace;forget;lose;remember;stash;hide;set down;leave behind;recover;retrieve;return;displace
wear;carry;hold;look around;spot;notice;realize;reach for;pick up;grab;overlook;recognize
switch off;turn off;turn on;switch on;switch;flip;press;dim;brighten;illuminate;leave on;power down
watch;leave on;mute;unmute;pause;resume;restart;tune;turn down;turn up;switch over;power off
adjust;heat;cool;freeze;chill;set;lower;raise;crank up;dial down;warm up;ventilate
put back;return;finish;empty;replace;refill;top up;refrigerate;chill;store;restock;deplete
load;start;activate;run;stop;switch on;program;pre-rinse;rinse off;drain;wash up;reload
squeeze;press;twist;unscrew;screw on;cap;uncap;brush;floss;spit;recap;roll down
drop;hang;spread out;dry off;soak up;wipe up;dangle;carry;wring;discard;pick up;drape
shower;bathe;spend;wash hair;shampoo;condition;shave;brush out;style;comb;apply;scrub down
pour;add;measure;pour out;steep;brew;dilute;mix;stir;top off;scald;froth
overcomplicate;cook;prep;chop;slice;dice;crack;whisk;beat;fry;toast;boil
taste;sample;season;sprinkle;scoop;ladle;simmer;stir in;pour in;mix in;fold in;garnish
nibble;take;steal;pinch;snatch;share;offer;dip;peck;pick at;bite;devour
finish;eat;ask;claim;save;reserve;cut up;leave some;serve;dish up;polish off;consume
sip;leave;gulp;swallow;drain;drink up;chew;slurp;lick;suck;savour;snack
snore;burp;sneeze;hiccup;wheeze;snort;cough;gasp;belch;breathe;yawn;splutter
roll over;hog;pull;drag;steal away;wrap;unwind;squeeze;huddle;snuggle;curl up;tug
doze off;fall asleep;nod off;drift off;wake;awaken;dream;nap;drowse;rest;fall over;settle down
sleep through;snooze;oversleep;ring;beep;buzz;chime;sound;silence;dismiss;turn over;get up
set;schedule;reset;cancel;configure;change;synchronise;enable;disable;skip ahead;defer;postpone
wake up;shuffle;stumble;wander;stretch;rouse;stagger;perk up;blink;fumble;perk;drag oneself
speak;call;whisper;talk;shout;yell;blare;amplify;project;exclaim;raise one's voice;speak up
get louder;tell;relate;interrupt;interject;chime in;overlap;answer;respond;shush;hush;soften
retell;repeat;recount;recite;rehash;recall;describe;quote;remind;reiterate;ramble;digress
squawk;pull a face;grimace;guffaw;snicker;snigger;squeal;shriek;screech;hoot;whistle;imitate
joke;giggle;pun;quip;kid;wisecrack;tease;rib;jest;crack up;laugh;chuckle
cry;tear up;sob;weep;sniffle;blubber;wail;mope;mourn;reassure;console;comfort
get attached;empathise;root for;care about;relate to;identify with;cheer;worry;fret;react;feel;sympathise
watch;binge-watch;click;view;play;pause;fast-forward;rewind;skim;rewatch;zone out;switch channels
count as;argue;disagree;agree;insist;assert;debate;object;contradict;deny;maintain;dispute;dislike
deliberate;decide;choose;pick;select;consider;weigh;ponder;hesitate;dither;flip-flop;second-guess
veto;reject;decline;approve;accept;overrule;change one's mind;propose;suggest;dismiss;recommend;rule out
nickname;make up;invent;name;call;greet;coo;babble;murmur;mumble;praise;compliment
dance;celebrate;hop;skip;twirl;spin;wiggle;bounce;prance;cheer up;clap;high-five
tap;hum;fidget;drum;thump;snap;click;knock;rub;wiggle;jiggle;twitch
sing;narrate;improvise;chant;croon;harmonise;belt out;warble;yodel;bellow;rhyme;ad-lib
scroll;refresh;unlock;lock;swipe;type;text;message;upload;download;post;share online
hoard;close;open;bookmark;pin;unpin;minimise;maximise;delete;archive;restore;log out
rewatch;stream;replay;resume;repeat;restart;download;queue;catch up;tune in;record;skip back
explain;tinker;repair;fix;assemble;compare;test;collect;build;take apart;upgrade;customise
wait;get ready;stand;linger;pace;hang around;hurry;rush;arrive;depart;leave home;stall
pack;rush;zip;unzip;stuff;cram;bundle up;get dressed;dress;undress;tie up;fasten
buy;collect;shop;purchase;splurge;order;afford;pay;save;budget;overspend;return for a refund
browse;wander;shop around;look around;stroll;compare prices;window-shop;pick up;grab;fetch;retrieve;peruse
navigate;detour;brake;accelerate;drive;steer;signal;indicate;merge;turn around;reverse;park
overpack;pack;wear;layer;fold;roll;compress;weigh;carry;haul;lug;travel
interrupt;concentrate;focus;distract;disturb;study;read;write;work;type up;listen;put on
stack;tidy;organise;organize;rearrange;declutter;clear out;file;sort out;accumulate;gather;distribute
linger;say goodbye;farewell;see off;wave;hug;kiss;chat;visit;accompany;walk out;part
pose;photograph;snap;shoot;film;frame;crop;edit;retake;line up;smile;grin
water;droop;wilt;overwater;repot;prune;trim;transplant;mist;fertilise;feed;sprout
greet;coo;pet;stroke;cuddle;scratch;pat;meow;purr;bark;whimper;soothe
`.trim().split("\n").map((row) => row.split(";"));

assert.equal(families.length, 65);
assert.equal(inventory.length, families.length);
const byCategory = new Map();
const covered = (lemma) => getIndexedPredicateCandidates(lemma).length > 0;
for (const [index, family] of families.entries()) {
  assert.ok(inventory[index].filter(covered).length >= 8, family.id);
  const category = byCategory.get(family.cat) ?? new Set();
  inventory[index].forEach((lemma) => category.add(lemma));
  byCategory.set(family.cat, category);
}
assert.equal(byCategory.size, 24);
const allLemmas = new Set(inventory.flat());
const added = concepts.filter((concept) => concept.id.startsWith("c_pg_mvp_action_"));
const forms = new Set(added.flatMap((concept) => concept.inflections));
for (const concept of added) {
  assert.ok(allLemmas.has(concept.canonicalName), concept.canonicalName);
  for (const form of [concept.canonicalName, ...concept.synonyms, ...concept.inflections]) {
    assert.ok(getIndexedPredicateCandidates(form).some((candidate) => candidate.lemma === concept.canonicalName), form);
  }
}

const cases = [
  ["She sprinkles two pinches of pepper over the pasta.", "sprinkles", "sprinkle"],
  ["He dislikes bitter chocolate.", "dislikes", "dislike"],
  ["She hiccups repeatedly.", "hiccups", "hiccup"],
  ["She replays the same song six times.", "replays", "replay"],
  ["She compares four different brands of cereal.", "compares", "compare"],
  ["He unlocks his phone every ninety seconds.", "unlocks", "unlock"],
  ["He brakes very abruptly at traffic lights.", "brakes", "brake"],
  ["She spends an hour seasoning the soup.", "seasoning", "season"],
  ["She takes ten minutes to unlock her phone.", "unlock", "unlock"],
];
for (const [input, surface, lemma] of cases) {
  const { canonical, proposition } = interpretReframeSemantics(input);
  assert.equal(isCanonicalActionWord(surface), false, surface);
  assert.equal(canonical?.groundedEvent?.predicate, surface, input);
  assert.equal(canonical.groundedEvent.predicateLemma, lemma, input);
  assert.equal(proposition?.primaryAction, surface, input);
}

console.log(JSON.stringify({
  categories: Object.fromEntries([...byCategory].map(([cat, lemmas]) => [cat, [ [...lemmas].filter(covered).length, lemmas.size ]])),
  inventoried: allLemmas.size,
  indexed: [...allLemmas].filter(covered).length,
  added: added.length,
  inflectedForms: forms.size,
  functionalCases: cases.length,
}));
