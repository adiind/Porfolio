/**
 * Every word of the Jarvis book's pages that data/flipbooks.ts reads (titles, lines, notes, the pictures' descriptions)
 * and the spreads' colours, kept apart from the pages' drawing code. The page modules (jarvis<Word>.ts and the story
 * pages in this folder) import their words from here. data/flipbooks.ts is part of the home page's first code; the
 * drawing code (lib/flipbook/live, with the Surya sprite sheets it shares) is a chunk of its own, fetched once the room
 * is lit (lib/flipbook/liveScenes.ts), so nothing here may import it: types only, and the measured parts' data.
 * (Speed plan step 2, 2026-12-03: the words were moved here unchanged.)
 */

import type { Copy, StoryTone } from '../suryaStory';
import { JARVIS_PARTS } from '../sprites/jarvisParts';

/**
 * What a picture page (jarvis<Word>.ts) says about itself, kept here and exported by its page as `COPY`:
 * data/flipbooks.ts reads it from here, so a builder never touches that file. `kicker` is the small line over the title (at least 4 characters),
 * `title` a sentence (more than 8 characters), `body` one or two plain lines, `alt` what moves.
 */
export interface JarvisPictureCopy { kicker: string; title: string; body: string; alt: string }

/** The amber family of the first spread (Sensor | PRESENT). */
export const AMBER: StoryTone = { paper: [255, 241, 219], ink: [92, 46, 8], mid: [224, 132, 20] };
/** One colour family per later spread; both pages of a spread share it (data/flipbooks.ts derives the page colours from these). */
export const ROSE: StoryTone = { paper: [255, 238, 240], ink: [106, 18, 48], mid: [216, 55, 94] };
export const GREEN: StoryTone = { paper: [238, 250, 236], ink: [20, 73, 42], mid: [47, 143, 78] };
export const BLUE: StoryTone = { paper: [234, 244, 255], ink: [13, 42, 110], mid: [47, 125, 240] };
export const PLUM: StoryTone = { paper: [246, 236, 253], ink: [58, 26, 85], mid: [142, 85, 196] };
export const RED: StoryTone = { paper: [255, 236, 231], ink: [111, 23, 17], mid: [220, 58, 44] };

/** The picture pages' words (jarvis<Word>.ts exports each as its `COPY`). */
export const PRESENT_COPY: JarvisPictureCopy = {
  kicker: 'Jarvis · the idea',
  title: 'It knows when someone is there.',
  body: 'Walk up and the lights answer. Walk away and it goes dark.',
  alt: 'The word Present as theatre-sign letters in a hallway at night, under a small black box on the wall. In about two seconds a man steps in from the doorway; as he nears the box its four lights come on, the hallway brightens and the letters light one after another, each hopping. He looks up and waves, and keeps waving. Rings pulse from the box and a moth circles it. If the reader moves the pointer off the page the hallway goes dark, and when the pointer comes back the letters light again.',
};

export const LISTEN_COPY: JarvisPictureCopy = {
  kicker: 'Jarvis · voice',
  title: 'It knows my voice.',
  body: 'A model trained on my own recordings, for ten exact commands.',
  alt: 'The word Listen as big letters in a rose-coloured room, a small box on the wall above them, and a man at the left. In about two seconds he calls out and six thin wavy lines, his six recordings, fly from his mouth to the word; inside the letters six raspberry lines run across the word, out of step at first, and join into one bold line. The letters hop in turn, the box blinks, and he cheers. Afterwards the bold line keeps rippling inside the letters, the letters sway and he rocks a little.',
};

export const HERE_COPY: JarvisPictureCopy = {
  kicker: 'Jarvis · local',
  title: 'Everything happens here.',
  body: 'My words go to the box in the room and stop there. Nothing is sent to a cloud.',
  alt: 'The word Here as four letters that are the walls of a house, in a garden at dusk. In about two seconds a roof drops onto the letters and they hop in turn; a man on the path speaks and three small word tokens fly from his mouth across the letters into a small box on the face of the R, lighting its four LEDs one by one; the letters hop again and he looks pleased. Afterwards a mint cloud keeps drifting over the roof, stars twinkle, the letters sway and he rocks a little.',
};

