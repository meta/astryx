// Copyright (c) Meta Platforms, Inc. and affiliates.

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

interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  chance(p: number): boolean;
}

function rng(seed: number): Rng {
  const next = mulberry32(seed);
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: items => items[Math.floor(next() * items.length)]!,
    chance: p => next() < p,
  };
}

/** A count as a feed shows it: 1,234 · 12.3K · 2.4M. */
export function compactCount(value: number): string {
  if (value < 10_000) {
    return value.toLocaleString('en-US');
  }
  if (value < 1_000_000) {
    return `${(Math.floor(value / 100) / 10).toString()}K`;
  }
  return `${(Math.floor(value / 100_000) / 10).toString()}M`;
}

// ---------------------------------------------------------------------------------------------------------------
// People

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly handle: string;
  readonly bio: string;
  readonly followers: number;
  /** Has something new on their profile today: the avatar wears the library's AvatarRing. */
  readonly hasNew: boolean;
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
];

const BIOS = [
  'Writing about small towns, trains and the people on them.',
  'Designer by day, bread person by night. Opinions about fonts. #typography',
  'Notes on gardening, weather and slow mornings.',
  'Here for the long threads. Building tools for #writers.',
  'Coffee, cameras and @hana.kim’s recommendations.',
  'Field recordings and city walks. Ask me about bus routes.',
];

function handleOf(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .trim()
    .split(/\s+/)
    .join('.');
}

export const ME: Person = {
  id: 'me',
  name: 'Alex Rivera',
  handle: 'alex.rivera',
  bio: 'Trying to write one good sentence a day. Posts about #design, maps and soup.',
  followers: 1284,
  hasNew: false,
};

export const PEOPLE: readonly Person[] = (() => {
  const r = rng(41);
  return NAMES.map((name, index) => ({
    id: `p${index + 1}`,
    name,
    handle: handleOf(name),
    bio: BIOS[index % BIOS.length]!,
    followers: r.int(180, 240_000),
    hasNew: index % 5 === 1,
  }));
})();

const BY_ID = new Map<string, Person>([
  [ME.id, ME],
  ...PEOPLE.map(item => [item.id, item] as const),
]);
const BY_HANDLE = new Map<string, Person>([
  [ME.handle, ME],
  ...PEOPLE.map(item => [item.handle, item] as const),
]);

export function person(id: string): Person {
  return BY_ID.get(id) ?? ME;
}
export function personByHandle(handle: string): Person | undefined {
  return BY_HANDLE.get(handle.replace(/^@/, '').toLowerCase());
}

/** Whom you follow when the app opens (the Following feed's authors). */
export const INITIAL_FOLLOWING: readonly string[] = PEOPLE.slice(0, 8).map(
  item => item.id,
);

// ---------------------------------------------------------------------------------------------------------------
// Posts

export interface Media {
  readonly seed: number;
  /** Width over height: 4:5 or square. */
  readonly ratio: number;
}

export const RATIO_PORTRAIT = 4 / 5;
export const RATIO_SQUARE = 1;

export interface Post {
  readonly id: string;
  readonly authorId: string;
  readonly text: string;
  readonly minutesAgo: number;
  readonly media: readonly Media[];
  /** The post this one quotes (shown as a card inside it). */
  readonly quoteId?: string;
  /** The post this one replies to; unset for a thread's root. */
  readonly parentId?: string;
  readonly likes: number;
  readonly reposts: number;
  readonly shares: number;
}

const OPENERS = [
  'Unpopular opinion: the best part of a trip is the train there.',
  'Spent the morning rearranging my desk instead of writing. Progress?',
  'Small joys: a library card, a bench in the sun, nowhere to be.',
  'Hot take — every app should let you undo for longer than five seconds.',
  'Tried the new bakery on the corner and I have notes.',
  'What is one tool you would never give up?',
  'Finally finished the long read I started in March.',
  'Rain all week, so naturally I bought more plants.',
  'Grid systems are just kindness for future you.',
  'If you see me talking to the sourdough, no you didn’t.',
  'Reminder that rest is part of the work.',
  'Walked a new route home and found three bookshops.',
  'Today I learned the word for the smell after rain.',
  'The quiet hour before everyone wakes up is undefeated.',
];

