// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The 9 token colour families an avatar or a piece of art is drawn from. */
export type Tone =
  | 'blue'
  | 'cyan'
  | 'green'
  | 'orange'
  | 'pink'
  | 'purple'
  | 'red'
  | 'teal'
  | 'yellow';
export const TONES: readonly Tone[] = [
  'blue',
  'cyan',
  'green',
  'orange',
  'pink',
  'purple',
  'red',
  'teal',
  'yellow',
];

/** The fixed "now" every relative time is measured from: 5 Nov 2026, 18:00 UTC. */
export const NOW = Date.UTC(2026, 10, 5, 18, 0);
/** An absolute ISO time `minutes` before `NOW` (what the library's Timestamp takes). */
export function ago(minutes: number): string {
  return new Date(NOW - minutes * 60_000).toISOString();
}

/** A small, fast, seedable PRNG (public domain). Returns floats in [0, 1). */
/* eslint-disable no-bitwise -- mulberry32 is defined by 32-bit integer operations */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
/* eslint-enable no-bitwise */

export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  chance(p: number): boolean;
}

export function rng(seed: number): Rng {
  const next = mulberry32(seed);
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: items => items[Math.floor(next() * items.length)]!,
    chance: p => next() < p,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// People

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly handle: string;
  readonly tone: Tone;
  readonly bio: string;
}

const NAMES = [
  'Ada Brooks',
  'Leo Marsh',
  'Mina Okafor',
  'Sam Ito',
  'Priya Nair',
  'Jonas Weber',
  'Lucía Ortega',
  'Theo Grant',
  'Hana Kim',
  'Omar Haddad',
  'Iris Novak',
  'Kai Mendes',
  'Zoe Laurent',
  'Ravi Shah',
  'Elena Petrova',
  'Noah Fischer',
  'Amara Diallo',
  'Felix Moreau',
  'Yuki Tanaka',
  'Maximiliana Oyelaran-Whitfield',
  'Ben Cole',
  'Sofia Rossi',
  'Arjun Rao',
  'Clara Lind',
];

const BIOS = [
  'Morning light and long walks.',
  'Film, coffee, small towns.',
  'Making things with my hands.',
  'Plants on every windowsill.',
  'Collecting skies one city at a time.',
  'Weekend baker. Weekday bus spotter.',
];

function handleOf(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .trim()
    .split(/\s+/)
    .join('.');
}

export const PEOPLE: readonly Person[] = NAMES.map((name, index) => ({
  id: `p${index}`,
  name,
  handle: handleOf(name),
  tone: TONES[(index * 4 + 1) % TONES.length]!,
  bio: BIOS[index % BIOS.length]!,
}));

/** The signed-in person (the Profile tab, "Your story", new posts and comments). */
export const ME: Person = {
  id: 'me',
  name: 'Robin Vale',
  handle: 'robin.vale',
  tone: 'teal',
  bio: 'Notes from walks, kitchens and train windows. #slowdays',
};

const BY_ID = new Map<string, Person>([
  [ME.id, ME],
  ...PEOPLE.map(item => [item.id, item] as const),
]);
export function person(id: string): Person {
  const found = BY_ID.get(id);
  if (!found) {
    throw new Error(`Unknown person ${id}`);
  }
  return found;
}
export function personByHandle(handle: string): Person | undefined {
  return [ME, ...PEOPLE].find(item => item.handle === handle);
}

// ---------------------------------------------------------------------------------------------------------------
// Art (placeholder photos)

/** A procedural placeholder photo: the seed picks its recipe and fills; `ratio` is width / height. */
export interface Art {
  readonly seed: number;
  readonly ratio: number;
  /** A photo the person shared from their library: its exported copy (`file://` URI) and that copy's cache name. */
  readonly file?: string;
  readonly fileName?: string;
}

export const RATIO_SQUARE = 1;
export const RATIO_PORTRAIT = 4 / 5;
export const RATIO_STORY = 9 / 16;

// ---------------------------------------------------------------------------------------------------------------
// Captions and comments

const TAGS = [
  'goldenhour',
  'filmlook',
  'citywalks',
  'slowdays',
  'homecooking',
  'weekendaway',
  'greenery',
  'architecture',
  'seaside',
  'studio',
  'coffeebreak',
  'nightshift',
];
const OPENERS = [
  'Caught the last of the light on the way home',
  'Sunday plans: nothing at all',
  'This corner of the market never gets old',
  'Tried the recipe again and it finally worked',
  'Three days, two trains and one very good bakery',
  'Found a quiet bench and stayed for an hour',
  'The view from the studio this morning',
  'Back to the place where it all started',
  'Some colours only show up in November',
  'Small wins, big breakfasts',
];
const MIDDLES = [
  'with @{a}, who insisted on one more stop',
  'thanks to @{a} for the tip',
  'shot on an old camera @{a} lent me',
  'and @{a} still says the first one was better',
  'while @{a} and @{b} argued about the route',
  '',
];
const CLOSERS = [
  'Long story short: we are going back next month, and this time I am bringing a proper tripod, a thermos and a lot more patience than last time.',
  'Swipe for the blooper.',
  'More soon.',
  '',
  'If you know, you know.',
  'The rest of the roll is even better, honestly.',
];

