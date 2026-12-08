/**
 * Real GitHub activity for @adiind (fetched via `gh api graphql`, 2026-12-07).
 * Only public pull requests are listed by title so no private repo names are exposed.
 */
export interface MergedPR {
  number: number;
  repo: string;
  title: string;
  additions: number;
  deletions: number;
  date: string;
}

export const GITHUB_PROFILE = {
  handle: '@adiind',
  url: 'https://github.com/adiind',
  contributionsYear: 930,
  mergedPRsTotal: 120,
  reposTotal: 44,
  publicRepos: 17,
} as const;

export const PUBLIC_MERGED_PRS: MergedPR[] = [
  {
    number: 97,
    repo: 'Porfolio',
    title: 'Human-voice portfolio copy pass, resume PDF rebuild, and self-hosted assets',
    additions: 1457,
    deletions: 1524,
    date: 'Dec 2026',
  },
  {
    number: 96,
    repo: 'Porfolio',
    title: 'Optimize 3D graphics, shaders, and asset loading across mat, Bot, and Sound',
    additions: 8160,
    deletions: 151633,
    date: 'Dec 2026',
  },
  {
    number: 94,
    repo: 'Porfolio',
    title: 'Self lockbox: out of the scene in every close-up that is not Self\'s',
    additions: 102,
    deletions: 2,
    date: 'Dec 2026',
  },
  {
    number: 90,
    repo: 'Porfolio',
    title: 'Canonicalize portfolio URLs in the Cloudflare Worker',
    additions: 90,
    deletions: 13,
    date: 'Nov 2026',
  },
  {
    number: 89,
    repo: 'Porfolio',
    title: 'Check dialog Back/Forward history in a real browser',
    additions: 134,
    deletions: 9,
    date: 'Nov 2026',
  },
  {
    number: 87,
    repo: 'Porfolio',
    title: 'Make the test suite watch behaviour, not implementation',
    additions: 195,
    deletions: 613,
    date: 'Nov 2026',
  },
  {
    number: 86,
    repo: 'Porfolio',
    title: 'Check every case study\'s way out in a real browser',
    additions: 406,
    deletions: 2,
    date: 'Nov 2026',
  },
  {
    number: 82,
    repo: 'Porfolio',
    title: 'Run the type check and every test inside the build and on every push',
    additions: 60,
    deletions: 12,
    date: 'Nov 2026',
  },
];
