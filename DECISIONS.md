# Decisions

Choices made where the spec left room. Newest at the bottom.

- **Money is shared.** One purse for the team, because arguing about it is funnier than splitting it.
- **A story has to be heard before its bait works.** Lucky guesses from an earlier game do nothing until Uncle Rade has told the story.
- **One creature at a time.** A second full bait simply waits for the next day.
- **Rabbit and deer never share the stone ring** in the same game, so one pile can never answer two riddles.
- **Everything floats.** Nothing important can be lost at the bottom of the lake.
- **Whole carcasses can be sold** for 80 percent of their meat. Cutting them up is better, throwing a deer on his counter is funnier.
- **Guns come with one box of ammunition** and can be sold back for half.
- **Riddle hours.** Dawn is 06:00, noon 12:00, dusk 19:30, midnight 00:00, deep night 02:00. Each window lasts one in-game hour.
- **The hut is open from 06:30 to 20:00.**
- **Foxes, frogs and boars are about day and night**, so that wolves always have something to hunt.
- **Legends leave no carcass**, only the one thing they are asked for.
- **Lost trophies, pages and legend items come back** each morning to the place where they were earned.
- **Losing the last fight** returns the three legend items to where they were found. They can be laid down again.
- **A friend who dies keeps their pockets** until the morning. Then the things fall out where the body lies, unless it was carried home.
- **Friendly fire is on by default**, at a quarter of the damage, as the spec says. The host can turn it off.
- **A full party can still take somebody in.** A new browser, or a fifth person, gets the tent and the things of a camper who is away.
- **Trophies and legend finds in the pockets of somebody who left** come back the next morning, so nobody can take the end of the game home with them.
- **Uncle Rade's book lies on the counter once he is gone**, and tells the stories he did not get to.
- **Big heads are as big to a bullet as to the eye**, for friends, animals and creatures alike.

## Playing

- **E is a tap or a hold.** On a carcass a tap lifts it and a hold cuts it. C works the same way: a tap stays crouched, a hold lasts as long as the key is down.
- **The owl trophy is on N.** Its eyes draw outlines and make living things stand out, because a plain brighter night looked like day.
- **A pause stops time only when you play alone.** With friends the forest does not wait.
- **A throw leaves the hand a little higher than one looks**, so that it lands about where one looked.
- **Big things look smaller in the hands** than they are, or a television would hide the whole forest.
- **Things in a chest are shown as themselves**, with a camera that leans over the box, not as a grid of icons.
- **A second window in the same browser is a different camper.** Otherwise testing with yourself would kick you out.
- **What a guest does counts from where they stood when they did it.** The host waits for the steps that came before a command, so pressing E on the run works on a slow line too.
- **The microphone is asked for even when one plays alone**, because the owl listens to it. Saying no is fine.

## Animals and creatures

- **Animals flee from creatures too**, so a fight is lonely.
- **Animals nobody is near walk on after a while.** Otherwise the same three rabbits would stand behind the same tree for days.
- **Creatures have thick hide outside the weak spot.** Shooting wildly helps a little, looking for the spot helps a lot.
- **Tempo and openings depend on the size of the party.** Four friends face more attacks but also get more openings, since health alone made big parties slow and small ones hopeless.
- **One hit per blow.** A blow or a volley can never count twice on the same camper.
- **Thrown logs and junk fly at the spot where somebody stood when the arm went back.** Whoever keeps moving is safe.
- **Shot animals and dead friends are sacks, not barrels.** They tumble and fall over, but do not roll on, or a deer would end up at the bottom of the hill and a friend would roll away from the fire while somebody tries to bring them back.
- **Creatures step out of narrow places** and take a detour round what they cannot knock over.
- **The owl follows sound until halfway through a dive.** After that a sidestep always helps. She also reaches campers who hide in the watchtower.
- **Inside the frog is a room of its own**, far away from the map, so that friends outside and the camper inside never see the trick.
- **A creature leaves** when nobody is in reach for 25 seconds, or nobody hurts it for 80. The bait then follows the rule for a lost fight.
- **Legends appear only when nobody is within 30 metres**, and they wait 12 seconds for somebody to get up again.
- **The three-headed hound stays near the crater.** It does not follow anybody home.
- **Difficulty changes the health of whatever bites back**, wolves and boars included. A rabbit is a rabbit on every level.
- **The first morning after the first night there is a torn deer beside a path.** What was torn gives no hide.

