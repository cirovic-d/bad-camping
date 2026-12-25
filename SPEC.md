# Bad Camping: full game spec

<context>
Build a complete first-person co-op hunting game for 1 to 4 friends that runs in the browser. "Bad Camping" is a working title, so keep it in one constant.

The premise: friends go camping in a forest. A meteor carrying a mutagen fell nearby and some animals changed. The players do not know this. They think they are on a normal hunting trip, and they work it out from strange tracks, torn carcasses and the odd stories of a man who buys meat in the woods.

What makes it fun, in order of importance:
1. Being stupid together: throwing a television at a friend, dragging a friend's body to the campfire, screaming over proximity chat.
2. Solving riddles: the vendor never says what to do. The group argues about what his story meant, prepares, and is terrified when it works.
3. A clear climb from a knife to a sniper rifle.

The players are a small group of friends on ordinary Windows PCs and laptops. The owner is a student who will keep extending the game, so the code must be easy to read and content must be easy to add.
</context>

<how_to_work>
This is a one-shot build. Nobody is available to answer questions. When something is not specified, choose the option that is most fun and simplest to build, note it in `DECISIONS.md`, and continue.

- Build the entire game in this spec. Work in the milestone order below and commit after each milestone. A milestone is done when its checks pass.
- Your context will be compacted automatically, so do not stop early or shrink the scope because of context or length. Keep `PROGRESS.md` current (done, in progress, next, known bugs). After a compaction, read `PROGRESS.md`, this file and the git log before continuing.
- Do not leave stubs, TODOs or "coming soon" content. If something truly cannot be done, finish everything else and state it plainly in the final report.
- Before you call a visual or a mechanic finished, look at it. Take screenshots with Playwright and software WebGL, open them, and compare them critically with the `<art>` section.
- Never weaken or delete a check to make it pass. Fix the game.
- Use subagents only for independent work such as the final review.
- You are running in a cloud session whose machine can be reclaimed, and anything not pushed is then lost. If the session has a GitHub repository, commit and push to your session branch after every milestone and before any long pause. Do not push to the main branch, open or merge a pull request, deploy or create accounts. The owner does that.
- Use the Chrome that is already installed (`CHROME_PATH`, usually `/usr/bin/google-chrome`) through `playwright-core` instead of downloading a browser. Run long commands in the background or in parts, because foreground commands time out.
- If a download or command is blocked, use the fallback given here or find another legitimate way. Do not repeat a blocked command.
</how_to_work>

<tech>
- Plain JavaScript ES modules, Vite, three.js, `@dimforge/rapier3d-compat`, PeerJS. No TypeScript, no UI framework, no game engine. Current versions: three 0.188, rapier3d-compat 0.21, peerjs 1.5.5, vite 8. Check the installed packages' own types and docs instead of relying on memory of older APIs.
- The output is a static site in `dist/` with relative paths (`base: './'`), playable from any static HTTPS host. No backend of our own.
- All scripts must work on both Windows and Linux.
- Write simple code: small functions, clear names, files under roughly 400 lines, comments only where the reason is not obvious.
- All tunable content lives in data files: `src/data/animals.js`, `weapons.js`, `items.js`, `bosses.js`, `riddles.js`, `difficulty.js`, `strings.js`. Adding a normal animal, an item or a weapon that uses existing behaviour should require only a data entry and a model function.
- `src/sim/` holds the game rules with no DOM, no three.js and no audio, so it runs headless in Node. It steps at a fixed 30 Hz. Rapier may run inside it. `src/client/` renders, plays sound and reads input.

Suggested layout: `src/sim`, `src/net`, `src/client`, `src/models`, `src/audio`, `src/ui`, `src/data`, `tests`, `public/audio`.
</tech>

<multiplayer>
- One player hosts and gets a 5-character party code without confusing characters (no 0/O, 1/I/L). Friends type the code or open a link containing `#CODE`. There is a copy button for both.
- The host runs the simulation. Guests send inputs and receive snapshots. Joining during a game works: a tent for the new player appears at camp.
- Guests predict their own movement and reconcile smoothly with the host. Their own walking, looking, jumping and firing effects must feel instant at 150 ms ping. Other entities are interpolated.
- Send state at 15 to 20 Hz, compact, and only for entities that changed or are awake. Use an unreliable channel for snapshots and a reliable one for events, inventory, money and dialogue.
- The host decides damage, drops, money, inventory changes and doors. Two players grabbing the same item must never duplicate it.
- If a guest drops out, their character lies down asleep and their belongings stay. They get them back when they rejoin. If the host leaves, guests see a clear message and return to the menu.
- Show readable errors for a wrong code, a full party, a failed connection and a denied microphone. Keep ICE servers in one config file.

