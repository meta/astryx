// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Notes feed's mock data: deterministic and generated in code (no network, no assets). Every generator runs from a
 * fixed seed through `mulberry32`, so a judge sees the same people and notes on every launch and on both platforms.
 * Names are plain and generic (English, with Chinese, Japanese and Korean samples so titles and bodies exercise CJK line
 * breaking); avatars are initials; covers are procedural `PlaceholderArt` seeds at the cover ratios a notes feed uses
 * (3:4 most, then 1:1 and 4:3). Times are minutes before the fixed anchor `NOW`, never `Date.now()`.
 *
 * The feed pages: `FIRST_PAGE` notes at launch, then `notesPage(n)` for each infinite-load page (up to `PAGE_COUNT`),
 * and `FRESH_NOTES` for the first pull to refresh.
 */
import type {TOPIC_LABELS} from './strings';

export type Topic = Exclude<keyof typeof TOPIC_LABELS, 'all'>;
export const TOPICS: readonly Topic[] = [
  'food',
  'travel',
  'home',
  'style',
  'fitness',
  'books',
  'pets',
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

/** A compact count: 999, 1.2K, 12K, 1.2M (one decimal under ten). */
export function compactCount(count: number): string {
  if (count < 1000) {
    return String(count);
  }
  const [value, unit] =
    count < 1_000_000 ? [count / 1000, 'K'] : [count / 1_000_000, 'M'];
  const shown = value < 10 ? Math.floor(value * 10) / 10 : Math.floor(value);
  return `${shown}${unit}`;
}

// ---------------------------------------------------------------------------------------------------------------
// People

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly handle: string;
  readonly bio: string;
  readonly following: number;
  readonly followers: number;
  readonly likesAndSaves: number;
}

const NAMES = [
  'Mia Hart',
  'Leo Brandt',
  '林小雨',
  'Nora Quinn',
  '佐藤 花子',
  'Owen Pike',
  '김민지',
  'Ivy Chen',
  'Theo Lund',
  'Ana Ruiz',
  '王一然',
  'Jude Okoro',
  'Lena Vogel',
  '高橋 蓮',
  'Ruby Shah',
  'Felix Dumont',
  '이서준',
  'Maya Kapoor',
  'Sol Ferreira',
  '陈思远',
  'Clara Holm',
  'Ezra Bell',
];

const BIOS = [
  'Small kitchen, big appetite.',
  'Weekend trains and window seats.',
  '收集城市里的小角落。',
  'Plants, linen and slow mornings.',
  '毎日のお弁当と散歩の記録。',
  'Lifting, stretching, sleeping well.',
  '책과 커피, 그리고 산책.',
  'Thrift finds and patched denim.',
];

function handleOf(name: string, index: number): string {
  const latin = name
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .trim();
  return latin ? latin.split(/\s+/).join('.') : `notes.${1000 + index * 37}`;
}

export const ME: Person = {
  id: 'me',
  name: 'You',
  handle: 'you',
  bio: 'Notes on food, trips and small joys.',
  following: 128,
  followers: 342,
  likesAndSaves: 2860,
};

export const PEOPLE: readonly Person[] = (() => {
  const r = rng(11);
  return NAMES.map((name, index) => ({
    id: `p${index}`,
    name,
    handle: handleOf(name, index),
    bio: BIOS[index % BIOS.length]!,
    following: r.int(20, 900),
    followers: r.int(300, 240_000),
    likesAndSaves: r.int(2_000, 3_200_000),
  }));
})();

export function person(id: string): Person {
  return id === ME.id ? ME : (PEOPLE.find(item => item.id === id) ?? ME);
}

/** The people the session starts out following (the Follow feed's authors). */
export const INITIAL_FOLLOWING: readonly string[] = [
  'p1',
  'p2',
  'p4',
  'p7',
  'p11',
  'p15',
];

// ---------------------------------------------------------------------------------------------------------------
// Notes

export interface Cover {
  readonly seed: number;
  /** Width over height (PlaceholderArt's `ratio`). */
  readonly ratio: number;
}

export interface Comment {
  readonly id: string;
  readonly authorId: string;
  readonly text: string;
  readonly minutesAgo: number;
  readonly likes: number;
}

