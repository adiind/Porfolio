// One row per real character. Sprite coordinates: u left→right, v top→bottom (0..1).
export type Op =
  | ['arm', number, number, number, number, number, number, number] // region u,v,radius · pivot u,v · swing (rad) · speed
  | ['legs', number, number, number] // hip v · swing (rad) · speed
  | ['tentacles', number, number, number] // from v · reach · speed
  | ['fur', number, number] // ripple · speed
  | ['sway', number, number] // top lean · speed
  | ['breathe', number, number] // amount · speed
  | ['head', number, number, number]; // neck v · tilt (rad) · speed

export type Move = 'stay' | 'pace' | 'float' | 'swing' | 'turn' | 'step' | 'circle';
export type Entry = 'walk' | 'drop' | 'stand' | 'arc' | 'roll' | 'spin' | 'rise';
export type Place = 'floor' | 'ledge' | 'hang' | 'plinth';

export type Member = {
  name: string; place: Place; side: -1 | 1; x: number; z: number; h: number;
  enter: Entry; move: Move; ops: Op[]; face?: -1 | 1;
};

type Row = [string, Place, -1 | 1, number, number, number, Entry, Move, Op[], (-1 | 1)?];

// Listed front of the hall to the back, so the walk meets them one by one.
const rows: Row[] = [
  ['green-photographer', 'floor', -1, 2.0, 0.6, 2.1, 'walk', 'step', [['arm', .72, .13, .24, .5, .24, .13, 2.6], ['legs', .55, .07, 2.2], ['sway', .05, 1.3]]],
  ['tomato-selfie', 'floor', 1, 2.0, -0.2, 1.55, 'spin', 'turn', [['arm', .1, .22, .27, .27, .45, .2, 2.1], ['arm', .9, .55, .2, .76, .52, .14, 3.3], ['legs', .68, .06, 4.1]]],
  ['upper-yellow-ball', 'ledge', -1, 0, -2.0, 0.95, 'roll', 'pace', [['breathe', .05, 2.4], ['legs', .8, .22, 5.2]]],
  ['three-eyed-lollipop-blob', 'floor', -1, 0.95, -2.6, 0.95, 'rise', 'stay', [['arm', .12, .22, .24, .24, .6, .3, 2.8], ['breathe', .09, 2.2], ['tentacles', .7, .025, 3]]],
  ['red-cap-backpack-visitor', 'floor', 1, 1.15, -3.6, 1.85, 'walk', 'pace', [['legs', .57, .17, 4.2], ['head', .22, .09, 1.1]], 1],
  ['upper-red-walker', 'ledge', 1, 0, -4.2, 1.1, 'walk', 'pace', [['legs', .66, .32, 6], ['arm', .15, .66, .22, .35, .7, .35, 3.1]], 1],
  ['red-photographer', 'floor', -1, 2.25, -5.0, 1.35, 'arc', 'step', [['arm', .87, .13, .22, .74, .42, .17, 2.4], ['arm', .15, .78, .26, .35, .7, .32, 3.4], ['breathe', .03, 2]]],
  ['green-square', 'floor', 1, 2.5, -5.8, 1.3, 'stand', 'step', [['sway', .09, 2.6], ['breathe', .05, 5.2], ['legs', .78, .13, 2.6]]],
  ['upper-blue-shaggy', 'ledge', -1, 0, -6.6, 1.15, 'drop', 'stay', [['tentacles', .56, .075, 3.4], ['fur', .016, 7]]],
  ['pink-haired-sketcher', 'floor', -1, 1.05, -7.4, 1.8, 'walk', 'pace', [['arm', .27, .27, .17, .5, .3, .09, 9], ['legs', .6, .1, 3.2], ['head', .22, .07, 1.4]], -1],
  ['orange-sprout', 'floor', 1, 1.0, -8.3, 1.15, 'roll', 'step', [['arm', .88, .43, .24, .72, .55, .38, 4.6], ['head', .25, .13, 2.3], ['legs', .75, .15, 4.6]]],
  ['upper-sun', 'ledge', 1, 0, -9.0, 1.2, 'spin', 'turn', [['fur', .03, 3.2], ['legs', .75, .12, 3], ['sway', .05, 1.8]]],
  ['mobile-orange-circle', 'hang', -1, 1.15, -9.8, 0.8, 'drop', 'swing', [['breathe', .025, 1.7]]],
  ['blue-octopus-painter', 'floor', 1, 2.25, -10.4, 1.75, 'rise', 'stay', [['arm', .1, .48, .22, .27, .62, .26, 2.9], ['fur', .014, 4], ['tentacles', .78, .035, 2.4], ['head', .42, .05, 1.2]]],
  ['fedora-visitor', 'floor', -1, 1.85, -11.2, 1.9, 'walk', 'pace', [['legs', .64, .2, 3.7], ['head', .24, .08, .9]], 1],
  ['upper-pink-shaggy', 'ledge', -1, 0, -12.0, 1.15, 'arc', 'step', [['fur', .02, 8], ['arm', .55, .52, .22, .55, .66, .12, 6], ['sway', .07, 2.1]]],
  ['mobile-red-hexagon', 'hang', 1, 1.05, -12.8, 0.85, 'drop', 'swing', [['breathe', .025, 2.1]]],
  ['geometric-triangle-walker', 'floor', -1, 0.95, -13.4, 1.55, 'walk', 'pace', [['legs', .6, .26, 4.6], ['arm', .1, .52, .25, .3, .4, .26, 4.6]], 1],
  ['octopus-yarn-statue', 'plinth', 1, 2.0, -14.4, 1.7, 'rise', 'turn', [['arm', .83, .12, .24, .66, .36, .17, 2], ['arm', .12, .36, .22, .34, .46, .28, 2.6], ['tentacles', .5, .028, 1.9]]],
  ['upper-chef', 'ledge', 1, 0, -15.0, 1.15, 'walk', 'pace', [['arm', .9, .55, .22, .73, .62, .4, 6.2], ['legs', .78, .24, 5.4], ['head', .28, .08, 2.7]], 1],
  ['purple-pondering-blob', 'floor', -1, 1.9, -15.9, 1.6, 'stand', 'stay', [['head', .45, .13, 1.15], ['arm', .72, .38, .2, .74, .58, .12, 2.3], ['breathe', .05, 1.5]]],
  ['four-character-sculpture', 'plinth', 1, 1.15, -17.0, 1.7, 'rise', 'turn', [['arm', .1, .22, .22, .3, .3, .2, 2.6], ['arm', .62, .07, .2, .62, .27, .16, 3.4], ['arm', .86, .52, .2, .68, .46, .22, 2.1]]],
  ['green-three-eyes-bowtie', 'floor', -1, 1.0, -18.0, 1.15, 'roll', 'step', [['arm', .91, .3, .24, .74, .5, .45, 5.1], ['breathe', .05, 3.4], ['legs', .78, .18, 3.4]]],
  ['upper-yellow-walker', 'ledge', -1, 0, -18.8, 1.45, 'walk', 'pace', [['legs', .5, .3, 4.4], ['sway', .06, 2.2]], 1],
  ['purple-balloon-dog', 'floor', 1, 1.7, -19.8, 1.25, 'arc', 'circle', [['arm', .86, .32, .2, .72, .52, .45, 8], ['legs', .65, .1, 3], ['head', .35, .09, 2]]],
  ['orange-horned-monster', 'floor', -1, 2.0, -20.9, 1.6, 'drop', 'step', [['fur', .012, 6], ['sway', .08, 2.4], ['legs', .78, .13, 2.4], ['breathe', .04, 4.8]]],
  ['upper-purple-coat-visitor', 'ledge', 1, 0, -21.6, 1.55, 'walk', 'pace', [['legs', .76, .2, 3.9], ['head', .2, .09, 1]], -1],
  ['blue-square-with-cup', 'floor', 1, 1.0, -22.8, 1.05, 'spin', 'step', [['arm', .14, .18, .25, .24, .44, .25, 2.7], ['legs', .72, .18, 5], ['sway', .09, 2.5]]],
  ['sculpture-red-individual', 'plinth', -1, 1.1, -24.0, 1.6, 'rise', 'turn', [['tentacles', .2, .07, 3], ['arm', .12, .12, .24, .38, .2, .4, 3.6]]],
  ['upper-yellow-hoodie-visitor', 'ledge', -1, 0, -25.0, 1.5, 'walk', 'pace', [['legs', .62, .2, 4], ['head', .24, .1, 1.3]], -1],
  ['yellow-square-arms-raised', 'floor', 1, 1.8, -25.8, 1.05, 'arc', 'step', [['arm', .1, .18, .27, .3, .44, .4, 6], ['arm', .9, .18, .27, .7, .44, -.4, 6], ['legs', .72, .17, 6]]],
  ['pink-furry-with-star', 'floor', -1, 2.1, -27.0, 1.85, 'walk', 'step', [['sway', .11, 1.8], ['arm', .84, .52, .22, .6, .4, .18, 3.6], ['fur', .014, 7], ['legs', .5, .09, 1.8]]],
  ['niche-star', 'plinth', 1, 1.25, -28.0, 1.05, 'spin', 'turn', [['arm', .06, .35, .26, .3, .45, .26, 3], ['arm', .94, .35, .26, .7, .45, -.26, 3], ['legs', .76, .16, 3]]],
  ['upper-blue-triangle', 'ledge', 1, 0, -29.0, 1.15, 'stand', 'step', [['arm', .1, .18, .24, .24, .5, .42, 5.5], ['legs', .82, .17, 3], ['sway', .06, 2]]],
  ['sculpture-blue-individual', 'plinth', -1, 1.2, -30.0, 1.55, 'drop', 'step', [['arm', .12, .17, .24, .3, .45, .4, 5], ['head', .4, .1, 2.5], ['legs', .75, .14, 2.5]]],
  ['orange-shy-blob', 'floor', 1, 2.1, -31.0, 1.25, 'rise', 'turn', [['fur', .018, 9], ['head', .4, .1, 1.7], ['arm', .1, .55, .2, .26, .45, .18, 2.4]]],
  ['sculpture-green-individual', 'plinth', -1, 2.2, -32.4, 1.5, 'roll', 'stay', [['sway', .17, 2.1], ['head', .35, .16, 2.1], ['breathe', .05, 4.2]]],
  ['yellow-walker', 'floor', 1, 1.1, -33.2, 1.9, 'walk', 'pace', [['legs', .55, .27, 4], ['head', .22, .08, 2]], 1],
  ['sculpture-yellow-individual', 'plinth', 1, 2.4, -34.8, 0.95, 'arc', 'turn', [['arm', .08, .35, .27, .3, .5, .45, 4.4], ['arm', .92, .35, .27, .7, .5, -.45, 4.4], ['legs', .72, .2, 4.4]]],
  ['blue-standing-shaggy', 'floor', -1, 1.35, -35.8, 1.8, 'stand', 'step', [['fur', .015, 6], ['arm', .88, .6, .2, .72, .45, .22, 3], ['sway', .09, 1.9], ['legs', .7, .1, 1.9]]],
];

export const cast: Member[] = rows.map(([name, place, side, x, z, h, enter, move, ops, face]) =>
  ({ name, place, side, x, z, h, enter, move, ops, face }));