export const ANSWER_COPY: JarvisPictureCopy = {
  kicker: 'Jarvis · feedback',
  title: 'It answers in light.',
  body: 'No screen and no voice. Light gestures instead.',
  alt: 'The word Answer as dark lantern letters in a dim blue room, under a small black box on the wall, with a tall light bar near each side and a man looking up. In about two seconds the box\'s four lights blink twice, then the two bars light dot by dot from the bottom up while the letters fill with light from their feet to their tops and the room brightens; the letters hop in turn and the man cheers. Afterwards the bars shimmer, the letters sway and flicker a hair and he rocks a little.',
};

export const CONTROL_COPY: JarvisPictureCopy = {
  kicker: 'Jarvis · the house',
  title: 'One phrase runs the room.',
  body: 'The box passes a short message on, and the lights follow.',
  alt: 'The word Control as letters in a violet room in the evening, the two round letters O being dials with a pointer straight up. A small black box hangs on the wall at the left, a thin wire runs from it along the picture rail, and four pendant lamps hang from the wire above the letters. A man at the left points along the wall. In about two seconds a bright dot runs along the wire from the box to the right edge; as it passes each lamp that lamp comes on and the room brightens, and as it passes each O that dial turns a quarter turn so its pointer points right. The letters hop, and the man looks pleased. Afterwards the lamps swing a hair on their cords, the dials tremble and he rocks.',
};

export const DIY_COPY: JarvisPictureCopy = {
  kicker: 'Jarvis · open',
  title: 'You can make your own.',
  body: 'The code and the case files are open. Three people, three letters, each in their own colour.',
  alt: 'The word Diy as three cardboard letters in a red workshop, under the small black box on the wall. At first the letters lie flat and three people stand or kneel in front of them. In about two seconds three sheets of paper fly from the box to the people, then each letter stands up in turn with a small hop and takes its own colour, D pale coral, I tomato red, Y deep brick, and its person cheers. All three letters hop together. Afterwards the people bob gently, the letters sway and faint rings pulse from the box.',
};

/** A story page's words (the page module in this folder adds its drawing, and a photo if it has one). */
export interface JarvisStoryWords { id: string; copy: Copy; alt: string }

