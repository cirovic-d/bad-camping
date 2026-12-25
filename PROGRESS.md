# Progress

Read this first after a break, then `SPEC.md` and `git log`.

## Done
- **Milestone 1, playable slice.** Networking with host authority and prediction, camp, forest, animals, weapons, menu, lobby, sounds, voice chat. Four real browsers play together and agree.
- **Milestone 2, full game rules.** Every rule was tried by hand in the browser: hunting, cutting, grill, coolers, selling, buying, stories, bait, six creatures, trophies, torn pages, three legends, both endings, dying and coming back, saves, late joiners.
- **All 14 checks of `npm run verify` are written** (`tests/checks`) and each has passed on its own.
- **Milestone 3, world and art.** Light for every hour, soft shade, water with a reflected treeline, clouds, a glowing crater, spores, fireflies, falling leaves. `npm run shots` takes every picture for `shots/`.

## In progress
- Milestone 4, sound and UI: a last look at every screen and at the balance of the fight music.

## Next
- Milestone 5: run the slow balance checks again after all rule changes (3, 4, 5, 6), measure the budget again (14), polish.
- Milestone 6: fresh-context review against the spec, fixes, `README.md` in Serbian, `.github/workflows/deploy.yml`, remove `dev/`, one last `npm run verify`, all pictures in full size, final report.

## Good to know
- `npm run verify 5 7` runs single checks, `--details` shows what they found. Checks 4, 5 and 7 are the slow ones.
- `npm run shots camp animal-fox -- --draft --to=/tmp/x` takes small quick pictures.
- `dev/` holds pages for looking at models and scenes during development. It is not part of the game.
- Sounds come from `tools/sounds` (raw files are fetched into `.cache/sounds`, which is not in git).