function caption(r: Rng, others: readonly Person[]): string {
  const a = r.pick(others).handle;
  let b = r.pick(others).handle;
  if (b === a) {
    b =
      others[(others.findIndex(item => item.handle === a) + 1) % others.length]!
        .handle;
  }
  const parts = [
    r.pick(OPENERS),
    r.pick(MIDDLES).replace('{a}', a).replace('{b}', b),
  ].filter(Boolean);
  const head = `${parts.join(' ')}.`;
  const closer = r.pick(CLOSERS);
  const tagCount = r.int(1, 3);
  const tags: string[] = [];
  while (tags.length < tagCount) {
    const tag = r.pick(TAGS);
    if (!tags.includes(tag)) {
      tags.push(tag);
    }
  }
  return [head, closer, tags.map(tag => `#${tag}`).join(' ')]
    .filter(Boolean)
    .join(' ');
}

export interface Comment {
  readonly id: string;
  readonly authorId: string;
  readonly text: string;
  readonly minutesAgo: number;
  readonly likes: number;
}

const COMMENT_BANK = [
  'This is beautiful 😍',
  'Where is this? Adding it to the list.',
  'The colours!!',
  '@{a} we need to go here',
  'Okay this one is my favourite so far',
  'Saving this for the weekend #inspo',
  'How do you always find the light like this?',
  'Miss this place so much',
  'Recipe please 🙏',
  'The second photo 👏',
  'Frame it.',
  'Can confirm, the bakery is unreal @{a}',
];

function comments(
  r: Rng,
  postIndex: number,
  count: number,
  others: readonly Person[],
  maxAge: number,
): Comment[] {
  return Array.from({length: count}, (_, index) => ({
    id: `c${postIndex}-${index}`,
    authorId: r.pick(others).id,
    text: r.pick(COMMENT_BANK).replace('{a}', r.pick(others).handle),
    minutesAgo: r.int(1, Math.max(2, maxAge)),
    likes: r.chance(0.5) ? r.int(1, 240) : 0,
  })).sort((x, y) => y.likes - x.likes);
}

// ---------------------------------------------------------------------------------------------------------------
// Posts

export interface Post {
  readonly id: string;
  readonly authorId: string;
  readonly location?: string;
  readonly media: readonly Art[];
  readonly caption: string;
  readonly likes: number;
  /** A follower named in "Liked by … and N others". */
  readonly likedById: string;
  readonly comments: readonly Comment[];
  /** Total comments (the sheet shows the first few as loaded). */
  readonly commentCount: number;
  readonly minutesAgo: number;
}

const LOCATIONS = [
  'Harbour Steps',
  'Old Town',
  'North Market',
  'Riverside Park',
  'Hill Station',
  'The Studio',
  'Lakeside',
  'Central Library',
];

function makePost(
  index: number,
  seedBase: number,
  authorId: string,
  minutesAgo: number,
): Post {
  const r = rng(seedBase + index * 7919);
  const others = PEOPLE.filter(item => item.id !== authorId);
  const roll = r.next();
  const ratio = roll < 0.6 || roll >= 0.85 ? RATIO_SQUARE : RATIO_PORTRAIT;
  const count = roll >= 0.85 ? r.int(2, 6) : 1;
  const media = Array.from({length: count}, (_, page) => ({
    seed: seedBase + index * 101 + page * 13,
    ratio,
  }));
  const commentCount = r.chance(0.15) ? 0 : r.int(1, 18);
  return {
    id: `post-${seedBase}-${index}`,
    authorId,
    location: r.chance(0.55) ? r.pick(LOCATIONS) : undefined,
    media,
    caption: caption(r, others),
    likes: r.chance(0.2) ? r.int(1200, 48000) : r.int(3, 980),
    likedById: r.pick(others).id,
    comments: comments(
      r,
      index,
      Math.min(commentCount, 12),
      others,
      minutesAgo,
    ),
    commentCount,
    minutesAgo,
  };
}

/** The home feed: 50 posts, newest first, by everyone but the signed-in person. */
export const FEED: readonly Post[] = Array.from({length: 50}, (_, index) =>
  makePost(
    index,
    1000,
    PEOPLE[(index * 5) % PEOPLE.length]!.id,
    12 + index * 47 + (index % 3) * 9,
  ),
);

/** The posts a pull to refresh brings in (shown once, at the top). */
export const FRESH_POSTS: readonly Post[] = Array.from(
  {length: 2},
  (_, index) =>
    makePost(
      index,
      5000,
      PEOPLE[(index * 7 + 3) % PEOPLE.length]!.id,
      1 + index * 3,
    ),
);