Known traps:
- Browsers throttle `requestAnimationFrame` and timers in background tabs. If the host alt-tabs, the game would freeze for everyone. Drive the host's simulation tick from a Web Worker timer.
- Ctrl+W closes the tab, so crouch must not be on Ctrl by default. Use C. Add a `beforeunload` warning during a game.
- In Chromium, a remote WebRTC audio stream is silent in Web Audio unless it is also attached to a muted `<audio>` element.
- The microphone needs HTTPS or localhost. Audio needs a user gesture before it starts.
- Use a local PeerServer (npm `peer`) in the automated tests so they do not depend on the public one.

Proximity voice:
- Peer-to-peer voice through a `PannerNode` placed at the speaker's head. Clear up to 8 m, fading to silence at 35 m, with a low-pass filter over distance and slight forest reverb.
- Open microphone or push-to-talk (V), chosen in settings. Mute key (M). The speaking player's mouth moves with volume.
- Downed players can still be heard. Dead players are heard from their body.
- Loud voices count as noise in the game (see `<hunting>`). Each client sends only a loudness number to the host for this.
</multiplayer>

<world>
One fixed, hand-composed map of about 400 x 400 m, bordered by steep rock and dense forest so there is no visible edge. Loot and animals vary, places do not. Every area must be recognisable by its silhouette:

- **Campsite**, near the middle: one tent per current player around a single fire with a grill, log seats, a parked van, a trophy post.
- **Signpost** at the edge of camp, pointing down a path to the vendor.
- **Vendor's hut**, about 55 m from camp, a 10 second run. Crooked, full of clutter, with a counter and a workbench.
- **Stump clearing**, **hanging oak**, **swamp**, **cave**, **watchtower**, **lake with a jetty**, **stone circle**, **abandoned campsite**, **meteor crater** in the far corner, and the **forest road**, blocked by fallen trees wrapped in strange roots.

Trails connect the places, with worn wooden signs that name them. The nearer the crater, the stranger the forest: glowing fungus, purple and teal plants, bent trees, floating spores, fewer birds.

**Discovery is staged.** Day 1 is an ordinary, sunny hunting trip. During night 1 there is a distant call that is almost, but not quite, an animal. From day 2 on, players find a torn carcass, oversized tracks and scratched trees. Neither the menu, the UI nor any text says "boss", "mutant" or "quest". The game must not explain itself.

**Time.** Day (06:00 to 20:00) lasts 12 real minutes and night (20:00 to 06:00) lasts 6. Show a small clock on the HUD, because riddles depend on it. Dawn, noon, dusk and night each need a distinct light. Night must be dark enough to be scary and bright enough to play, with a moon, campfire light and a hand lantern each player owns from the start.

**Sleep.** Each player can lie down in a tent at night. When every living player is in bed, time skips to 06:00. Dead and disconnected players do not block it. If a full bait is ready somewhere, sleep ends one in-game hour before its time instead (the earliest one, if there are several), with the line "You can't sleep. Something is out there." The players may also stay up, because different animals come out at night.
</world>

