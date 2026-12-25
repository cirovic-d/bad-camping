# Progress

Read this first after a break, then `SPEC.md` and `git log`.

## Done
- **Milestone 1, playable slice.** Networking with host authority and prediction, camp, forest, animals, weapons, menu, lobby, sounds, voice chat. Four real browsers play together and agree.
- **Milestone 2, full game rules.** Every rule was tried by hand in the browser: hunting, cutting, grill, coolers, selling, buying, stories, bait, six creatures, trophies, torn pages, three legends, both endings, dying and coming back, saves, late joiners.
- **All 14 checks of `npm run verify` are written** (`tests/checks`) and each has passed on its own.
- **Milestone 3, world and art.** Light for every hour, soft shade, water with a reflected treeline, clouds, a glowing crater, spores, fireflies, falling leaves. `npm run shots` takes every picture for `shots/`.
- **Milestone 4, sound and UI.** 204 sounds from 264 CC0 recordings, music from sampled instruments, every screen looked at.
- **Milestone 5, balance and polish.** Twelve whole games by two test campers: all finish, 3.6 to 4.9 hours. Guns cost what the spec says. A trip saved in the middle of a fight goes into the file without the fight. `README.md`, `.github/workflows/deploy.yml`, the model viewer in `tools/viewer/`. The README's recipe for a new animal, gun and item was followed to the letter in a copy, and it works.

## In progress
- **Milestone 6, review.** Somebody with fresh eyes compared the game with the spec and found 39 things. They are being fixed one by one, and this list is crossed off as it goes (x done, - open):
  - Rules: x 3 party of four saved campers refuses a new browser, x 11 key things in the pockets of somebody who never returns, x 12 weight class of bowling ball and typewriter, x 13 meat ages from the cut and also over a lost night, x 14 every deer is a lookout after loading, x 15 rescue time when the friend is swallowed or in bed, x 18 dead end when the three finds come before bear and owl, x 19 centaur and cerberus appear beside people and without deer, - 20 short fights (frog, bear and owl with groups), x 23 self-revives after lowering the difficulty, x 24 enemy health for wolves and boars
  - World: x 5 end of the world at the road, x 6 road block can be walked around, x 7 torn carcass, x 8 call of the first night can be slept through, x 9 fewer birds near the crater, x 10 animals appear and vanish in sight
  - Seen: x 16 only one friend to watch, - 17 light hits without a stumble, - 21 golden bayonet is steel for friends, - 22 big heads for animals too, - 25 pheasant, - 26 centaur, - 27 eye of Mother Croak, - 28 mouth of the frog, - 29 open neck when looking down, - 30 animals blink and squash, x 31 cattail in the first ending
  - Words and sounds: x 1 title in credits, x 2 unused texts, x 4 microphone when playing alone, x 32 text when downed, x 33 message when saving fails, - 34 calls, pain and movement of animals
  - Checks: x 36 other order of endings in check 4, - 37 three players in check 5, x 38 rescue time in check 12
  - Not changed: 35 Hard takes longer than 4 to 6 hours (known problem, see below)
- **First run of all 14 checks together: 13 passed.** Check 7 failed on the good line: a bowling ball that rolled very slowly ended somewhere else for the clients than for the host. - open

## Next
- All pictures in full size, a last `npm run verify` after the last code change, final report in Serbian.

## Good to know
- `npm run verify 5 7` runs single checks, `-- --details` shows what they found. Checks 4, 5 and 7 are the slow ones.
- `npm run shots camp animal-fox -- --draft --to=/tmp/x` takes small quick pictures.
- `tools/viewer/` shows one model at a time while `npm run dev` runs.
- Sounds come from `tools/sounds` (raw files are fetched into `.cache/sounds`, which is not in git).
- Test campers are allowed to become cleverer when they get stuck, but never slower or luckier to please a check.

## Known problems
- Nobody has listened to the sounds. They were checked by measurement only.
- Frame rates on a real graphics card, real microphones and real internet connections are untested here.
- Hard takes test campers 6 to 12 hours, not 4 to 6, because they lose more fights and must gather the bait again.
