/**
 * His public GitHub repositories, one 3.5" floppy disk each, for the floppy stack on the home mat (./floppyLayer.ts).
 * Every disk has a bold visual thumbnail and a catchy, honest one-liner grounded in the real repository.
 */
export interface FloppyRepo {
  id: string;
  /** the title printed on the label */
  name: string;
  /** short, punchy one-liner that sells the project */
  description: string;
  /** GitHub's primary language and its colour on GitHub; null when GitHub shows none */
  language: { name: string; color: string } | null;
  url: string;
  /** the molded shell's colour (1998 Apple Bondi Blue / Ice / Blueberry / Indigo / Graphite translucent polycarbonate) */
  shell: string;
  /** thumbnail printed at the top of the label */
  picture: string;
  /** where to crop the picture vertically, 0 its top to 1 its bottom */
  focusY?: number;
}

const TS = { name: 'TypeScript', color: '#3178c6' };

/**
 * Top of the stack first. One cohesive 1998 Apple translucent polycarbonate family (iMac G3 Bondi Blue,
 * Ice, Blueberry, Indigo, Graphite) so the stack and carousel read as a single iconic studio collection.
 */
export const FLOPPY_REPOS: FloppyRepo[] = [
  {
    id: 'dpi-layered-music-maker', name: 'dpi-layered-music-maker',
    description: 'Tap NFC cards, spin encoders, watch music light up live.',
    language: TS, url: 'https://github.com/adiind/dpi-layered-music-maker', shell: '#0d9aa8', // 1998 Bondi Blue
    picture: '/images/mat/floppies/dpi.webp', focusY: 0.12,
  },
  {
    id: 'Porfolio', name: 'Porfolio',
    description: 'You\'re standing inside it: 3D cutting mat, flip books, zero templates.',
    language: TS, url: 'https://github.com/adiind/Porfolio', shell: '#42b8cc', // Frosted Aqua Ice
    picture: '/images/mat/floppies/porfolio.webp', focusY: 0.42,
  },
  {
    id: 'diy-jarvis', name: 'diy-jarvis',
    description: 'Talk to your room: local smart-home voice assistant over MQTT.',
    language: { name: 'C', color: '#555555' }, url: 'https://github.com/adiind/diy-jarvis', shell: '#2678d9', // 1999 Blueberry
    picture: '/images/mat/floppies/jarvis.webp', focusY: 0.5,
  },
  {
    id: 'astry-portfolio', name: 'astry-portfolio',
    description: 'Build a modular portfolio like snapping architectural blocks together.',
    language: TS, url: 'https://github.com/adiind/astry-portfolio', shell: '#7ecde0', // Snow Frost Ice
    picture: '/images/mat/floppies/astry.webp', focusY: 0.5,
  },
  {
    id: 'bambu-account-switcher', name: 'bambu-account-switcher',
    description: 'Swap Bambu Studio accounts on macOS in one click, no re-logins.',
    language: null, url: 'https://github.com/adiind/bambu-account-switcher', shell: '#0a7e8f', // Deep Bondi Teal
    picture: '/images/mat/floppies/bambu.webp', focusY: 0.48,
  },
  {
    id: 'Helios', name: 'Helios',
    description: 'A 3D-printed kinetic lamp that opens and breathes with light.',
    language: null, url: 'https://github.com/adiind/Helios', shell: '#2d58bf', // 2000 Indigo
    picture: '/images/mat/floppies/helios.webp', focusY: 0.55,
  },
  {
    id: 'mechatronics-rack-ui', name: 'mechatronics-rack-ui',
    description: 'Search a resistor, light up the exact drawer. No more digging.',
    language: { name: 'Python', color: '#3572a5' }, url: 'https://github.com/adiind/mechatronics-rack-ui', shell: '#1fb2ba', // Lagoon Aqua
    picture: '/images/mat/floppies/rack.webp', focusY: 0.52,
  },
  {
    id: 'mercury-vault', name: 'mercury-vault',
    description: 'An AI agent\'s live Obsidian brain: research, threads, and linked memory.',
    language: { name: 'CSS', color: '#663399' }, url: 'https://github.com/adiind/mercury-vault', shell: '#546e87', // 1999 Graphite
    picture: '/images/mat/floppies/mercury.webp', focusY: 0.48,
  },
  {
    id: 'makerspace-printer-safe-demo', name: 'makerspace-printer-safe-demo',
    description: 'Command a whole 3D-printer fleet from one clean live dashboard.',
    language: { name: 'HTML', color: '#e34c26' }, url: 'https://github.com/adiind/makerspace-printer-safe-demo', shell: '#5aa7de', // Translucent Sky Ice
    picture: '/images/mat/floppies/makerspace.webp', focusY: 0.5,
  },
  {
    id: 'studio-control-handoff', name: 'studio-control-handoff',
    description: 'One Raspberry Pi running studio lights, cameras, and hardware agents.',
    language: null, url: 'https://github.com/adiind/studio-control-handoff', shell: '#1488ab', // Classic Bondi
    picture: '/images/mat/floppies/studio-pi.webp', focusY: 0.5,
  },
];