## Time, saving and endings

- **A loaded trip goes only into an empty slip.** A file can never replace a trip that is already there.
- **The game also saves when the page is hidden or closed**, because nobody leaves through the menu.
- **A trip saved in the middle of a fight opens before the fight.** The bait lies in its place again, so nobody loses a week of hunting to a closed laptop.
- **Endings stop when everybody has watched them** and the trip goes on the next morning. Meat does not age during the film.
- **Guns cost what the table says, and what things sell for was tuned with test campers.** A pair buys the pistol on day one and the sniper at about the fourth trophy.
- **Hard trips are long.** Five whole trips by test campers for every size of group and every difficulty took on average 3.6 to 5.4 hours on Normal, but 7 to 10 on Hard, because they lose more fights and must gather the bait again. On Relaxed a group is through in about three. They never talk to each other, so people may well be faster.
- **Meat ages over a lost night too.** Whoever dies does not get a free cooler.

## Look

- **The font is cut from an open one.** Its outlines were roughened and recut by `tools/make-font.mjs`, so it is ours and still has all letters for Serbian.
- **Icons are pictures of the real models**, drawn once when they are needed. There is no icon set to maintain.
- **Menu planks are 3D objects** in the same forest, lit by the same sun.
- **Hands have a scene and a lens of their own**, so they never poke through a wall. What they do is placed through both lenses to meet what the eye sees.
- **Leaves dissolve close to the eye**, and grass has two layers, a dense near one and a sparse far one.
- **The morning sun climbs fast** in the first hour. The true angle left the first minutes of every day dark.
- **Shade in hollows comes from depth**, not from textures, and fades where the haze begins.
- **The campfire is a big soft light**, not a point, or everybody sitting round it would have a white face.
- **Flames come in three colours**, and the inner ones are drawn as if they stood nearer. So the fire has a yellow heart from every side.
- **Somebody has scribbled on the settings.** The sheet keeps one size for all tabs, and the drawings fill what the short ones leave empty.
- **The crater glows and has a pale column of light at night**, so that it can be seen from the hills and nobody has to be told where to look.
- **Windows are dark by day** and light up in the evening. That makes the last shot of the first ending work.
- **All three quality levels stay within the budget** of 300 draw calls and 500k triangles.
- **The road leaves through a gorge with a bend in it**, so nobody sees where the world ends. Steep rock is slippery, so nobody climbs over it either.
- **Every eye has a lid.** Lids are small balls that sit inside the eye until it blinks.
- **The wrecked van is the same make as yours.** One function draws both. Whoever notices may feel uneasy.

## Sound

- **MP3 instead of Ogg**, because every browser plays it.
- **Music is built from sampled instruments** in CC0 recordings: guitar and thumb piano in the menu, drums and low drones in fights.
- **Nobody has listened to the sounds.** They were chosen by their pages and checked by measuring level, length and spectrum. A person with ears should go through them once.

## Checks and code

- **Test campers differ in how careful they are** and learn from a lost fight, like people do. They also need time for a riddle and sometimes guess wrong at first.
- **Check 7 simulates 150 milliseconds each way.** It moves the clock and fills pockets directly to save time, but fights a creature with full health on Relaxed.
- **There is a page for looking at models**, `tools/viewer/`, because adding content is the owner's next step. It is not part of the built game.
- **New guns and animals borrow** hands, reloading, voices and behaviour from a known one through `like` and `brain`.
