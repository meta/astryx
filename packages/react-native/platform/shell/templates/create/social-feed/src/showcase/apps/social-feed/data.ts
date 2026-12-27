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

/** 1,234 · 12.3K · 2.4M (en-US). */
export function compactCount(value: number): string {
  if (value < 10_000) {
    return value.toLocaleString('en-US');
  }
  if (value < 1_000_000) {
    return `${(Math.floor(value / 100) / 10).toString()}K`;
  }
  return `${(Math.floor(value / 100_000) / 10).toString()}M`;
}

/**
 * A count as the locale writes it, short above 10,000 (the action row's numbers: "269", Arabic "٢٦٩", "1.2K", Hebrew
 * "1.2K"): Intl's compact notation where the engine has it, else the locale's digits below 10,000 and compactCount above.
 */
export function localeCount(value: number, locale: string): string {
  try {
    if (value < 10_000) {
      return new Intl.NumberFormat(locale).format(value);
    }
    const short = new Intl.NumberFormat(locale, {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value);
    // An engine without compact notation formats the whole number; the short form is then compactCount's.
    if (short.length < new Intl.NumberFormat(locale).format(value).length) {
      return short;
    }
  } catch {
    // No Intl for this locale: the fallback below.
  }
  return compactCount(value);
}

// ---------------------------------------------------------------------------------------------------------------
// People

export interface Person {
  readonly id: string;
  readonly name: string;
  /** The first name (story cards, "replying to"). */
  readonly first: string;
  /** The @handle mentions use (RichText's mention entity is one @word). */
  readonly handle: string;
  readonly tone: Tone;
  readonly city: string;
  readonly work: string;
  readonly from: string;
  readonly bio: string;
  readonly friends: number;
}

const NAMES = [
  'Robin Avery',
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
];
const CITIES = [
  'Harbor City',
  'Millbrook',
  'Eastport',
  'Cedar Falls',
  'Lakeview',
  'Northgate',
];
const WORK = [
  'Riverside Library',
  'Copperleaf Bakery',
  'Northgate Clinic',
  'Studio Fennel',
  'Bluewater Transit',
  'Oak Street School',
];
const BIOS = [
  'Weekend baker. Weekday cyclist.',
  'Plants on every windowsill.',
  'Collecting skies one city at a time.',
  'Making things with my hands.',
  'Coffee first, questions later.',
  'Trail runner and slow reader.',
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

export const PEOPLE: readonly Person[] = NAMES.map((name, index) => {
  const r = rng(100 + index);
  return {
    id: `p${index}`,
    name,
    first: name.split(' ')[0]!,
    handle: handleOf(name),
    tone: TONES[index % TONES.length]!,
    city: r.pick(CITIES),
    work: r.pick(WORK),
    from: r.pick(CITIES),
    bio: r.pick(BIOS),
    friends: r.int(120, 1400),
  };
});

/** The person using the app. */
export const ME: Person = PEOPLE[0]!;

export function person(id: string): Person {
  return PEOPLE.find(item => item.id === id) ?? ME;
}

export function personByHandle(handle: string): Person | undefined {
  const bare = handle.replace(/^@/, '').toLowerCase();
  return PEOPLE.find(item => item.handle === bare);
}

// ---------------------------------------------------------------------------------------------------------------
// Reactions

export type ReactionId = 'like' | 'love' | 'laugh' | 'wow' | 'sad' | 'angry';
export const REACTION_IDS: readonly ReactionId[] = [
  'like',
  'love',
  'laugh',
  'wow',
  'sad',
  'angry',
];

// ---------------------------------------------------------------------------------------------------------------
// Posts and comments

export interface Art {
  readonly seed: number;
  readonly ratio: number;
}

export interface LinkPreview {
  readonly domain: string;
  readonly title: string;
  readonly seed: number;
}

export interface Comment {
  readonly id: string;
  readonly authorId: string;
  readonly text: string;
  readonly minutesAgo: number;
  readonly likes: number;
  readonly replies: readonly Comment[];
}

export interface Post {
  readonly id: string;
  readonly authorId: string;
  /** Posted in a group (the header reads "Name ▸ Group"). */
  readonly groupId?: string;
  readonly minutesAgo: number;
  readonly audience: Audience;
  readonly text: string;
  readonly media: readonly Art[];
  readonly link?: LinkPreview;
  readonly reactions: Readonly<Record<ReactionId, number>>;
  /** A friend who reacted ("Ada Brooks and 23 others"). */
  readonly reactorId?: string;
  readonly comments: readonly Comment[];
  readonly shares: number;
}

export type Audience = 'public' | 'friends' | 'onlyMe';

const SHORT = [
  'Finally finished the bookshelf. Only one screw left over, which feels like a win.',
  'First frost this morning. The garden looks like it was dusted with sugar.',
  'Anyone have a good soup recipe for a rainy weekend?',
  'Ten years since we moved here. Still finding new streets.',
  'The bakery on Elm Street has cardamom buns again. You have been warned.',
  'Sunday ride done: 42 km and one very confused goose.',
  'Our street is planting trees on Saturday. Bring gloves, we bring coffee.',
  'Took the long way home and found a tiny record shop.',
];
const LONG = [
  'We spent the whole weekend at the lake and I have so many thoughts. The water was colder than anyone admitted, the cabin had exactly one working lamp, and somehow that made it the best trip in years. We cooked over the fire, read actual paper books and played a board game whose rules nobody fully understood. On the last morning the mist sat on the water until almost ten. If you ever get the chance to go somewhere without a signal for two days, take it. #weekend #lakelife',
  'A small thank-you post. When our power went out last week, @ada.brooks showed up with a camping stove and @leo.marsh lent us his generator for the freezer. Neighbours who check on each other are the best part of living here. I baked two loaves of bread to say thanks and the second one did not survive the walk over. Next time I will bake three. #community',
  'Three things I learned from repainting the kitchen: tape is a lifestyle, the colour on the card is not the colour on the wall, and you will always find one missed spot the moment you put the ladder away. It looks great though, and I am never doing it again. Probably. #diy #home',
];
const TAGGED = [
  'Great evening with @hana.kim and the book club. #reading',
  'Look what @omar.haddad grew this year! #garden',
  'Morning walk with @iris.novak, finally. #outdoors',
];
const LINKS: readonly LinkPreview[] = [
  {
    domain: 'example.org',
    title: 'Ten easy plants for a north-facing window',
    seed: 9101,
  },
  {
    domain: 'example.com',
    title: 'The city opens three new cycle lanes this winter',
    seed: 9102,
  },
  {
    domain: 'example.net',
    title: 'How to keep sourdough starter alive on holiday',
    seed: 9103,
  },
];
const COMMENT_TEXT = [
  'This is wonderful!',
  'Saving this for later.',
  'Haha, the goose part got me.',
  'Where is this? It looks lovely.',
  'Congratulations!',
  'I need that recipe.',
  'Count me in for Saturday.',
  'So jealous right now.',
  'Beautiful shot.',
  'You two are the best.',
  'Same thing happened to us last year.',
];
const REPLY_TEXT = [
  'Thank you!',
  'Right? I could not stop laughing.',
  'I will send it over tonight.',
  'Next time you are coming with us.',
  'Ha, true.',
  'See you there!',
];

function comments(
  r: Rng,
  postId: string,
  authorId: string,
  minutesAgo: number,
): Comment[] {
  const count = r.int(0, 6);
  return Array.from({length: count}, (_, index) => {
    const who = PEOPLE[r.int(1, PEOPLE.length - 1)]!.id;
    const at = Math.max(1, minutesAgo - r.int(1, Math.max(2, minutesAgo - 1)));
    const replyCount = r.chance(0.4) ? r.int(1, 3) : 0;
    return {
      id: `${postId}-c${index}`,
      authorId: who,
      text: r.pick(COMMENT_TEXT),
      minutesAgo: at,
      likes: r.chance(0.6) ? r.int(1, 30) : 0,
      replies: Array.from({length: replyCount}, (__, reply) => ({
        id: `${postId}-c${index}-r${reply}`,
        authorId:
          reply % 2 === 0 ? authorId : PEOPLE[r.int(1, PEOPLE.length - 1)]!.id,
        text: r.pick(REPLY_TEXT),
        minutesAgo: Math.max(0, at - r.int(1, 20)),
        likes: r.chance(0.4) ? r.int(1, 9) : 0,
        replies: [],
      })),
    };
  });
}

function reactions(r: Rng, scale: number): Record<ReactionId, number> {
  const like = r.int(0, scale);
  return {
    like,
    love: r.chance(0.7) ? r.int(0, Math.ceil(scale / 2)) : 0,
    laugh: r.chance(0.4) ? r.int(0, Math.ceil(scale / 4)) : 0,
    wow: r.chance(0.2) ? r.int(1, 6) : 0,
    sad: r.chance(0.08) ? r.int(1, 4) : 0,
    angry: 0,
  };
}

export type PostKind = 'text' | 'photo' | 'collage' | 'album' | 'link';
const KIND_CYCLE: readonly PostKind[] = [
  'photo',
  'text',
  'album',
  'link',
  'collage',
  'photo',
  'text',
  'photo',
];

function makePost(
  id: string,
  index: number,
  seed: number,
  options: {authorId?: string; groupId?: string; minutesAgo?: number} = {},
): Post {
  const r = rng(seed);
  const kind = KIND_CYCLE[index % KIND_CYCLE.length]!;
  const authorId =
    options.authorId ?? PEOPLE[1 + (index % (PEOPLE.length - 1))]!.id;
  const minutesAgo = options.minutesAgo ?? 12 + index * r.int(25, 70);
  const text =
    index % 5 === 0
      ? LONG[index % LONG.length]!
      : index % 7 === 3
        ? TAGGED[index % TAGGED.length]!
        : SHORT[index % SHORT.length]!;
  const mediaCount =
    kind === 'photo'
      ? 1
      : kind === 'collage'
        ? r.int(2, 3)
        : kind === 'album'
          ? r.int(4, 6)
          : 0;
  const media = Array.from({length: mediaCount}, (_, m) => ({
    seed: seed * 10 + m,
    ratio: kind === 'photo' ? r.pick([1, 4 / 5, 4 / 3]) : 1,
  }));
  return {
    id,
    authorId,
    ...(options.groupId ? {groupId: options.groupId} : null),
    minutesAgo,
    audience: r.chance(0.6) ? 'public' : 'friends',
    text: kind === 'link' ? SHORT[(index + 3) % SHORT.length]! : text,
    media,
    ...(kind === 'link' ? {link: LINKS[index % LINKS.length]!} : null),
    reactions: reactions(r, index % 4 === 0 ? 240 : 40),
    ...(r.chance(0.6)
      ? {reactorId: PEOPLE[r.int(1, PEOPLE.length - 1)]!.id}
      : null),
    comments: comments(r, id, authorId, minutesAgo),
    shares: r.chance(0.5) ? r.int(1, 40) : 0,
  };
}

export const FEED: readonly Post[] = Array.from({length: 40}, (_, index) =>
  makePost(`post-${index}`, index, 1000 + index),
);

/** What a pull to refresh brings in at the top (once). */
export const FRESH_POSTS: readonly Post[] = Array.from(
  {length: 3},
  (_, index) =>
    makePost(`fresh-${index}`, index + 1, 5000 + index, {
      minutesAgo: index + 1,
    }),
);

/** Your own posts (the profile). */
export const MY_POSTS: readonly Post[] = Array.from({length: 6}, (_, index) =>
  makePost(`mine-${index}`, index, 7000 + index, {
    authorId: ME.id,
    minutesAgo: 600 + index * 2900,
  }),
);

export function allReactions(post: Post): number {
  return REACTION_IDS.reduce((sum, id) => sum + post.reactions[id], 0);
}

export function commentCount(list: readonly Comment[]): number {
  return list.reduce((sum, comment) => sum + 1 + comment.replies.length, 0);
}

// ---------------------------------------------------------------------------------------------------------------
// Stories

export interface Story {
  readonly id: string;
  readonly personId: string;
  readonly minutesAgo: number;
  readonly frames: readonly number[];
  readonly seen: boolean;
}

export const STORIES: readonly Story[] = Array.from(
  {length: 10},
  (_, index) => {
    const r = rng(300 + index);
    return {
      id: `story-${index}`,
      personId: PEOPLE[2 + index]!.id,
      minutesAgo: 20 + index * 47,
      frames: Array.from(
        {length: r.int(1, 4)},
        (__, f) => 3000 + index * 10 + f,
      ),
      seen: index >= 7,
    };
  },
);

// ---------------------------------------------------------------------------------------------------------------
// Groups

export interface Group {
  readonly id: string;
  readonly name: string;
  readonly members: number;
  readonly seed: number;
  readonly isPrivate: boolean;
  readonly about: string;
}

const GROUP_NAMES = [
  'Weekend Bakers',
  'Harbor City Cyclists',
  'Balcony Gardeners',
  'Board Game Night',
  'Millbrook Neighbours',
  'Film Photography Club',
  'Trail Runners North',
  'Quiet Readers',
];
export const GROUPS: readonly Group[] = GROUP_NAMES.map((name, index) => {
  const r = rng(400 + index);
  return {
    id: `group-${index}`,
    name,
    members: r.int(80, 48000),
    seed: 4000 + index,
    isPrivate: index % 3 === 1,
    about: `A friendly place for ${name.toLowerCase()} to share and ask questions.`,
  };
});
/** Groups you are in at the start (the rest are suggestions). */
export const JOINED_GROUP_IDS: readonly string[] = GROUPS.slice(0, 4).map(
  item => item.id,
);

export const GROUP_POSTS: readonly Post[] = Array.from(
  {length: 12},
  (_, index) =>
    makePost(`gpost-${index}`, index + 2, 4500 + index, {
      groupId: GROUPS[index % GROUPS.length]!.id,
      minutesAgo: 30 + index * 95,
    }),
);

export function group(id: string): Group {
  return GROUPS.find(item => item.id === id) ?? GROUPS[0]!;
}

// ---------------------------------------------------------------------------------------------------------------
// Notifications

export type NotificationKind =
  | 'reaction'
  | 'comment'
  | 'mention'
  | 'friendRequest'
  | 'groupPost'
  | 'birthday'
  | 'memory';

export interface Notification {
  readonly id: string;
  readonly kind: NotificationKind;
  readonly personId: string;
  readonly postId?: string;
  readonly groupId?: string;
  readonly minutesAgo: number;
  readonly isUnread: boolean;
}

const NOTIFICATION_KINDS: readonly NotificationKind[] = [
  'reaction',
  'comment',
  'mention',
  'groupPost',
  'reaction',
  'friendRequest',
  'comment',
  'birthday',
  'memory',
  'reaction',
];
export const NOTIFICATIONS: readonly Notification[] = Array.from(
  {length: 30},
  (_, index) => {
    const r = rng(600 + index);
    const kind = NOTIFICATION_KINDS[index % NOTIFICATION_KINDS.length]!;
    const post = MY_POSTS[index % MY_POSTS.length]!;
    return {
      id: `n${index}`,
      kind,
      personId: PEOPLE[1 + ((index * 7) % (PEOPLE.length - 1))]!.id,
      ...(kind === 'reaction' ||
      kind === 'comment' ||
      kind === 'mention' ||
      kind === 'memory'
        ? {postId: post.id}
        : null),
      ...(kind === 'groupPost'
        ? {
            groupId: GROUPS[index % 4]!.id,
            postId: GROUP_POSTS[index % GROUP_POSTS.length]!.id,
          }
        : null),
      minutesAgo: 4 + index * r.int(40, 160),
      isUnread: index < 7,
    };
  },
);

// ---------------------------------------------------------------------------------------------------------------
// Friends

export const FRIEND_REQUESTS: readonly {
  id: string;
  personId: string;
  mutual: number;
  minutesAgo: number;
}[] = Array.from({length: 5}, (_, index) => ({
  id: `req-${index}`,
  personId: PEOPLE[14 + index]!.id,
  mutual: rng(700 + index).int(0, 24),
  minutesAgo: 90 + index * 1300,
}));

// ---------------------------------------------------------------------------------------------------------------
// Marketplace

export type ListingCategory =
  'home' | 'electronics' | 'bikes' | 'plants' | 'books' | 'clothing';
export const LISTING_CATEGORIES: readonly ListingCategory[] = [
  'home',
  'electronics',
  'bikes',
  'plants',
  'books',
  'clothing',
];

export interface Listing {
  readonly id: string;
  readonly title: string;
  readonly price: number;
  readonly category: ListingCategory;
  readonly city: string;
  readonly sellerId: string;
  readonly photos: readonly number[];
  readonly minutesAgo: number;
  readonly condition: 'new' | 'likeNew' | 'good' | 'fair';
  readonly description: string;
}

const LISTING_TITLES: Readonly<Record<ListingCategory, readonly string[]>> = {
  home: [
    'Oak side table',
    'Ceramic lamp',
    'Wool rug, 2 × 3 m',
    'Set of 4 chairs',
    'Linen curtains',
    'Bookcase, white',
  ],
  electronics: [
    'Record player',
    'Desk speakers',
    'Mechanical keyboard',
    'Film camera',
    'Monitor arm',
    'Radio, works',
  ],
  bikes: [
    'City bike, 54 cm',
    'Kids balance bike',
    'Bike rack (2 bikes)',
    'Road bike wheels',
    'Cargo bike',
    'Helmet, size M',
  ],
  plants: [
    'Monstera cutting',
    'Fiddle leaf fig',
    'Herb starter kit',
    'Snake plant',
    'Terracotta pots ×6',
    'Lemon tree',
  ],
  books: [
    'Cookbook bundle',
    'Kids picture books',
    'Sci-fi paperbacks ×12',
    'Atlas, 1998 edition',
    'Poetry collection',
    'Travel guides',
  ],
  clothing: [
    'Rain jacket',
    'Wool sweater',
    'Hiking boots, 42',
    'Denim jacket',
    'Winter coat',
    'Running shoes, 39',
  ],
};
const CONDITIONS: readonly Listing['condition'][] = [
  'new',
  'likeNew',
  'good',
  'fair',
];

export const LISTINGS: readonly Listing[] = Array.from(
  {length: 36},
  (_, index) => {
    const r = rng(800 + index);
    const category = LISTING_CATEGORIES[index % LISTING_CATEGORIES.length]!;
    const title =
      LISTING_TITLES[category][
        Math.floor(index / LISTING_CATEGORIES.length) % 6
      ]!;
    return {
      id: `listing-${index}`,
      title,
      price: r.chance(0.1) ? 0 : r.int(2, 60) * 5,
      category,
      city: r.pick(CITIES),
      sellerId: PEOPLE[1 + (index % (PEOPLE.length - 1))]!.id,
      photos: Array.from(
        {length: r.int(1, 5)},
        (__, p) => 8000 + index * 10 + p,
      ),
      minutesAgo: 30 + index * r.int(60, 400),
      condition: r.pick(CONDITIONS),
      description: `${title} in ${r.pick(['great', 'good', 'well-loved'])} shape. Pick up in ${r.pick(CITIES)}; I can hold it until the weekend. Smoke-free home.`,
    };
  },
);

export function listing(id: string): Listing | undefined {
  return LISTINGS.find(item => item.id === id);
}
