// Believable spots for things that people left behind. x/z are relative to the place.
// Items named here turn up there first; anything else is drawn from the general pile.
export const JUNK_SPOTS = [
  ['camp', 13, 9, ['cone', 'tire', 'bucket']], ['camp', -14, 10, ['boot', 'frying_pan', 'rubber_duck']], ['camp', 15, -10, ['wallet', 'phone', 'camera']],
  ['vendor', -8, 6, ['boot', 'teapot']], ['vendor', 7, -6, ['bucket', 'dentures']],
  ['stump', 6, 5, ['shovel', 'boot']], ['stump', -5, 9, ['bucket', 'ring']], ['stump', 9, -8, ['wallet', 'gnome']],
  ['oak', 4, 4, ['ring', 'dentures', 'boot']], ['oak', -5, -4, ['guitar', 'teapot']],
  ['altar', 5, 3, ['gold_coin', 'ring']], ['altar', -4, 5, ['boot', 'shovel']],
  ['jetty', -3, 5, ['bucket', 'boot', 'rubber_duck']], ['jetty', 2, -5, ['camera', 'phone']], ['boat', 4, 8, ['trumpet', 'boot']],
  ['cave', 3, -3, ['shovel', 'gold_coin']], ['cave', -2, -9, ['dentures', 'ring', 'gold_coin']],
  ['ridge', 4, 3, ['camera', 'phone']], ['ridge', -7, 2, ['wallet', 'alarm_clock']],
  ['tower', 5, 4, ['alarm_clock', 'typewriter']], ['tower', -5, -4, ['camera', 'phone', 'teapot']],
  ['circle', 5, -10, ['gold_coin', 'gnome']], ['circle', -10, 6, ['trumpet', 'ring']],
  ['oldcamp', 3, 3, ['toaster', 'frying_pan']], ['oldcamp', -6, 2, ['guitar', 'television', 'phone']], ['oldcamp', 6, -5, ['bowling_ball', 'boot']],
  ['giant', 6, 5, ['shovel', 'wallet']], ['giant', -6, -6, ['bucket', 'gnome']],
  ['lightning', 5, -4, ['alarm_clock', 'trumpet']], ['lightning', -4, 6, ['toaster', 'ring']],
  ['ruin', 2, 1, ['television', 'typewriter', 'teapot']], ['ruin', -5, 5, ['toaster', 'dentures', 'gnome']], ['ruin', 6, -4, ['gold_coin', 'frying_pan']],
  ['wreck', 4, 3, ['tire', 'cone']], ['wreck', -5, -3, ['tire', 'wallet', 'phone']], ['wreck', 2, -6, ['bowling_ball', 'cone']],
  ['road', -6, -14, ['cone', 'tire']], ['road', 7, -22, ['cone', 'wallet', 'bowling_ball']], ['crater', 24, 18, ['camera', 'phone', 'gold_coin']],
];
export const JUNK_AT_ONCE = 26;