/** The signed-in person's own posts (the Profile grid): 30, newest first. */
export const MY_POSTS: readonly Post[] = Array.from({length: 30}, (_, index) =>
  makePost(index, 9000, ME.id, 300 + index * 1440),
);

// ---------------------------------------------------------------------------------------------------------------
// Stories

export interface StoryFrame {
  readonly seed: number;
  readonly minutesAgo: number;
}

export interface Story {
  readonly id: string;
  readonly personId: string;
  readonly frames: readonly StoryFrame[];
  /** Seen at launch (3 of 12). */
  readonly seen: boolean;
}

/** 12 stories, the last 3 already seen, each 2–5 frames of 9:16 art. */
export const STORIES: readonly Story[] = Array.from(
  {length: 12},
  (_, index) => {
    const r = rng(300 + index * 31);
    const frames = Array.from({length: r.int(2, 5)}, (__, frame) => ({
      seed: 7000 + index * 17 + frame * 5,
      minutesAgo: r.int(20, 1300),
    })).sort((x, y) => y.minutesAgo - x.minutesAgo);
    return {
      id: `story-${index}`,
      personId: PEOPLE[(index * 3 + 2) % PEOPLE.length]!.id,
      frames,
      seen: index >= 9,
    };
  },
);

// ---------------------------------------------------------------------------------------------------------------
// Explore and search

export interface ExploreCell {
  readonly id: string;
  readonly art: Art;
  readonly post: Post;
}

/** 120 explore cells; each opens a post. */
export const EXPLORE: readonly ExploreCell[] = Array.from(
  {length: 120},
  (_, index) => {
    const post = makePost(
      index,
      20000,
      PEOPLE[(index * 11 + 4) % PEOPLE.length]!.id,
      60 + index * 23,
    );
    return {
      id: `explore-${index}`,
      art: {seed: post.media[0]!.seed, ratio: RATIO_SQUARE},
      post,
    };
  },
);

/** Tags with a deterministic post count, for search results. */
export const TAG_COUNTS: readonly {tag: string; count: number}[] = TAGS.map(
  (tag, index) => ({tag, count: 1200 + ((index * 7919) % 90000)}),
);

// ---------------------------------------------------------------------------------------------------------------
// Profile

export interface Highlight {
  readonly id: string;
  readonly name: string;
  readonly seed: number;
}

export const HIGHLIGHTS: readonly Highlight[] = [
  {id: 'h0', name: 'Kitchen', seed: 4410},
  {id: 'h1', name: 'Trains', seed: 4420},
  {id: 'h2', name: 'Seaside', seed: 4430},
];

export const PROFILE_STATS = {followers: 1284, following: 312} as const;

// ---------------------------------------------------------------------------------------------------------------
// Activity

export type ActivityKind = 'liked' | 'commented' | 'followed' | 'mentioned';

export interface Activity {
  readonly id: string;
  readonly kind: ActivityKind;
  readonly personId: string;
  readonly minutesAgo: number;
  readonly text?: string;
  /** The post's art (likes, comments, mentions). */
  readonly art?: Art;
  /** Unread at launch (the tab's badge). */
  readonly isNew: boolean;
}

const ACTIVITY_KINDS: readonly ActivityKind[] = [
  'liked',
  'liked',
  'commented',
  'followed',
  'liked',
  'mentioned',
];

export const ACTIVITY: readonly Activity[] = Array.from(
  {length: 26},
  (_, index) => {
    const r = rng(600 + index * 13);
    const kind = ACTIVITY_KINDS[index % ACTIVITY_KINDS.length]!;
    const minutesAgo = 4 + index * index * 37;
    const art =
      kind === 'followed'
        ? undefined
        : MY_POSTS[r.int(0, MY_POSTS.length - 1)]!.media[0];
    const text =
      kind === 'commented' || kind === 'mentioned'
        ? r.pick(COMMENT_BANK).replace('{a}', ME.handle)
        : undefined;
    return {
      id: `activity-${index}`,
      kind,
      personId: PEOPLE[(index * 7 + 5) % PEOPLE.length]!.id,
      minutesAgo,
      text,
      art,
      isNew: index < 4,
    };
  },
);

/** The quick emoji row above the comment composer. */
export const QUICK_EMOJI: readonly string[] = [
  '❤️',
  '🙌',
  '🔥',
  '👏',
  '😢',
  '😍',
  '😮',
  '😂',
];

/** "1,234" / "12.3K" / "1.2M": compact counts the way photo apps show them. */
export function compactCount(value: number): string {
  if (value < 10_000) {
    return value.toLocaleString('en-US');
  }
  if (value < 1_000_000) {
    return `${(value / 1000).toFixed(value < 100_000 ? 1 : 0).replace(/\.0$/, '')}K`;
  }
  return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
}