const MIDDLES = [
  'It turns out most of the work is deciding what to leave out.',
  'Nobody tells you how much of it is just showing up again the next day.',
  'I kept notes the whole way and will share them once they read like sentences.',
  'The trick, as far as I can tell, is to make the first version on purpose ugly.',
  'A friend pointed out that the same thing happened last year, which is somehow comforting.',
  'Every time I think I have it figured out, the light changes and I start over.',
];

const CLOSERS = [
  'Thoughts?',
  'More soon.',
  'Anyway, recommendations welcome.',
  'Tell me I am not alone.',
  'Write-up here: https://example.com/notes',
  'Photos below.',
];

const TAGS = [
  '#design',
  '#writing',
  '#maps',
  '#gardening',
  '#coffee',
  '#trains',
  '#books',
  '#photography',
  '#weekend',
];

const REPLIES = [
  'This is exactly how I feel about it.',
  'Saving this for later, thank you.',
  'Counterpoint: the train back is better.',
  'Okay but where is the bakery?',
  'Ha, same. Every single time.',
  'Adding this to my list.',
  'Did you try it with less water?',
  'I needed to read this today.',
  'The second photo is my favourite.',
  'Strong agree on the first part, less sure about the second.',
];

const CONTINUATIONS = [
  'Part two: the route itself, stop by stop.',
  'Adding a few more thoughts since people asked.',
  'Update: it worked, mostly. Details below.',
  'And the last one, I promise.',
];

const LONG_EXTRA =
  'I started by writing everything down, then crossed out half of it, then put a quarter back. The result is shorter than I wanted and longer than anyone asked for, which feels about right. If you have read this far, thank you — the comments last time changed how I think about the whole thing, and I am hoping for the same again.';

/** The index of a root (0–49) and how many images it carries (1–4). Twelve roots, mixed ratios. */
const IMAGE_ROOTS: ReadonlyArray<readonly [number, number]> = [
  [1, 3],
  [4, 1],
  [7, 2],
  [10, 4],
  [13, 1],
  [17, 3],
  [21, 2],
  [25, 1],
  [29, 4],
  [33, 2],
  [38, 1],
  [44, 3],
];
/** Quote posts: the root index that quotes, and the older root it quotes. */
const QUOTES: ReadonlyArray<readonly [number, number]> = [
  [2, 9],
  [6, 14],
  [11, 19],
  [16, 23],
  [20, 31],
  [27, 35],
  [34, 40],
  [41, 47],
];
/** Roots whose text runs long enough to clamp ("… more"). */
const LONG_ROOTS = new Set([0, 5, 12, 18, 26, 37]);

function mediaFor(index: number, count: number, r: Rng): Media[] {
  return Array.from({length: count}, (_, page) => ({
    seed: 7000 + index * 13 + page * 101,
    ratio: r.chance(0.5) ? RATIO_PORTRAIT : RATIO_SQUARE,
  }));
}

function rootText(index: number, r: Rng, author: Person): string {
  const parts = [OPENERS[index % OPENERS.length]!];
  if (r.chance(0.6) || LONG_ROOTS.has(index)) {
    parts.push(r.pick(MIDDLES));
  }
  if (r.chance(0.4)) {
    const other = PEOPLE[(index * 7 + 3) % PEOPLE.length]!;
    parts.push(`h/t @${other.id === author.id ? ME.handle : other.handle}`);
  }
  parts.push(r.pick(CLOSERS));
  if (r.chance(0.5)) {
    parts.push(r.pick(TAGS));
  }
  if (LONG_ROOTS.has(index)) {
    parts.push(LONG_EXTRA);
  }
  return parts.join(' ');
}

interface Generated {
  roots: Post[];
  replies: Post[];
  continued: Set<string>;
}

