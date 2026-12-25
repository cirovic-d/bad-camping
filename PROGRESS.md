# Progress

Read this first after a break, then `SPEC.md` and `git log`.

## Done
- Data for every item, weapon, animal, creature, riddle, shop offer, place and line of text (`src/data`).
- The whole rule set without a screen (`src/sim`), saving included.
- Networking (`src/net`): host authority, snapshots, prediction, PeerJS links, simulated bad links for tests.
- Font, all models (items, camp, hut, landmarks, animals, legends, campers, hands, six creatures) and their animation.
- Renderer: sky, light by time of day, forest, grass, water, quality levels, screen moods.
- Client game loop (`src/client/play`) with views for everything the simulation knows. It runs in Chrome.
- Audio engine and voice chat (`src/audio`), not yet heard with real files.

## In progress
- Sounds: cutting CC0 recordings (`tools/sounds`), then `src/data/sounds.js` and `CREDITS.md`.

## Next
- HUD, menus, journal, settings, camp mirror, loading screen (`src/ui`), `index.html`.
- Both endings on screen, music and ambience director.
- Play everything in the browser and fix what breaks.
- `npm run verify` with its 14 checks, `npm run shots`, balance, README, CREDITS, deploy workflow, final review.

## Known bugs
- Camp fire smoke is too dark and chunky. Lowest spruce skirts hang into the paths. Dawn mist is thick.
- The meteor in the crater can not be seen from the rim.
