// The stories that hide the riddles, in Uncle Rade's words.
//
// Every story is a skeleton with three gaps: {count}, {spot} and {hour}. The clue lists say
// the same thing in different ways, so two trips never sound alike. {count} is a noun phrase
// ("twelve"), {spot} completes "by ..." or "at ...", {hour} is a clause that starts with "when".
// Never let him tell the players to do anything.
export default {
  counts: {
    3: ['three', 'as many as the legs on a milking stool', 'a pair and one more for luck'],
    4: ['four', 'as many as the corners of this hut', 'as many as the legs on a table'],
    5: ['five', 'one hand, all the fingers', 'as many as the points on a drawn star'],
    6: ['six', 'half a dozen', 'as many as the legs on a beetle'],
    7: ['seven', 'one for every day of the week', 'as many as the dwarfs in that story'],
    8: ['eight', 'as many as the legs on a spider', 'twice the wheels on your van'],
    9: ['nine', 'as many as the lives of a cat', 'three, and three, and three again'],
    10: ['ten', 'as many as the fingers you came with', 'two full hands'],
    11: ['eleven', 'enough for a football team and nobody on the bench', 'all your fingers and then one you do not have'],
    12: ['twelve', 'an honest dozen', 'one for every month in the calendar'],
    13: ["thirteen", "a baker's dozen", 'one more than a dozen, the one nobody likes to say'],
    14: ['fourteen', 'one a day for two whole weeks', 'a dozen with a pair behind it'],
  },

  spots: {
    stump: ['the big stump', 'the tree that is only a table now', 'the widest seat in the forest, two hundred rings and no legs'],
    circle: ['the standing stones', 'the grey men who hold a ring and never sit', 'the stones that dance when nobody looks'],
    oldcamp: ['the camp that nobody packed up', 'the torn tents, where the kettle is still waiting', 'the cold fire of the campers before you'],
    altar: ['the flat stone in the swamp', 'the table in the bog where the candles are', 'the wet church with no roof and three stone priests'],
    jetty: ['the end of the jetty', 'the last plank over the lake', 'the boards that walk out on the water and change their mind'],
    boat: ['the old rowboat that drank the lake', 'the boat with its nose in the air', 'the little boat that went to sleep in the shallows'],
    oak: ['the hanging oak', 'the oak with the ropes', "the old tree that wears other people's things"],
    ridge: ['the top of the ridge', 'the flat stone nearest to the sky', 'the spine of the hill, where the wind has nothing to hide behind'],
    cave: ['the cave', 'the hole where the mountain yawns', 'the bedroom under the north rock'],
    wreck: ['the dead van', 'the car that stopped driving and started growing', 'the rusty one behind the tower, four wheels and no road'],
    giant: ['the fallen giant', 'the tree that lay down and never got up', 'the longest log in the forest, with its roots in the air'],
    tower: ['the watchtower', 'the little room on four long legs', 'the wooden giraffe where the ranger used to sit'],
    lightning: ['the split tree', 'the black tree that the storm signed', 'the tree that shook hands with the lightning'],
    ruin: ['the old house', 'the four walls that forgot their roof', 'the chimney that warms nobody'],
  },

  hours: {
    midnight: ['when both hands point straight up and it is dark', 'when one day gives the keys to the next', 'when the clock says twelve and the moon says nothing'],
    dusk: ['when the sun goes to bed red in the face', 'when the day hangs up its coat', 'when the light turns orange and the birds say goodnight'],
    dawn: ['when the sun puts one leg out of bed', 'when a rooster would shout, if I had not eaten him', 'when the first light comes in without knocking'],
    noon: ['when your shadow hides under your boots', 'when the sun stands right on top of your hat', 'when the clock says twelve and it is bright as a plate'],
    deepnight: ['when the clock has only two words to say', 'when midnight is already two hours old', 'when it is two, and even the drunk are asleep'],
  },

  // item: the words that give away what is missing. They must appear in the text.
  rabbit: [
    { item: 'a foot short', text: "Every night, {hour}, the rabbits go missing. I counted: {count}. In the morning they are back by {spot}, and each one is a foot short. Something out there keeps them. For luck, I suppose." },
    { item: 'hopping on three', text: "My father had a neighbour who laughed at charms. One night he walked out to {spot}, {hour}. He said the rabbits stood in a line, hopping on three. Somebody big was wearing what they had lost, on a string, like pearls. He counted the feet on the string. {Count}. He does not laugh now. He does not do much." },
    { item: 'lucky feet', text: "You know what is unlucky? Lucky feet. The rabbit had four and look at him. There is an old one out there who wants them back. I saw a pile once, by {spot}, small and neat, toes together. {Count}, I counted twice. Then I left, because it was {hour}, and that is his hour, not mine." },
    { item: 'their feet', text: "Listen at night and you hear it: thump. The small ones thump, and then {hour} the big one answers. He is only polite to those who paid. The rabbits paid with their feet, {count}, all in a heap by {spot}. I found it funny. Then the heap was gone, and the ground was open, and I did not find it funny." },
  ],
  frog: [
    { item: 'eyes', text: "There was a boy who sold marbles. Nice ones, wet ones. I said, boy, these are eyes, a frog was using these. He had {count}. He said he found them by {spot}, looking at the sunset. I told him to put them back before evening, {hour}, because their mother does her counting then. I have the boy's hat here somewhere." },
    { item: 'nothing left to look with', text: "The frogs sing to her every evening, {hour}. One year they stopped, and I went to see why. They sat round {spot} with nothing left to look with. And in the middle, in a row, there it all was, looking at me. {Count}. I blinked first. Then the water stood up." },
    { item: 'blinking', text: "You ever feel watched by the soup? I do. A frog's eye never stops working, it just loses the frog. I saw {count} of them once by {spot}, blinking, one after the other, like people waiting for a bus. The bus came {hour}. It was green. It had a tongue." },
  ],
  deer: [
    { item: 'nothing to hang a hat on', text: "The old stags used to stop by {spot} and leave with nothing to hang a hat on. Clean heads, like boys after the barber. I found what they left there. {Count}, leaning together like a little fence. It was {hour}. I thought, somebody is building a very big hat rack. Then the hat rack stood up and looked at me." },
    { item: 'antlers', text: "A king needs a crown. A king who is a deer needs it more, because where would he put it? He grows it out of other people's antlers. The hunters before you left {count} of them by {spot}, just to be tidy. {Hour}, he came to try them on. I heard the hunters. Then I heard the birds again." },
    { item: 'branches that grow on heads', text: "There are two kinds of branches. The ones that grow on trees, and the branches that grow on heads. The second kind, nobody rakes up. I counted {count} by {spot} one morning, very early, {hour}. All the points were turned to the middle. As if something was going to stand there. So I did not stand there." },
  ],
  bear: [
    { item: 'green', text: "I had a customer, very hairy, very quiet. Never touched anything fresh. He liked it green, he liked it when the flies had finished talking. He would eat {count}, no more, then sit down by {spot}, {hour}, and hum. His belly hummed too. I stopped selling to him. He did not stop being a customer." },
    { item: 'gone bad', text: "People throw away meat that has gone bad. What a waste. You know who does not waste? The one who sleeps by {spot}. He can smell a bad steak through a mountain. I saw his plate once: {count}, all of it with a nice fur on. He only gets up for lunch, {hour}. He is slow, but so is winter." },
    { item: 'walked by itself', text: "My cousin left his meat in the sun until it walked by itself. {Count}, all of them walking. They walked to {spot}, he said, and something there said thank you, with its mouth full. {Hour}, in the good bright light, so nobody can say he dreamed it. He sells fish now. Far away." },
  ],
  owl: [
    { item: 'feathers', text: "She has no enemies, because nobody ever heard her. Me, I only found the feathers. {Count}, lying by {spot} like letters that nobody opened. I picked one up and I could not hear my own boots. I put it down again. She came {hour}, and she did not come for the feathers. She came for the boots." },
    { item: 'stuffed with silence', text: "I had a pillow stuffed with silence. Real owl, very soft. One night I woke up, {hour}, and the pillow was empty. All of it was over by {spot}: {count}, in a circle, standing on their points. No wind. And above it two moons. We have one moon, friends. I sleep without a pillow now." },
    { item: 'moult', text: "Owls moult, you know. They drop the old coat and never look back. But there is one who does look back. If enough of it lies together, she wants to know why. A ranger swept up {count} by {spot}, to be neat. She visited him {hour}. He had a whistle. That was his mistake, the whistle." },
  ],

  // What stands on the torn pages.
  pages: {
    unicorn: "...not a horse. A horse does not have one idea in the middle of its forehead. It drinks at the lake, only when the lake is smoking, in the first light. I coughed. Once. I have been quiet ever since and it has never come back. I crawl like a cat and still it hears my heart...",
    centaur: "...red evening, by the ring of stones, and the deer were eating, and one of the deer was wearing a man. He nodded to me. He does not like guns. He hears them the way you smell smoke, even from after lunch. If the forest has been polite for three hours he comes, and then he is not polite at all...",
    cerberus: "...down in the hole the star made, at night. One dog, three opinions. They do not share. I had two dinners with me, nicely done, off the fire, and there were three mouths. That is mathematics. That is why the glove. If I had carried one more...",
  },
};