const GENERATED: Generated = (() => {
  const r = rng(2026);
  const images = new Map(IMAGE_ROOTS);
  const quotes = new Map(QUOTES);
  const roots: Post[] = Array.from({length: 50}, (_, index) => {
    const author = PEOPLE[(index * 3) % PEOPLE.length]!;
    const imageCount = images.get(index);
    const quoted = quotes.get(index);
    return {
      id: `t${index + 1}`,
      authorId: author.id,
      text: rootText(index, r, author),
      minutesAgo: 6 + index * 37 + r.int(0, 20),
      media: imageCount ? mediaFor(index, imageCount, r) : [],
      ...(quoted !== undefined ? {quoteId: `t${quoted + 1}`} : null),
      likes: r.int(0, 2400),
      reposts: r.int(0, 140),
      shares: r.int(0, 40),
    };
  });

  // 10 threads of 3 replies each (30): the shapes alternate so threads run 2–4 deep (root included).
  //   chain:   root ← a ← b ← c        (4 deep)
  //   branch:  root ← a ← b, root ← c  (3 deep)
  //   flat:    root ← a, root ← b ← c  (3 deep, then 2)
  const replies: Post[] = [];
  const continued = new Set<string>();
  const threadRoots = [0, 1, 3, 5, 8, 12, 15, 18, 22, 26];
  threadRoots.forEach((rootIndex, thread) => {
    const root = roots[rootIndex]!;
    const shape = thread % 3;
    const isContinued = thread % 3 === 0 && thread < 10 && continued.size < 4;
    const ids = [0, 1, 2].map(step => `${root.id}-r${step + 1}`);
    const parents =
      shape === 0
        ? [root.id, ids[0]!, ids[1]!]
        : shape === 1
          ? [root.id, ids[0]!, root.id]
          : [root.id, root.id, ids[1]!];
    ids.forEach((id, step) => {
      const authorId =
        step === 0 && isContinued
          ? root.authorId
          : PEOPLE[(rootIndex + step * 5 + 2) % PEOPLE.length]!.id;
      const text =
        step === 0 && isContinued
          ? CONTINUATIONS[continued.size % CONTINUATIONS.length]!
          : REPLIES[(thread * 3 + step) % REPLIES.length]!;
      replies.push({
        id,
        authorId,
        text,
        minutesAgo: Math.max(1, root.minutesAgo - 3 - step * 4),
        media: thread === 4 && step === 1 ? mediaFor(90 + thread, 1, r) : [],
        parentId: parents[step]!,
        likes: r.int(0, 300),
        reposts: r.int(0, 12),
        shares: r.int(0, 6),
      });
    });
    if (isContinued) {
      continued.add(root.id);
    }
  });
  return {roots, replies, continued};
})();

/** The 50 thread roots, newest first. */
export const ROOTS: readonly Post[] = GENERATED.roots;
/** The 30 replies (10 threads). */
export const REPLY_POSTS: readonly Post[] = GENERATED.replies;
export const ALL_POSTS: readonly Post[] = [...ROOTS, ...REPLY_POSTS];

/** Two posts a pull to refresh brings in at the top of For you (once). */
export const FRESH_POSTS: readonly Post[] = [
  {
    id: 'fresh-1',
    authorId: PEOPLE[4]!.id,
    text: 'Just landed. The view on the way in was unreal. #photography',
    minutesAgo: 0,
    media: [
      {seed: 9901, ratio: RATIO_PORTRAIT},
      {seed: 9902, ratio: RATIO_SQUARE},
    ],
    likes: 3,
    reposts: 0,
    shares: 0,
  },
  {
    id: 'fresh-2',
    authorId: PEOPLE[9]!.id,
    text: 'Morning! What is everyone reading this week?',
    minutesAgo: 1,
    media: [],
    likes: 1,
    reposts: 0,
    shares: 0,
  },
];

/**
 * A root's continuation by its own author (the first reply, when the author wrote it): the feed draws the two as one
 * connected unit, the way a self-thread reads.
 */
