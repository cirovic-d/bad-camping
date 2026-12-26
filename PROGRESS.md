# Progress

Read this first after a break, then `SPEC.md` and `git log`.

## Done
- **Milestone 1, playable slice.** Networking with host authority and prediction, camp, forest, animals, weapons, menu, lobby, sounds, voice chat. Four real browsers play together and agree.
- **Milestone 2, full game rules.** Every rule was tried by hand in the browser: hunting, cutting, grill, coolers, selling, buying, stories, bait, six creatures, trophies, torn pages, three legends, both endings, dying and coming back, saves, late joiners.
- **All 14 checks of `npm run verify` are written** (`tests/checks`) and each has passed on its own.
- **Milestone 3, world and art.** Light for every hour, soft shade, water with a reflected treeline, clouds, a glowing crater, spores, fireflies, falling leaves. `npm run shots` takes every picture for `shots/`.
- **Milestone 4, sound and UI.** 220 sounds from about 270 CC0 recordings, music from sampled instruments, every screen looked at.
- **Milestone 5, balance and polish.** Twelve whole games by two test campers: all finish, 3.6 to 4.9 hours. Guns cost what the spec says. A trip saved in the middle of a fight goes into the file without the fight. `README.md`, `.github/workflows/deploy.yml`, the model viewer in `tools/viewer/`. The README's recipe for a new animal, gun and item was followed to the letter in a copy, and it works.
- **Milestone 6, review.** Somebody with fresh eyes compared the game with the spec, section by section, and found 39 things. 38 of them are fixed. The one that stays is under known problems. All 29 pictures in `shots/` were taken again and looked at: eyes, lids, mouths, hats, the wreck, the fire and the foam were repaired because of them.
- **Last run of `npm run verify`:** 14 of 14 passed in 13 minutes, exit code 0, on 26 December 2026, on commit `c531249`. Only documents changed after that.

## Good to know
- `npm run verify 5 7` runs single checks, `-- --details` shows what they found. Checks 4, 5 and 7 are the slow ones.
- `npm run shots camp animal-fox -- --draft --to=/tmp/x` takes small quick pictures.
- `tools/viewer/` shows one model at a time while `npm run dev` runs.
- Sounds come from `tools/sounds` (raw files are fetched into `.cache/sounds`, which is not in git).
- Test campers are allowed to become cleverer when they get stuck, but never slower or luckier to please a check.

## Known problems
- Nobody has listened to the sounds. They were checked by measurement only.
- Frame rates on a real graphics card, real microphones and real internet connections are untested here.
- Hard takes test campers 7 to 10 hours on average, not 4 to 6, because they lose more fights and must gather the bait again. Relaxed takes two or four of them only about 3. Those are averages of 45 whole trips, five for every size of group and difficulty. All of them reached both endings.