export interface Note {
  readonly id: string;
  readonly authorId: string;
  readonly topic: Topic;
  readonly title: string;
  readonly body: string;
  readonly tags: readonly string[];
  /** The cover is the first image; the note page pages through all of them. */
  readonly images: readonly Cover[];
  readonly likes: number;
  readonly saves: number;
  readonly comments: readonly Comment[];
  readonly commentCount: number;
  readonly minutesAgo: number;
  readonly place: string;
}

/** The cover ratios (width / height): 3:4 portrait most often, then square, then 4:3 landscape. */
export const RATIO_PORTRAIT = 3 / 4;
export const RATIO_SQUARE = 1;
export const RATIO_LANDSCAPE = 4 / 3;

const TITLES: Record<Topic, readonly string[]> = {
  food: [
    'Ten-minute miso noodles for busy weeknights',
    'The crispiest roast potatoes I have ever made',
    '周末在家做的葱油拌面，十分钟搞定',
    'Lemon olive oil cake',
    '朝ごはんの定番、ふわふわ卵サンド',
    'A tiny bakery worth the queue',
  ],
  travel: [
    'Three slow days by the lake, a full itinerary',
    '山里的小镇，清晨的雾和一碗热豆浆',
    'Night trains: how to sleep well and wake up somewhere new',
    'Coastal walk',
    '京都の路地裏で見つけた静かなカフェ',
    'What I packed for two weeks in one carry-on',
  ],
  home: [
    'Renter-friendly shelf that changed my hallway',
    '小户型客厅改造，前后对比',
    'Linen, wood and one good lamp',
    'My balcony herb garden after one year',
    '작은 방을 넓어 보이게 하는 다섯 가지 방법',
  ],
  style: [
    'One coat, five outfits for autumn',
    '秋天的大地色穿搭，舒服又耐看',
    'Mending a favourite sweater',
    'Capsule wardrobe, honest review after six months',
    '古着屋さんで見つけた一点もの',
  ],
  fitness: [
    'A 20-minute morning stretch I actually keep doing',
    '跑步第一百天的变化',
    'Beginner kettlebell routine',
    'How I learned to enjoy rest days',
    '집에서 하는 15분 코어 운동',
  ],
  books: [
    'Five short novels for one long weekend',
    '最近读完的三本书，推荐给你',
    'Reading nook',
    'Notes from a year of reading poetry every morning',
    '雨の日に読みたい本',
  ],
  pets: [
    'Our cat discovered the sunny spot',
    '狗狗第一次见到雪的样子',
    'Homemade treats your dog will love',
    'Adopted a senior rabbit, week one',
    '우리 고양이의 낮잠 시간',
  ],
};

const BODIES: readonly string[] = [
  'Saving this for later. Everything here took less than an hour, and most of it is things you probably already have at home. The trick is to prepare one step the night before.',
  '记录一下这次的体验：整体很满意，细节写在下面。第一步准备好材料，第二步耐心等待，最后一步慢慢享受。下次还想再来一次。',
  'A few people asked how I did this, so here are the details. Swipe through the photos for each step; the last one is the result after a week.',
  'シンプルだけど、毎日続けられるのがいちばん。写真は左から順番に、準備、途中、完成です。気になることがあればコメントで聞いてください。',
  'Not sponsored, just something I really like. Prices and opening hours change, so check before you go. Happy to answer questions in the comments.',
  '처음 해 봤는데 생각보다 쉬웠어요. 사진 순서대로 따라 하시면 됩니다. 궁금한 점은 댓글로 남겨 주세요.',
];

const TAGS: Record<Topic, readonly string[]> = {
  food: ['weeknight dinner', 'baking', '家常菜', 'breakfast'],
  travel: ['slow travel', 'itinerary', '周末去哪儿', 'trains'],
  home: ['small spaces', 'before and after', '收纳', 'plants'],
  style: ['outfit ideas', 'autumn', '穿搭', 'mending'],
  fitness: ['morning routine', 'running', '健身', 'stretching'],
  books: ['reading list', 'novels', '读书笔记', 'poetry'],
  pets: ['cats', 'dogs', '萌宠', 'adoption'],
};

const PLACES = [
  'Lisbon',
  '上海',
  'Kyoto',
  'Portland',
  '서울',
  'Copenhagen',
  '成都',
  'Mexico City',
  'Edinburgh',
  '台北',
];

const COMMENTS = [
  'This is so helpful, saving it!',
  'Where is this? Looks lovely.',
  '学到了，周末就试试',
  'The third photo is my favourite.',
  'How long did it take?',
  'ありがとうございます、参考になりました！',
  'Same here, it really works.',
  '너무 예뻐요!',
  'Adding this to my list.',
];

