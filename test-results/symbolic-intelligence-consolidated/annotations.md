# Factual annotation audit

The copied 65 rows are the existing compact canonical oracle and matching source expressions. The original archived relation labels and free-text slot guesses are retained as historical evidence. The CBCG runner takes the event and edge fields only. Operators never receive the case ID, category, family, schema or archived creative cues. The same development reviewer checked all 65 source expressions against those fields and identified the following scope requirements. The original oracle was frozen across A–D to avoid confounding the experiment with a changed input.

| Family | Source facts and reading limits |
|---|---|
| 01 | Two sticky mugs by the tap after tea. No actor's intention or future washing status. |
| 02 | Egg cups washed, grill pan still greasy. No claim about why. |
| 03 | “Soaking” attributed to speaker. In basin since breakfast is separately observed. |
| 04 | Board scrubbed hard enough to rattle bowls. Bowls are effect-bearing entities, not scrubbing objects. |
| 05 | Wash and damp uniforms in drum until morning. No damage or odour. |
| 06 | Recycling sack forgotten on truck day. Collection and removal remain unconfirmed. |
| 07 | Drawer open by a hand's width after spoon taken. No claim the drawer stays open indefinitely. |
| 08 | His own shirt on chair, hanging is the unperformed alternative. |
| 09 | His trainers placed across doorway. Actual trips or blockage unknown. |
| 10 | Parcel opened and foam beside couch. No unsupported disposal schedule. |
| 11 | Throw bunched into a knot as episode ends. Temporal scope, not causality. |
| 12 | Both pockets, car keys, before each drive. Search does not imply omission or loss. |
| 13 | She moved passport herself and cannot recall which drawer. Avoid inventing passport location. |
| 14 | Earbuds sought and one is in his ear. Never both or someone else's ear. |
| 15 | Hall light still on after going to bed. Actual sleep not established. |
| 16 | Game show keeps playing while he goes outside. Other viewers unknown. |
| 17 | Different actors and opposing thermal actions. Cooling is the stated purpose of opening the window. |
| 18 | Empty jug returned to fridge. Do not claim refill, drinker or ownership. |
| 19 | Machine filled. Pressing start omitted, while forgetting is asserted. |
| 20 | Middle of tube squeezed and lid left off. These are concurrent facts, no force/outcome relation. |
| 21 | Dripping towel dropped by shower instead of hanging. Do not say it was hung. |
| 22 | Half-hour shower even when in a rush. Preserve condition, avoid a claim of lateness. |
| 23 | Drop of milk observed. “Milky” requested by narrator. Keep requester and preparer distinct. |
| 24 | Three bowls and two pans for a fried egg. Purpose does not imply that the egg was finished. |
| 25 | Eight tastings before bringing gravy. Preserve count and direction. |
| 26 | Reported negated preference, subsequent chips belong to narrator. Not proof of hunger or deception. |
| 27 | Last biscuit finished, checking skipped, narrator's preference unknown. |
| 28 | Carton returned with a mouthful. Neither empty nor full. |
| 29 | Snoring reaches narrator on landing. Do not infer a wake-up or room identity. |
| 30 | She rolls over asleep, blanket moves with her. Motives are unknown. |
| 31 | Chooses comedy and sleeps before credits finish. Order is not an inferred cause. |
| 32 | Awake, alarm still beeping while dressing. Other alarms not stated. |
| 33 | Five, one minute apart, every weekday. Purpose and wake-up outcome unknown. |
| 34 | Moves in silence before first coffee. No medical or cause claim. |
| 35 | Loud phone conversation and narrator reads beside her. No expressed distraction or request. |
| 36 | Voice increases at good bit. Baseline level not given. |
| 37 | Same camping story four times this month. Neither habitual forever nor unwanted by everyone. |
| 38 | Duck noise while both compare bills. No serious conflict. |
| 39 | Laughs at own pun before completing sentence. Future completion unknown. |
| 40 | Tears at comedy ending. Unknown whether sadness or laughter. |
| 41 | Visible upset at puppet losing hat within show. Fictional loss and observed reaction belong to different scopes. |
| 42 | One hour of videos about filing systems. No claim about competence or chores. |
| 43 | Claim about classification is attributed. Do not assert physiology or agreement. |
| 44 | A whole hour to settle on takeaway. Neither eating nor order placement stated. |
| 45 | Says any restaurant fine, then rejects first four. Four is count, not every option. |
| 46 | Long rhyming dog name and short one for narrator. No preference strength or insult. |
| 47 | Bow each dinner arrival. No claim about restaurant or who served it. |
| 48 | Finger tapping at desk for whole meeting. No anxiety inferred. |
| 49 | Singing about rinsing while rinsing. Keep lyrical content and actual action distinct. |
| 50 | Phone in dark bed beside narrator. No neglected conversation or sleep inferred. |
| 51 | Seventy open tabs on his laptop. Refuses closure. No actual closing on record. |
| 52 | Same sitcom each free evening. Frequency conditional, no claim about episode identity. |
| 53 | Thirty minutes explaining pencil springs. No unsupported expertise or patience. |
| 54 | Narrator at door while partner chooses shoes for fifteen minutes. No explicit missed departure. |
| 55 | Packs ten minutes before they have to leave. Leaving is required, not completed. |
| 56 | Another cup bought though mug shelf already overflowing. Prior possession and new purchase are distinct. |
| 57 | Bread is the intended item, half hour in cereal aisle. Bread purchase unknown. |
| 58 | Ignores satnav and takes longer route. Coordination is not proof of causation. |
| 59 | Six shirts for one night at sister's. Packing only, no changes of clothes actually observed. |
| 60 | He asks about weekend during narrator's work call. No inferred motive or resolution. |
| 61 | Leaves three empty mugs at back of desk. No fridge, return or duration. |
| 62 | Goodbye at door followed by twenty more minutes talking. Departure unconfirmed. |
| 63 | Fifteen photos as prerequisite before anyone eats. Eating itself unconfirmed. |
| 64 | Watering forgotten and leaves wilt. Avoid stating explicit causal link beyond the expression. |
| 65 | Dog greeting in squeaky voice on arriving home. No character judgment or claim about other greetings. |

Oracle limitations include possessives carried in surface arguments instead of normalized owner IDs, nested speech scope held in source spans, and untyped arguments in fragments like “rejects the first four.” The experiment preserves those limitations. It is not a complete semantic annotation corpus or a measurement of extraction accuracy on the 650-row or fixture sets.
