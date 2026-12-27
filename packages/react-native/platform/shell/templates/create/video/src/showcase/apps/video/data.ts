// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Video app's mock data: deterministic and generated in code (no network, no media files). Every generator runs
 * from a fixed seed through `mulberry32`, so the same channels, videos and comments appear on every launch and on both
 * platforms. Names are plain and generic; avatars are initials on token colours; thumbnails and the player's frames are
 * the library's procedural `PlaceholderArt`. Times are minutes before the fixed anchor `NOW`, never `Date.now()`.
 */
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {STRINGS} from './strings';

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
export type ArtRecipe = 'split' | 'stripes' | 'orbs' | 'grid' | 'horizon';
const RECIPES: readonly ArtRecipe[] = [
  'horizon',
  'orbs',
  'split',
  'grid',
  'stripes',
];

/** The fixed "now" every relative time is measured from: 5 Nov 2026, 18:00 UTC. */
export const NOW = Date.UTC(2026, 10, 5, 18, 0);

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

function rng(seed: number) {
  const next = mulberry32(seed);
  return {
    next,
    int: (min: number, max: number) =>
      min + Math.floor(next() * (max - min + 1)),
    pick: <T>(items: readonly T[]): T =>
      items[Math.floor(next() * items.length)]!,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Categories

export type CategoryId =
  | 'all'
  | 'cooking'
  | 'travel'
  | 'science'
  | 'music'
  | 'games'
  | 'design'
  | 'sports'
  | 'nature';
export const CATEGORY_IDS: readonly CategoryId[] = [
  'all',
  'cooking',
  'travel',
  'science',
  'music',
  'games',
  'design',
  'sports',
  'nature',
];
export const CATEGORIES: readonly {id: CategoryId; label: string}[] =
  CATEGORY_IDS.map(id => ({id, label: STRINGS.categoryLabels[id]}));

// ---------------------------------------------------------------------------------------------------------------
// Channels

export interface Channel {
  readonly id: string;
  readonly name: string;
  readonly handle: string;
  readonly tone: Tone;
  readonly category: Exclude<CategoryId, 'all'>;
  readonly subscribers: number;
  readonly about: string;
  readonly joined: string;
  readonly location: string;
  readonly totalViews: number;
}

const CHANNEL_SEEDS: readonly [string, Exclude<CategoryId, 'all'>, string][] = [
  ['Weeknight Kitchen', 'cooking', 'Thirty-minute dinners, one pan at a time.'],
  [
    'Slow Roads',
    'travel',
    'Trains, ferries and back roads, filmed at walking pace.',
  ],
  ['Lab Notes', 'science', 'Small experiments that explain big ideas.'],
  [
    'Practice Room',
    'music',
    'Lessons, covers and the stories behind the songs.',
  ],
  [
    'Pixel Workshop',
    'games',
    'Indie games, speedruns and how levels are made.',
  ],
  ['Grid & Type', 'design', 'Layout, lettering and the craft of interfaces.'],
  ['Morning Laps', 'sports', 'Training diaries from the pool and the track.'],
  ['Field Guide', 'nature', 'Birds, tides and forests, close up.'],
  ['Bread & Butter', 'cooking', 'Baking from scratch, mistakes included.'],
  ['Night Sky Club', 'science', 'Telescopes, comets and what is up tonight.'],
  ['Studio Tapes', 'music', 'Live sessions recorded in one take.'],
  ['Trail Mix', 'nature', 'Hikes, campsites and gear that lasts.'],
];

export const CHANNELS: readonly Channel[] = CHANNEL_SEEDS.map(
  ([name, category, about], index) => {
    const r = rng(1000 + index);
    return {
      id: `ch-${index + 1}`,
      name,
      handle: `@${name.toLowerCase().replace(/[^a-z]+/g, '')}`,
      tone: TONES[index % TONES.length]!,
      category,
      subscribers: r.int(8, 2400) * 1000 + r.int(0, 999),
      about,
      joined: `${r.pick(['Mar', 'Jun', 'Sep', 'Dec'])} ${2012 + (index % 11)}`,
      location: r.pick([
        'Lisbon',
        'Osaka',
        'Toronto',
        'Nairobi',
        'Oslo',
        'Melbourne',
        'Bogotá',
        'Seoul',
      ]),
      totalViews: r.int(2, 900) * 1_000_000,
    };
  },
);

export function channel(id: string): Channel {
  return CHANNELS.find(item => item.id === id) ?? CHANNELS[0]!;
}

// ---------------------------------------------------------------------------------------------------------------
// Videos

export interface VideoComment {
  readonly id: string;
  readonly name: string;
  readonly text: string;
  readonly minutesAgo: number;
  readonly likes: number;
}

export interface Video {
  readonly id: string;
  readonly title: string;
  readonly channelId: string;
  readonly category: Exclude<CategoryId, 'all'>;
  readonly views: number;
  readonly minutesAgo: number;
  readonly durationSec: number;
  readonly likes: number;
  readonly description: string;
  readonly commentCount: number;
  readonly comments: readonly VideoComment[];
  /** PlaceholderArt seed, recipe and tone for the thumbnail and the player's frames. */
  readonly seed: string;
  readonly recipe: ArtRecipe;
  readonly tone: Tone;
}

const TITLES: Record<Exclude<CategoryId, 'all'>, readonly string[]> = {
  cooking: [
    'One-pan lemon pasta in 20 minutes',
    'The only pancake recipe you need',
    'Five soups for a cold week',
    'Knife skills, slowly',
    'Sourdough from day one',
  ],
  travel: [
    'A night train across the mountains',
    'Island hopping on local ferries',
    'Three days in a quiet harbour town',
    'The longest tram line, end to end',
  ],
  science: [
    'Why ice floats, explained with a kitchen scale',
    'Building a cloud chamber at home',
    'How a comet gets its tail',
    'The physics of a perfect skipping stone',
  ],
  music: [
    'Learning a song in one afternoon',
    'Five chords, a hundred songs',
    'Live session: rain on the roof',
    'How a drummer counts in',
  ],
  games: [
    'Designing a level in a weekend',
    'Every secret in the first world',
    'Speedrun route, explained',
    'Pixel art for beginners',
  ],
  design: [
    'Fixing a cluttered settings screen',
    'Lettering a shop sign by hand',
    'The grid behind a magazine cover',
    'Choosing colours that work in dark mode',
  ],
  sports: [
    'My first open-water swim',
    'Track day: 400 m repeats',
    'Stretching after a long run',
    'Learning to dive, week one',
  ],
  nature: [
    'Tide pools at sunrise',
    'A year at one bird feeder',
    'The quietest forest trail',
    'Camping above the clouds',
  ],
};

const DESCRIPTION_LINES = [
  'Thanks for watching! Everything in this video was filmed over one weekend.',
  'Chapters: intro, the setup, the main part and what I would do differently.',
  'Questions are welcome in the comments; I read every one.',
  'Music and sound recorded in the studio. No sponsors on this one.',
];

const COMMENTERS = [
  'Ana Lindqvist',
  'Ben Okafor',
  'Chloé Martin',
  'Dev Patel',
  'Elif Yılmaz',
  'Felix Wong',
  'Grace Mensah',
  'Hiro Tanaka',
  'Isla Fraser',
  'Jonah Adler',
];
const COMMENT_TEXTS = [
  'This is exactly what I needed today.',
  'The part around the middle was so calm, I watched it twice.',
  'Tried this over the weekend and it worked first time!',
  'Love how clearly you explain every step.',
  'Saving this for later. Great video.',
  'The editing keeps getting better.',
  'More like this, please!',
  'I have been looking for this for ages.',
];

function buildVideos(): Video[] {
  const r = rng(42);
  const videos: Video[] = [];
  let index = 0;
  for (let round = 0; round < 4; round += 1) {
    for (const ch of CHANNELS) {
      const titles = TITLES[ch.category];
      const title = titles[(round + Number(ch.id.slice(3))) % titles.length]!;
      const id = `v-${index + 1}`;
      const commentCount = r.int(3, 2400);
      const comments: VideoComment[] = Array.from({length: 6}, (_, c) => ({
        id: `${id}-c${c + 1}`,
        name: COMMENTERS[(index + c) % COMMENTERS.length]!,
        text: COMMENT_TEXTS[(index * 3 + c) % COMMENT_TEXTS.length]!,
        minutesAgo: r.int(5, 60 * 24 * 20),
        likes: r.int(0, 900),
      }));
      videos.push({
        id,
        title,
        channelId: ch.id,
        category: ch.category,
        views: r.int(1, 999) * (r.next() < 0.5 ? 1000 : 10_000) + r.int(0, 999),
        minutesAgo: r.int(30, 60 * 24 * 400),
        durationSec: r.int(45, r.next() < 0.15 ? 5400 : 1500),
        likes: r.int(10, 90_000),
        description: `${title}. ${DESCRIPTION_LINES.join(' ')}`,
        commentCount,
        comments,
        seed: `video-${index + 1}`,
        recipe: RECIPES[index % RECIPES.length]!,
        tone: TONES[(index * 5) % TONES.length]!,
      });
      index += 1;
    }
  }
  // A feed sorted by a stable shuffle, so the same channel does not appear twice in a row.
  return videos.sort((x, y) => (x.minutesAgo % 97) - (y.minutesAgo % 97));
}

export const VIDEOS: readonly Video[] = buildVideos();

export function video(id: string): Video | undefined {
  return VIDEOS.find(item => item.id === id);
}

export function videosIn(category: CategoryId): Video[] {
  return category === 'all'
    ? [...VIDEOS]
    : VIDEOS.filter(item => item.category === category);
}

export function channelVideos(channelId: string): Video[] {
  return VIDEOS.filter(item => item.channelId === channelId).sort(
    (x, y) => x.minutesAgo - y.minutesAgo,
  );
}

/** Up next for a video: the channel's other videos first, then the same category, then the rest. */
export function upNext(id: string, count = 12): Video[] {
  const current = video(id);
  if (!current) {
    return VIDEOS.slice(0, count);
  }
  const rest = VIDEOS.filter(item => item.id !== id);
  const rank = (item: Video) =>
    item.channelId === current.channelId
      ? 0
      : item.category === current.category
        ? 1
        : 2;
  return [...rest].sort((x, y) => rank(x) - rank(y)).slice(0, count);
}

// ---------------------------------------------------------------------------------------------------------------
// Formatting

/** "4:07", "1:02:09": a duration as the badge and the player show it. */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** The duration in words, for screen readers. */
export function spokenDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0
    ? formatMessage(STRINGS.durationLabelHours, {hours: h, minutes: m})
    : formatMessage(STRINGS.durationLabel, {minutes: m, seconds: sec % 60});
}

/** "950", "1.2K", "12K", "3.4M". */
export function compactCount(value: number): string {
  const short = (n: number, unit: string) =>
    `${n >= 10 ? Math.round(n) : Math.round(n * 10) / 10}${unit}`;
  if (value >= 1_000_000_000) {
    return short(value / 1_000_000_000, 'B');
  }
  if (value >= 1_000_000) {
    return short(value / 1_000_000, 'M');
  }
  if (value >= 1000) {
    return short(value / 1000, 'K');
  }
  return String(value);
}

export const viewsLabel = (views: number): string =>
  formatMessage(STRINGS.views, {count: compactCount(views)});

/** "3 days ago" from minutes before `NOW`. */
export function ageLabel(minutes: number): string {
  const hours = minutes / 60;
  const days = hours / 24;
  if (minutes < 60) {
    return formatMessage(STRINGS.ageMinutes, {
      count: Math.max(1, Math.round(minutes)),
    });
  }
  if (hours < 24) {
    return formatMessage(STRINGS.ageHours, {count: Math.round(hours)});
  }
  if (days < 7) {
    return Math.floor(days) === 1
      ? STRINGS.ageDay
      : formatMessage(STRINGS.ageDays, {count: Math.floor(days)});
  }
  if (days < 30) {
    return Math.floor(days / 7) === 1
      ? STRINGS.ageWeek
      : formatMessage(STRINGS.ageWeeks, {count: Math.floor(days / 7)});
  }
  if (days < 365) {
    return Math.floor(days / 30) === 1
      ? STRINGS.ageMonth
      : formatMessage(STRINGS.ageMonths, {count: Math.floor(days / 30)});
  }
  return Math.floor(days / 365) === 1
    ? STRINGS.ageYear
    : formatMessage(STRINGS.ageYears, {count: Math.floor(days / 365)});
}