function makeComments(r: Rng, noteId: string, count: number): Comment[] {
  return Array.from({length: count}, (_, index) => ({
    id: `${noteId}-c${index}`,
    authorId: r.pick(PEOPLE).id,
    text: r.pick(COMMENTS),
    minutesAgo: r.int(5, 60 * 24 * 6),
    likes: r.chance(0.6) ? r.int(1, 400) : 0,
  }));
}

/** A Fisher–Yates shuffle from the seeded generator (the same order on every engine, unlike a random sort comparator). */
function shuffled<T>(r: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let index = out.length - 1; index > 0; index--) {
    const other = r.int(0, index);
    [out[index], out[other]] = [out[other]!, out[index]!];
  }
  return out;
}

function coverRatio(r: Rng): number {
  const roll = r.next();
  return roll < 0.6
    ? RATIO_PORTRAIT
    : roll < 0.85
      ? RATIO_SQUARE
      : RATIO_LANDSCAPE;
}

/** Every note generated so far, by id (the note page and the store find a note from any feed). */
const NOTES_BY_ID = new Map<string, Note>();

function remember(note: Note): Note {
  NOTES_BY_ID.set(note.id, note);
  return note;
}

/** A note generated so far (any feed, profile or page). */
export function findNote(id: string): Note | undefined {
  return NOTES_BY_ID.get(id);
}

/** One note, fully determined by its index (and so by its id). */
export function makeNote(
  index: number,
  idPrefix = 'n',
  authorId?: string,
): Note {
  const cached = NOTES_BY_ID.get(`${idPrefix}${index}`);
  if (cached) {
    return cached;
  }
  return remember(generateNote(index, idPrefix, authorId));
}

function generateNote(
  index: number,
  idPrefix: string,
  authorId: string | undefined,
): Note {
  const r = rng(1000 + index * 7919);
  const topic = TOPICS[index % TOPICS.length]!;
  const id = `${idPrefix}${index}`;
  const imageCount = r.chance(0.35) ? 1 : r.int(2, 5);
  const ratio = coverRatio(r);
  const commentCount = r.chance(0.15) ? 0 : r.int(2, 9);
  return {
    id,
    authorId: authorId ?? PEOPLE[(index * 5 + 3) % PEOPLE.length]!.id,
    topic,
    title: r.pick(TITLES[topic]),
    body: r.pick(BODIES),
    tags: shuffled(r, TAGS[topic]).slice(0, r.int(2, 4)),
    // Every page of a note shares the cover's ratio (a note's photos are cropped alike).
    images: Array.from({length: imageCount}, (_, page) => ({
      seed: index * 13 + page * 101 + 7,
      ratio,
    })),
    likes: r.chance(0.2) ? r.int(0, 60) : r.int(100, 48_000),
    saves: r.int(10, 9_000),
    comments: makeComments(r, id, Math.min(commentCount, 6)),
    commentCount,
    minutesAgo: r.int(30, 60 * 24 * 30),
    place: r.pick(PLACES),
  };
}

/** Notes per infinite-load page, and how many pages the demo has (then the feed ends). */
export const PAGE_SIZE = 20;
export const PAGE_COUNT = 6;

/** Page `page` (0-based) of the Discover feed. */
export function notesPage(page: number): Note[] {
  return Array.from({length: PAGE_SIZE}, (_, offset) =>
    makeNote(page * PAGE_SIZE + offset),
  );
}

export const FIRST_PAGE: readonly Note[] = notesPage(0);

/** What the first pull to refresh brings in at the top. */
export const FRESH_NOTES: readonly Note[] = Array.from(
  {length: 4},
  (_, index) => makeNote(500 + index, 'fresh'),
);

/** The person's own notes (the Me tab). */
export const MY_NOTES: readonly Note[] = Array.from({length: 9}, (_, index) =>
  makeNote(800 + index, 'mine', ME.id),
);

/** A person's profile notes: a deterministic set of their own (the Me tab's for you). */
export function notesBy(personId: string): Note[] {
  if (personId === ME.id) {
    return [...MY_NOTES];
  }
  const index = PEOPLE.findIndex(item => item.id === personId);
  return Array.from({length: 12}, (_, offset) =>
    makeNote(2000 + index * 50 + offset, `by${index}-`, personId),
  );
}