export const SENSOR_WORDS: JarvisStoryWords = {
  id: 'jarvis-sensor',
  copy: {
    kicker: '01 · PIR SENSOR',
    title: ['Walk up.', 'It wakes.'],
    body: 'A PIR sensor sits behind the white dome and senses when someone is in the room. When it senses me, Jarvis starts listening for my voice. When I walk away, it stops.',
    note: {
      label: 'The choice',
      head: 'Presence first, then voice.',
      text: 'It only listens when someone is there, so fewer false triggers. The cost: two steps, not one.',
    },
  },
  alt: 'A line drawing of the sensor head: a plate with a white dome and four LEDs. It draws itself and a small figure walks in, all in about two seconds; as he comes in range the rings from the dome turn solid, the four LEDs fill one after another and a bar marked listening fills, labelled 6 s. Then it holds, the figure looking up and the rings still pulsing. Beside it, two photographs: the PIR sensor\'s dome from the front, and its board from behind.',
};
export const VOICE_WORDS: JarvisStoryWords = {
  id: 'jarvis-voice',
  copy: {
    kicker: '02 · VOICE',
    title: ['Trained on', 'my own voice.'],
    body: 'I trained a voice model on my own recordings, for ten exact commands and nothing else. That is why it stays fast: it runs here, on the board.',
    note: {
      label: 'THE CHOICE',
      head: 'Explicit commands, on the board.',
      text: 'Faster and private, no cloud. The cost: careful tuning of the recordings and the cut-off.',
    },
  },
  alt: "A line drawing of six real recordings of the phrase Jarvis Lights On. In about two seconds the six traces draw themselves one under another, slide together onto one baseline, stretched to the same width, and lie over each other so a shared three-hump shape shows; then a bold line, the average of the six, draws over them. Labels name the six recordings, the 10 ms slices and the average, and a boxed fact says a match further off than 300 is rejected. Beside it, two photographs: the board's processor and the Maixduino board.",
};
export const WHY_WORDS: JarvisStoryWords = {
  id: 'jarvis-why',
  copy: {
    kicker: '03 · WHY',
    title: ['It stays', 'in the room.'],
    body: 'Commercial assistants felt slow and opaque. I wanted one I could understand and change.',
    note: {
      label: 'The constraint',
      head: 'Fast, and here.',
      text: 'The board itself recognises the phrase. Only a short on or off message goes to a Raspberry Pi in my home.',
    },
  },
  alt: 'A line drawing of a house with four things in a row inside it: a microphone, a Maixduino board, a Raspberry Pi 5 running Home Assistant, and a lamp. In about two seconds the house draws itself and a dot travels from the microphone to the board, the Pi and the lamp, each outline turning green as it arrives, and the lamp fills with green. A cloud outside the house, labelled no cloud needed, has nothing attached; it drifts slightly and the lamp glows faintly. Beside it, his wiring sketch.',
};
export const LIGHTS_WORDS: JarvisStoryWords = {
  id: 'jarvis-lights',
  copy: {
    kicker: '04 · LIGHTS',
    title: ['No screen.', 'Light gestures.'],
    body: 'Jarvis has no screen and no voice. It answers in light gestures: four white LEDs, and two light bars on the wall beside it.',
    note: {
      label: 'The choice',
      head: 'Light, not a voice.',
      text: 'Instant and quiet, no noise in the room. The cost: less expressive than speech.',
    },
  },
  alt: 'Three rows of the same four LED circles, drawn in about two seconds. On the first row, labelled starting up, a light fills one LED after another up the row and empties back down, ending with all four filled. On the second, listening, all four fill and stay, then breathe slightly. On the third, phrase heard, the speech LED blinks twice and ends filled. The four LEDs are named under the top row: system, speech, network, motion. Beside it, a photograph of the box on the wall with its lights on, a light bar on each side.',
};
export const MESSAGES_WORDS: JarvisStoryWords = {
  id: 'jarvis-messages',
  copy: {
    kicker: '05 · MESSAGES',
    title: ['One short', 'message.'],
    body: 'When Jarvis hears a phrase, it sends ON or OFF to Home Assistant, which runs on a Raspberry Pi in my home. Home Assistant does the rest.',
    note: {
      label: 'THE CHOICE',
      head: 'Messages, not direct wiring.',
      text: 'New devices are easy to add. The cost: more parts that all have to keep running.',
    },
  },
  alt: 'A line drawing in three parts joined by thin lines: Jarvis (the small sensor head), a Raspberry Pi 5 running Home Assistant, and a lamp. Below it, a table of four phrases and what each sends: Jarvis Lights On sends light: ON, Lights Off Jarvis sends light: OFF, Cooking Mode sends cooking: toggle, Goodnight Jarvis sends goodnight: toggle. In about two seconds everything draws itself, the first row lights up, a small pill reading light: ON travels from Jarvis to the Pi and on to the lamp, and the lamp fills. Beside it, a photograph of the finished case on my cutting mat.',
};
/** The case's size as measured on his photo (jarvis/case.ts labels its size lines with the same numbers). */
const CASE_WIDTH_MM = Math.round(JARVIS_PARTS.case.mm.w);
const CASE_LENGTH_MM = Math.round(JARVIS_PARTS.case.mm.l);
export const CASE_WORDS: JarvisStoryWords = {
  id: 'jarvis-case',
  copy: {
    kicker: '06 · OPEN SOURCE',
    title: ['Open', 'source.'],
    body: 'The code and the 3D files for the case are open. Anyone can build their own.',
    note: {
      label: 'THE RESULT',
      head: 'Top 10.',
      text: 'IoT & Edge AI Project Challenge 2024, run by Circuit Digest with DigiKey.',
    },
  },
  alt: `A line drawing of the 3D-printed case seen from above, long side upright. In under a second it draws itself: the lid's outline, the sensor head's rectangle at the top and the eight petals of the flower cut-out, each as measured. Then his real photograph of the case, on the cutting mat, fades in exactly under the lines, which stay on top at about half strength. Size lines appear: about ${CASE_WIDTH_MM} mm across and about ${CASE_LENGTH_MM} mm along, and a label pointing to the flower cut-out. Under it: measured from this photo, using the cutting mat's grid.`,
};

/** The six story pages' words, in the book's order. */
export const STORY_WORDS: JarvisStoryWords[] = [SENSOR_WORDS, VOICE_WORDS, WHY_WORDS, LIGHTS_WORDS, MESSAGES_WORDS, CASE_WORDS];