export function continuationOf(
  postId: string,
  replies: readonly Post[] = REPLY_POSTS,
): Post | undefined {
  const root = ALL_POSTS.find(item => item.id === postId);
  if (!root || !GENERATED.continued.has(postId)) {
    return undefined;
  }
  return replies.find(
    item => item.parentId === postId && item.authorId === root.authorId,
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Activity

export type ActivityKind =
  'like' | 'reply' | 'follow' | 'mention' | 'quote' | 'repost';

export interface Activity {
  readonly id: string;
  readonly kind: ActivityKind;
  readonly personId: string;
  /** The post it is about (yours for like/repost/quote/reply; theirs for a mention). */
  readonly postId?: string;
  readonly minutesAgo: number;
  readonly isNew: boolean;
}

const ACTIVITY_KINDS: readonly ActivityKind[] = [
  'like',
  'reply',
  'follow',
  'like',
  'mention',
  'quote',
  'repost',
  'like',
];

/** Your own posts when the app opens: four roots (the Profile's Posts tab) and two replies (its Replies tab). */
export const MY_POSTS: readonly Post[] = [
  {
    id: 'me-1',
    authorId: ME.id,
    text: 'Maps are just stories about where things are. #maps',
    minutesAgo: 90,
    media: [],
    likes: 48,
    reposts: 3,
    shares: 1,
  },
  {
    id: 'me-2',
    authorId: ME.id,
    text: 'Soup season is open. Accepting recipes, especially weird ones.',
    minutesAgo: 600,
    media: [{seed: 8801, ratio: RATIO_SQUARE}],
    likes: 112,
    reposts: 9,
    shares: 4,
  },
  {
    id: 'me-3',
    authorId: ME.id,
    text: 'Rewrote the intro four times and the first version was best. Classic.',
    minutesAgo: 2400,
    media: [],
    likes: 31,
    reposts: 0,
    shares: 0,
  },
  {
    id: 'me-4',
    authorId: ME.id,
    text: 'A good default is a decision you make once so other people never have to. #design',
    minutesAgo: 5200,
    media: [],
    likes: 260,
    reposts: 22,
    shares: 8,
  },
  {
    id: 'me-r1',
    authorId: ME.id,
    text: 'The train back is better and I will not be taking questions.',
    minutesAgo: 30,
    media: [],
    parentId: 't1',
    likes: 6,
    reposts: 0,
    shares: 0,
  },
  {
    id: 'me-r2',
    authorId: ME.id,
    text: 'Seconding this, it changed my mornings.',
    minutesAgo: 400,
    media: [],
    parentId: 't4',
    likes: 2,
    reposts: 0,
    shares: 0,
  },
];

/** Posts you had reposted when the app opens (the Profile's Reposts tab). */
export const INITIAL_REPOSTS: readonly string[] = ['t3', 't9'];

export const ACTIVITY: readonly Activity[] = (() => {
  const r = rng(77);
  const mine = MY_POSTS.filter(post => !post.parentId);
  return Array.from({length: 40}, (_, index) => {
    const kind = ACTIVITY_KINDS[index % ACTIVITY_KINDS.length]!;
    const who = PEOPLE[(index * 7 + 1) % PEOPLE.length]!;
    const postId =
      kind === 'follow'
        ? undefined
        : kind === 'mention'
          ? ROOTS[(index * 3) % ROOTS.length]!.id
          : mine[index % mine.length]!.id;
    return {
      id: `a${index + 1}`,
      kind,
      personId: who.id,
      ...(postId !== undefined ? {postId} : null),
      minutesAgo: 4 + index * 53 + r.int(0, 30),
      isNew: index < 6,
    };
  });
})();

/** Searches people by name or handle and posts by their words (case-insensitive substring). */
export function searchPeople(
  query: string,
  people: readonly Person[] = PEOPLE,
): Person[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) {
    return [];
  }
  return people.filter(
    item =>
      item.name.toLocaleLowerCase().includes(q) ||
      item.handle.includes(q.replace(/^@/, '')),
  );
}
export function searchPosts(
  query: string,
  posts: readonly Post[] = ROOTS,
): Post[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) {
    return [];
  }
  return posts.filter(item => item.text.toLocaleLowerCase().includes(q));
}

/** Trending topics on Search (tag, post count). */
export const TRENDING: ReadonlyArray<{
  readonly tag: string;
  readonly count: number;
}> = TAGS.map((tag, index) => ({tag: tag.slice(1), count: 4200 - index * 380}));