<camp_and_items>
- Each tent has a 12-slot chest and a 6-slot cooler. Both are open to everyone.
- **Player inventory:** 6 slots on a hotbar plus an ammo pouch that lists every calibre and its count. The bayonet has its own fixed place and cannot be lost, sold or dropped. Small identical items stack.
- **Big items** (a television, a deer carcass, a friend's body) are carried in both hands, slow you down and block weapons.
- **Meat** is one item type per animal, raw or cooked. Raw meat spoils one in-game day after harvest unless it is in a cooler. Spoiled meat turns green, attracts flies and cannot be eaten or sold for more than a coin. It looks like trash. It is not trash (see `<riddles>`).
- **Cooking:** place raw meat on the grill, watch it brown, take it off in time. Burnt meat heals less. Cooked meat heals 35, burnt 10, raw 5. There is no hunger. Food only heals.
- **Junk to find and sell**, about 20 kinds with a real model each, such as an old phone, wallet, shovel, television, gold coin, ring, garden gnome, boot, toaster, trumpet, road cone and bowling ball. Respawn some each morning in believable spots. Items that make a noise should make it when thrown.
- **Every item has the same style of tooltip: name, weight class, price.** Nothing marks an animal part as special. The vendor buys animal parts too. The game never warns the player about selling them.
- **A riddle can never become impossible.** Animals respawn out of sight, away from players. Every species needed for an unsolved riddle keeps a minimum population. A part's drop chance starts at 50 percent and rises 15 points after each miss of that part, then resets on success. In solo play the starting chance is 70 percent.
- Rare items for the secret ending cannot be sold (the vendor goes quiet and refuses) and return to where they were earned if lost.
</camp_and_items>

<hunting>
| Animal | HP | Behaviour | Can drop besides meat |
|---|---|---|---|
| Rabbit | 15 | fast, zigzags, hides in burrows | foot, pelt |
| Frog | 5 | hops into water, swamp and lake only | eye, legs |
| Pheasant | 12 | bursts out of grass and flies off | tail feather |
| Fox | 35 | sneaks, steals meat left on the ground | tail, pelt |
| Deer | 80 | herds with a lookout, fastest runner | antler, hide |
| Boar | 120 | charges when hurt or cornered | tusk, hide |
| Wolf | 60 | night, hunts in packs of 2 to 3, afraid of fire | fang, pelt |
| Owl | 15 | night, silent, sits high in trees | owl feather, claw |
| Bat | 5 | night, flutters around lights | wing |

- Health and speed follow size. Animals react to sight, sound and being hit, and they also react to each other: wolves hunt deer and foxes hunt rabbits.
- **Harvesting** needs the bayonet and a short hold on the carcass. Each part rolls its own chance, so a carcass does not give everything. One rabbit gives at most one foot and one deer at most one antler. Animals ragdoll when they die and can be carried, dragged and thrown.
- **Noise matters.** Approximate radius: crouch 3 m, walk 8, sprint 18, loud voice up to 25, pistol 70, Uzi 90, double barrel 110, hunting rifle 120, sniper 160. Noise scares prey and draws predators at night. This keeps the silent bayonet useful to the end.
</hunting>

<weapons>
| Weapon | Role | Starting numbers |
|---|---|---|
| Bayonet | starter, silent, harvests | 20 damage, double from behind, sharpened by the vendor in 3 steps to 45 |
| Pistol | first gun, cheap, accurate | 22 damage, 12 rounds, about $150 |
| Double barrel | huge damage up close, knocks the shooter back | 9 pellets of 11, 2 shells, about $400 |
| Uzi | fast and wasteful | 11 damage, 30 rounds, about $650 |
| Hunting rifle | medium range, iron sights | 70 damage, 5 rounds, about $900 |
| Sniper | highest damage, hardest to use | 170 damage, 1 round, scope sway, hold breath with Shift, slow bolt, about $1800 |

Guns have falloff, recoil, reload animations with visible hands, muzzle flash, shells and impact effects per material. Ammo is bought from the vendor and shown in the pouch. The vendor also sells one upgrade for each gun, such as a bigger magazine or a steadier scope.

Bullets hurt friends for 25 percent damage, and the host can turn this off before the game. Thrown items never hurt friends. They knock them over.

Tune prices so that a pair of average players buys the pistol by the end of day 1 and the sniper at around the fourth trophy.
</weapons>

<feel_and_physics>
The reference for feel is How to Fish: silly, loose, physical. Take the feel, not its assets, characters, names or jokes.

- First person with visible hands, sleeves and feet. Movement has acceleration, momentum, landing weight, gentle bob, coyote time and jump buffering. Walk 3.8 m/s, sprint 5.5 m/s, with stamina that recovers fast.
- **Everything loose is a physics object.** Pick up with E, hold right mouse to charge a throw. Heavier items fly shorter and hit harder. A direct hit makes a friend stumble, and a heavy hit makes them ragdoll for about 1.5 seconds with a funny sound, then stand up by themselves.
- Players and animals ragdoll on death, explosion-like hits and big falls. The host syncs the body's position and each client simulates the limbs.
- Friends are visible with arms that hold the real item, heads that follow where they look, and eyes that widen when they are hurt or scared.
- Limit active bodies, let them sleep, and clean up shells and gore so long sessions stay smooth.

**Down and death**
1. At 0 HP a player is downed. They can crawl and talk. A friend holds E for 4 seconds to help them up.
2. If nobody comes in time they die, and spectate friends.
3. The body stays. Friends can carry it to the campfire and revive the player there with a 6 second hold, at any time. A dead player also wakes up alive in their tent the next morning, so nobody sits out for long.
4. If everyone is dead, the team wakes at camp the next morning and loses some money. Carried items stay where they fell. If this happened in a creature fight, the creature disappears and the bait must be gathered again (see `<difficulty>`).
5. A solo player gets back up alone a limited number of times per day.
</feel_and_physics>

<vendor>
Uncle Rade: tall, bent, too friendly, one glove he never takes off. He buys everything, sells weapons, ammo and upgrades, sharpens the bayonet, and tells stories.

- He speaks in a mumbled made-up voice with subtitles. Build it from short recorded or processed vocal sounds. It must not sound like beeps.
- Selling is physical: put things on the counter, he inspects them, comments, and pays. Give him at least 60 short lines: reactions to particular items, times of day, wounds, dead friends and being hit by a thrown object.
- He tells one new story per day while stories remain, and repeats old ones on request. Rabbit, frog and deer come first in random order. Bear and owl follow after two trophies.
- Told stories are written into a shared **journal** (J) in his words, with a sketch, for the whole team. The journal never translates the story into a task.
- **Foreshadowing:** his hut is locked and dark at night, he is never seen outside after dark, he changes the subject when the meteor comes up, animals fall silent near him, and he never eats.
</vendor>

<riddles>
Each new game rolls the count, the place and the time for every creature from its allowed values, then builds a story that hints at all of them. Friends who have finished the game cannot simply repeat the answers. The story must allow a careful listener to work out the item, the number, the place and the time. It must never say "bring", "collect" or "place".

Example, in the style wanted: *"Every night, when both hands point up, twelve rabbits go missing. I counted. In the morning they're back by the big stump, and each one is a foot short. Something out there keeps them. For luck, I suppose."* This means 12 rabbit's feet, the stump clearing, midnight.

| Creature | Bait | Count | Place options | Time |
|---|---|---|---|---|
| Rabbit | rabbit's feet | 10 to 14 | stump clearing, stone circle, abandoned campsite | midnight |
| Frog | frog eyes | 5 to 8 | swamp altar, jetty, sunken boat | dusk |
| Deer | antlers | 3 to 5 | hanging oak, stone circle, ridge | dawn |
| Bear | **spoiled** meat | 4 to 6 | cave, van wreck, fallen giant tree | noon |
| Owl | owl feathers | 6 to 9 | watchtower, lightning-struck tree, hut ruin | deep night, 02:00 |

- Write at least three story variants per creature, with different clues for number, place and time.
- Bait can be put down earlier. Each place has a subtle natural spot for it, such as a hollow or a flat stone. Correct progress gets a small sensory answer: wind stops, birds go quiet, a stone hums. A wrong item gets nothing.
- The creature comes when the full bait is there, the time window opens (about one in-game hour) and a living player is within 40 m. If nobody is there, the bait stays for the next day.
- Extra items beyond the count are not consumed.
</riddles>

<creatures>
Each fight lasts about 3 to 5 minutes, has readable wind-ups, a weak spot, two phases and one moment that rewards teamwork. HP scales by players: x1, x1.6, x2.1, x2.6. Every fight must be fair and winnable solo. Damage and wind-up depend on difficulty.

1. **Old Lucky (rabbit)**, size of a car, hung with stolen feet. Digs, and a moving ridge of earth shows where it will burst out. Leaps and slams. After a missed burst it is stuck for a few seconds with its belly exposed.
2. **Mother Croak (frog)**. Grabs with her tongue. A swallowed player is inside her, sees a dark wobbling stomach, can stab from within, and is freed when friends deal enough damage. Solo, the stabbing alone is enough. Spits thrown items back.
3. **The Crown (deer)**, with antlers like a tree. Charges in long lines. Dodge so that it hits a trunk and its antlers stick, which opens the weak spot on its neck. Calls ghostly deer in phase two.
4. **Rotgut (bear)**. A slow tank that knocks over trees and throws logs. Eats meat thrown to it and stops for a moment, so food is a tactical tool. Its glowing belly is the weak spot.
5. **The Quiet (owl)**. Puts out lanterns and the campfire in the area and hunts by sound: sprinting, shooting and **real voices over the microphone** draw it. A thrown noisy item distracts it. Two huge eyes appear before each dive.

**Trophies.** Each creature leaves one trophy. Hung on the post at camp, it gives the whole team a permanent ability and one of the root knots on the forest road withers:
- Rabbit: higher jump and no fall damage.
- Frog: pull items from 10 m away.
- Deer: 15 percent faster sprint that barely uses stamina.
- Bear: +40 maximum health and big items no longer slow you down.
- Owl: night vision on a key.

**First ending.** With all five trophies the road is clear and the team can drive away in the van. Play a short ending and credits with silly team statistics, then allow continuing. The last shot shows the vendor's window lighting up.

**Secret ending.** After three trophies, three torn journal pages can be found, each hinting at one legendary animal:
- **Unicorn**: only by the lake in dawn fog, flees from any noise, drops a horn.
- **Centaur**: among the deer near the stone circle at dusk if no shot was fired for three in-game hours, fights with a spear, drops a horseshoe.
- **Cerberus**: at the crater at night, needs three pieces of cooked meat, one per head, or it attacks, drops a paw.

With all three, the hut's door stands open at night and the light is on. When they are laid on the counter, Uncle Rade takes off his glove. **He is the final creature.** Three phases in which he uses attacks from all five creatures and throws the very junk the team sold him during this game. Defeating him gives the true ending, a golden bayonet and modifiers for new games such as low gravity, big heads and permanent night.
</creatures>

<difficulty>
The host picks the difficulty before the game starts, on the same screen as the friendly fire toggle. Normal is the default. It is meant to be roughly 35 percent easier than How to Fish, whose creature fights many players call too hard, especially alone. Treat Hard as that level.

| | Relaxed | Normal | Hard |
|---|---|---|---|
| Enemy damage | x0.6 | x0.8 | x1.0 |
| Enemy health | x0.65 | x0.8 | x1.0 |
| Wind-up time | x1.4 | x1.2 | x1.0 |
| Time to rescue a downed friend | 90 s | 60 s | 40 s |
| Bonus to part drop chance | +15 points | +5 points | 0 |
| Money lost when all die | 0 | 20% | 35% |
| Bait after a lost fight | half returned | used up | used up |
| Solo self-revives per day | 2 | 1 | 0 |

Describe each choice in one plain sentence. The host can lower the difficulty later from the pause menu.
</difficulty>

<art>
Make visuals look better. Be ambitious here: this game should look like a small team made it with care.

**The look.** Childlike low poly with character, the family that How to Fish belongs to. Its store screenshots show: large flat-shaded facets, almost no texture detail, solid slightly dusty colours, long heads that run into thick necks, bulging white eyes with tiny pupils, worried mouths, big clumsy hands, soft sun with long shadows, a blue haze over distance, a light vignette, and a small white HUD with a wobbly hand-cut font. Build an original world in that spirit with our own campers, animals, colours and logo.

**Models are built in code.** Avoid the usual result of code-made models, which is boxes and spheres stuck together. Build bodies as lofts: rings of 6 to 8 points along a curve with changing radius and slight irregularity, merged into one mesh with vertex colours and flat shading. Give each animal its own silhouette, gait, and one funny flaw, such as a deer with eyes pointing in different directions. Animate with simple bones or procedural motion: squash, delay in ears and tails, blinking.

**Characters.** Players choose body colour, outfit, hat and face from about 6 options each in the menu, and can change it during the game at a mirror in camp.

**Forest.** At least 5 tree types, 3 bushes, ferns, tall grass that moves in the wind and parts around players, mushrooms, logs, rocks and leaf piles. Compose clearings, paths and sight lines so it does not look evenly scattered.

**Light.** One shadow-casting sun or moon, a hemisphere light, coloured height fog, warm emissive windows and fire, subtle bloom and a colour grade per time of day. Keep a fixed pool of point lights and move them. Changing the number of lights makes three.js recompile materials and causes stutter.

**Creatures** must be frightening and slightly ridiculous. Mutated growth is teal and purple and appears nowhere else early in the game.

**Violence** is cartoonish: chunky red pieces, no realistic wounds, with a setting to turn blood into leaves.
</art>

<ui>
No generic AI web look. That means no gradient cards, glass panels, rounded pill buttons, purple glow, emoji, icon library or system font. Use a hand-drawn font with an open licence, bundled locally, and draw icons yourself as simple SVG shapes.

**Main menu.** The background is the real game world, live: the camp at early morning with fog between the trees, a slow camera sway, and an animal that wanders past now and then. The title is huge, top left, made of thick uneven hand-cut off-white letters. Beneath it stands the wooden signpost from the game with one arrow plank per choice: Host, Join, Play alone, Settings, Credits. Planks are weathered grey-white with dark hand lettering, at slightly different sizes and angles. On hover a plank swings out, turns campfire orange and knocks like wood. No panels and no other clutter. The inspiration is PEAK's signpost menu: take the idea, not its lettering, layout or art.

**Lobby.** The party's characters sit around the campfire. The party code is carved into a plank. The difficulty and options are notes pinned to a board.

**HUD.** As little as possible: health, hotbar, ammo for the current gun, money, clock. White, small, hand-drawn. Damage numbers and pickup text are small floating words in the world.

**Other screens.** The vendor's counter, chests and the journal are objects in the world with a light overlay, not web tables. The pause menu uses the same planks. Hints for keys appear only in context and only the first few times.

**Settings,** saved locally:
- Mouse sensitivity, separate aiming and scope sensitivity, invert Y, field of view.
- Volumes for master, effects, nature, music and voices. Microphone device, open mic or push-to-talk, input level meter.
- Quality preset (low, medium, high), render scale, shadows, view distance, frame limit, FPS display, fullscreen.
- All keys rebindable.
- Screen shake, head bob, subtitles, text size, blood on or off.
- Language: English only, but every string comes from `strings.js` so Serbian can be added.

Default keys: WASD, Shift sprint, C crouch, Space jump, E interact, left mouse use, right mouse aim or charge a throw, G drop, R reload, 1 to 6 slots, Q bayonet, F lantern, J journal, V talk, M mute, Esc pause.
</ui>

<audio>
Sound carries this game, and it must not sound synthetic. Do not use oscillator beeps or generated noise for nature, animals, footsteps, guns or UI. Use real recordings.

**Sources.** Use CC0 recordings only. The best source is bigsoundbank.com, where files are CC0 and need no account. Search with `https://bigsoundbank.com/search?q=<word>`. A result page ends in `-sNNNN.html`, and its player loads `https://bigsoundbank.com/UPLOAD/mp3/NNNN.mp3`. Useful ones already found: 0137 and 2889 feet in leaves, 3085 forest, 1763, 1764 and 0429 tawny owls, 1400 barn owl hiss, 0819 one frog, 0998 frogs, 0691 pond in a field. Fetch files one at a time and only those you use. If something is missing, use CC0 items on OpenGameArt or Wikimedia Commons, and check the licence on each page. Record file, page URL, author and licence in `CREDITS.md`.

Before milestone 1, test that one file downloads from bigsoundbank.com. If the host is blocked by the environment's network settings, say so in one short message at once, name the domain, and continue with everything else, trying again at milestone 4.

If a sound cannot be downloaded, reuse and reshape a real recording you already have. List every sound still missing in the final report. Do not quietly fill the gap with synthesis.

**Needed:** day, dusk and night forest beds, wind in trees, water, campfire, sizzling meat; footsteps on leaves, grass, dirt, wood and water; rustling bushes, cloth, breath; calls, pain and movement for every animal; shot, distant shot, reload, empty click and shell for each gun; knife, harvest, impacts per material; pickups, coins, wooden UI sounds; the vendor's voice; all six creatures.

**Processing.** Trim silence and level loudness. Use `ffmpeg` if present, otherwise store start and end offsets and gain in a JSON file and apply them at runtime. Give frequent sounds at least 4 variations, with random pitch and volume, and never play the same one twice in a row. Creature voices are layered real animal recordings, slowed down, reversed and distorted. Position sounds in 3D with distance filtering, and give shots an echo from the forest. Loops need a crossfade.

**Music** is rare: a sparse acoustic theme in the menu, silence with nature while exploring, percussion and low drones in creature fights. Build it from CC0 recordings or sampled instruments. An old radio in camp can play it.
</audio>

<saving>
The host's game saves in IndexedDB each morning, on leaving, and after each trophy: world, riddles, chests, money, difficulty, and every player's belongings by a persistent player ID. Three slots, with export and import to a file. A full playthrough should take 4 to 6 hours.
</saving>

<performance>
Aim for 60 FPS at 1080p on a GTX 1050 class laptop at medium quality, and well above that on a strong PC, so render at the display's refresh rate with interpolation between simulation steps. Use instancing and distance levels for vegetation, merged static geometry, under about 300 draw calls and 500k triangles in a typical forest view, and no allocations in hot loops. First load under 40 MB, with a loading screen in the game's style. Automated browsers often have no GPU, so report draw calls and triangles there and do not claim an FPS figure you could not measure.
</performance>

<milestones>
1. **Playable slice.** Host and join by code, prediction, voice, movement, camp, rabbit, bayonet, harvest, chest, cooler, fire, vendor buying and selling, one riddle, Old Lucky. Rough visuals are fine.
2. **Full game rules.** All animals, weapons, items, sleep, death, riddles, creatures, trophies, both endings, difficulty, saving.
3. **World and art.** The full map, all models, animation, light, weather, staged discovery.
4. **Sound and UI.** All recordings, menu, lobby, HUD, journal, settings, look editor.
5. **Balance and polish.** Bot playthroughs, tuning, performance, first-time player experience, edge cases.
6. **Review.** A subagent with fresh context compares the game with this spec, section by section, and lists missing or broken requirements only. Fix them and rerun everything.
</milestones>

<checks>
Create `npm run verify`. It builds the game, runs every check below and prints one line per check with PASS or FAIL and the measured value. It exits with a non-zero code on any failure. Split slow checks so they run in parallel.

1. **Build:** `dist/` works from a plain static server under a sub-path, with no console errors.
2. **Riddles:** for 500 random seeds every riddle has a valid item, count, place and time, all four are hinted in the story, and no story uses the words "bring" or "collect" or tells the player to place anything.
3. **No dead ends:** a bot that sells everything it finds for 10 days can still complete every riddle afterwards.
4. **Full playthrough:** headless bots reach both endings with 1, 2 and 4 players on every difficulty.
5. **Creature balance:** a deliberately mediocre bot that reacts in 350 ms and misses 40 percent of shots wins 60 to 80 percent of first attempts on Normal, over 80 percent on Relaxed and 30 to 55 percent on Hard, averaged over creatures and party sizes. No single Normal case falls below 45 percent.
6. **Economy:** the purchase timing in `<weapons>` holds for 2 average bots, and total playtime is estimated at 4 to 6 hours.
7. **Multiplayer:** four browser contexts join by code, move, trade items, throw, sleep, go down, revive and finish one creature fight. State matches on all four. Repeat with 150 ms delay and 2 percent loss simulated in the network layer.
8. **Voice:** with fake microphones, audio from one client arrives at another, is louder at 3 m than at 20 m, and is silent past 35 m.
9. **Items:** 1000 random grabs, drops, throws and trades by 4 clients never duplicate or lose an item.
10. **Host in background:** the simulation keeps its rate with the host's page hidden.
11. **Saving:** save, reload, export and import give the same state.
12. **Rules:** every row of the difficulty table, each sleep case, the drop chance rule and spoiling have a test.
13. **Assets:** every sound the code refers to exists, is a recording with an entry in `CREDITS.md`, and no oscillator is used.
14. **Budget:** draw calls, triangles and download size stay within the limits at 6 viewpoints.

Also save screenshots to `shots/`: menu, lobby, camp at four times of day, vendor, every animal, every creature, the crater, the HUD and settings. Look at each one. Redo anything that looks like a prototype, is too dark to read, clips, or resembles a generic website.
</checks>

<deliverables>
- The working game and `dist/`.
- `README.md` in Serbian (Latin script): how to run it, how to put it online for free with GitHub Pages or Netlify Drop, how to play with friends, how to add an animal, weapon and item.
- `.github/workflows/deploy.yml` for GitHub Pages, ready but not triggered by you. If GitHub rejects a push because of this file, save it as `docs/deploy.yml` and explain in the README where to put it.
- `DECISIONS.md`, `CREDITS.md`, `PROGRESS.md`.
- A final report in Serbian: the `verify` output, what was decided, what was not verified (real internet connections, real microphones and real GPU frame rates need the owner) and any known problems.
</deliverables>
