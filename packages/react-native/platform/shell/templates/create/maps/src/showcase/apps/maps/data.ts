// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Maps app's mock world, generated in code and deterministic (a seeded PRNG; no network, no clock): a 12 × 16 block
 * city grid with named streets, two wide avenues, a river crossed by four bridges, two parks (one with a pond), a
 * decorative diagonal boulevard, two transit lines, 36 places in six categories, 6 favourites and 8 recents.
 *
 * Everything here is in grid units (blocks and street lines); `geo.ts` turns it into dp from tokens. Names are generic
 * and invented; phone numbers use the fictional 555-01xx range. A demo, not map data.
 */

/** A small seeded PRNG (mulberry32): the same seed gives the same sequence on every launch and platform. */
/* eslint-disable no-bitwise -- a PRNG is integer bit arithmetic */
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

export const SEED = 6061;

/** Blocks across and down. Street lines run 0…COLS (vertical) and 0…ROWS (horizontal). */
export const COLS = 12;
export const ROWS = 16;

/** Vertical street lines, west to east (13). The two wide avenues are at WIDE_AVENUES. */
export const VERTICAL_STREETS = [
  'Harbor St',
  'Mill St',
  'Cedar St',
  'Oak St',
  'Central Ave',
  'Pine St',
  'Maple St',
  'Birch St',
  'Park Ave',
  'Elm St',
  'Ash St',
  'Willow St',
  'Bay St',
] as const;
/** Horizontal street lines, north to south (17). */
export const HORIZONTAL_STREETS = [
  'North Rd',
  '1st St',
  '2nd St',
  '3rd St',
  '4th St',
  '5th St',
  '6th St',
  '7th St',
  '8th St',
  '9th St',
  'River Rd',
  'Bank St',
  '12th St',
  '13th St',
  '14th St',
  '15th St',
  'South Rd',
] as const;

/** Vertical line indices drawn as wide avenues. */
export const WIDE_AVENUES: readonly number[] = [4, 8];

/** The river fills block row RIVER_ROW (between horizontal lines RIVER_ROW and RIVER_ROW + 1). */
export const RIVER_ROW = 10;
export const RIVER_NAME = 'Silver River';
/** Vertical lines that bridge the river. */
export const BRIDGES: readonly number[] = [1, 4, 8, 11];

export interface Park {
  readonly id: string;
  readonly name: string;
  /** Inclusive block ranges. */
  readonly cols: readonly [number, number];
  readonly rows: readonly [number, number];
  /** A pond inside the park, as fractions of the park's rect (x, y, w, h). */
  readonly pond?: readonly [number, number, number, number];
}

export const PARKS: readonly Park[] = [
  {id: 'park-north', name: 'Lindenfield Park', cols: [1, 2], rows: [2, 3]},
  {
    id: 'park-south',
    name: 'Commons',
    cols: [9, 10],
    rows: [12, 14],
    pond: [0.2, 0.3, 0.6, 0.35],
  },
];

/** A decorative diagonal road between two intersections (not routable). */
export const DIAGONAL = {
  name: 'Old Post Rd',
  from: [8, 4] as const,
  to: [12, 0] as const,
};

/** Transit lines: a vertical one along a line index, a horizontal one along a line index; stations at listed stops. */
export interface TransitLine {
  readonly id: string;
  readonly name: string;
  readonly axis: 'vertical' | 'horizontal';
  readonly line: number;
  readonly stations: readonly number[];
}
export const TRANSIT_LINES: readonly TransitLine[] = [
  {
    id: 'line-a',
    name: 'Line A',
    axis: 'vertical',
    line: 4,
    stations: [1, 4, 7, 12, 15],
  },
  {
    id: 'line-b',
    name: 'Line B',
    axis: 'horizontal',
    line: 6,
    stations: [1, 4, 8, 11],
  },
];

/** Where "you" are: an intersection (vertical line, horizontal line). */
export const USER_NODE: readonly [number, number] = [5, 7];

/** The fixed clock: 6:00 PM local, as minutes after midnight (never Date.now()). */
export const NOW_MINUTES = 18 * 60;

export type CategoryId =
  'restaurants' | 'coffee' | 'groceries' | 'gas' | 'hotels' | 'pharmacy';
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

export interface Category {
  readonly id: CategoryId;
  readonly tone: Tone;
}

export const CATEGORIES: readonly Category[] = [
  {id: 'restaurants', tone: 'red'},
  {id: 'coffee', tone: 'orange'},
  {id: 'groceries', tone: 'green'},
  {id: 'gas', tone: 'blue'},
  {id: 'hotels', tone: 'purple'},
  {id: 'pharmacy', tone: 'teal'},
];

const NAMES: Record<CategoryId, readonly string[]> = {
  restaurants: [
    'Juniper Table',
    'Saffron House',
    'The Long Room',
    'Copper Pot',
    'Lantern Noodle Bar',
    'Harbor Grill',
  ],
  coffee: [
    'Ember Coffee',
    'Little Bean',
    'Northside Roasters',
    'Morning Lab',
    'Steam & Stone',
    'Cup and Saucer',
  ],
  groceries: [
    'Green Basket',
    'Corner Pantry',
    'Fresh Fields Market',
    'Daily Harvest',
    'Oak Street Grocer',
    'Market Hall',
  ],
  gas: [
    'Fuel Stop',
    'Riverside Fuel',
    'Quick Fill',
    'Central Gas',
    'Bay Fuel',
    'Park Avenue Station',
  ],
  hotels: [
    'The Linden',
    'Harbor Inn',
    'Maple Suites',
    'Riverside Lodge',
    'Hotel Meridian',
    'Cedar House Hotel',
  ],
  pharmacy: [
    'Wellway Pharmacy',
    'Corner Chemist',
    'Bridge Pharmacy',
    'Parkside Drugs',
    'Willow Pharmacy',
    'Central Care',
  ],
};

export interface Hours {
  /** Minutes after midnight; `null` for open all day. */
  readonly opens: number | null;
  readonly closes: number | null;
}

export interface Place {
  readonly id: string;
  readonly name: string;
  readonly category: CategoryId;
  readonly tone: Tone;
  /** The block the place stands on. */
  readonly block: readonly [number, number];
  /** Its address: a number on the vertical street west of its block. */
  readonly address: string;
  readonly rating: number;
  readonly reviews: number;
  readonly hours: Hours;
  readonly phone: string;
  /** Seeds of its photos (procedural placeholder art). */
  readonly photos: readonly number[];
  /** Grid distance from you in blocks (Manhattan, before routing). */
  readonly blocksAway: number;
}

const isPark = (i: number, j: number) =>
  PARKS.some(
    p => i >= p.cols[0] && i <= p.cols[1] && j >= p.rows[0] && j <= p.rows[1],
  );

/** Blocks a place may stand on: not river, not park, not your own corner's block. */
export function isBuildable(i: number, j: number): boolean {
  return (
    i >= 0 &&
    i < COLS &&
    j >= 0 &&
    j < ROWS &&
    j !== RIVER_ROW &&
    !isPark(i, j) &&
    !(i === USER_NODE[0] && j === USER_NODE[1])
  );
}

function generatePlaces(seed: number): Place[] {
  const random = mulberry32(seed);
  const int = (min: number, max: number) =>
    min + Math.floor(random() * (max - min + 1));
  const taken = new Set<string>();
  const places: Place[] = [];
  for (const category of CATEGORIES) {
    NAMES[category.id].forEach((name, index) => {
      let i = 0;
      let j = 0;
      do {
        i = int(0, COLS - 1);
        j = int(0, ROWS - 1);
      } while (!isBuildable(i, j) || taken.has(`${i},${j}`));
      taken.add(`${i},${j}`);
      const allDay =
        (category.id === 'gas' || category.id === 'hotels') && index % 2 === 0;
      const opens = allDay ? null : int(6, 11) * 60 + (random() < 0.5 ? 0 : 30);
      // Some close before 7 PM so "Closes soon" and "Closed" appear at the fixed 6 PM clock.
      const closes = allDay
        ? null
        : index === 4
          ? 18 * 60 + 30
          : index === 5
            ? 17 * 60
            : int(20, 23) * 60;
      places.push({
        id: `${category.id}-${index}`,
        name,
        category: category.id,
        tone: category.tone,
        block: [i, j],
        address: `${(j + 1) * 100 + int(1, 49) * 2} ${VERTICAL_STREETS[i]}`,
        rating: Math.round((3.6 + random() * 1.3) * 10) / 10,
        reviews: int(40, 2400),
        hours: {opens, closes},
        phone: `555-01${String(int(0, 99)).padStart(2, '0')}`,
        photos: [int(1, 9999), int(1, 9999), int(1, 9999)],
        blocksAway:
          Math.abs(i + 0.5 - USER_NODE[0]) + Math.abs(j + 0.5 - USER_NODE[1]),
      });
    });
  }
  return places;
}

export const PLACES: readonly Place[] = generatePlaces(SEED);

export function placeById(id: string | null | undefined): Place | undefined {
  return id == null ? undefined : PLACES.find(p => p.id === id);
}

/** Places of a category, nearest first. */
export function placesIn(category: CategoryId): Place[] {
  return PLACES.filter(p => p.category === category).sort(
    (a, b) => a.blocksAway - b.blocksAway,
  );
}

/** The places a typed query finds (name or category word, case-insensitive), nearest first. */
export function searchPlaces(
  query: string,
  categoryWords: Readonly<Record<CategoryId, string>>,
): Place[] {
  const q = query.trim().toLowerCase();
  if (q === '') {
    return [];
  }
  return PLACES.filter(
    p =>
      p.name.toLowerCase().includes(q) ||
      categoryWords[p.category].toLowerCase().includes(q),
  ).sort((a, b) => a.blocksAway - b.blocksAway);
}

export type OpenState = 'open' | 'closingSoon' | 'closed' | 'allDay';

/** Whether a place is open at the fixed clock. */
export function openState(hours: Hours, now: number = NOW_MINUTES): OpenState {
  if (hours.opens === null || hours.closes === null) {
    return 'allDay';
  }
  if (now < hours.opens || now >= hours.closes) {
    return 'closed';
  }
  return hours.closes - now <= 60 ? 'closingSoon' : 'open';
}

/** A favourite: a place, or a named spot at an intersection (Home, Work). */
export type Favorite =
  | {readonly kind: 'place'; readonly placeId: string}
  | {
      readonly kind: 'spot';
      readonly id: 'home' | 'work';
      readonly node: readonly [number, number];
    };

export const FAVORITES: readonly Favorite[] = [
  {kind: 'spot', id: 'home', node: [2, 13]},
  {kind: 'spot', id: 'work', node: [10, 3]},
  {kind: 'place', placeId: 'coffee-0'},
  {kind: 'place', placeId: 'groceries-2'},
  {kind: 'place', placeId: 'restaurants-1'},
  {kind: 'place', placeId: 'pharmacy-3'},
];

/** A recent: a place visited, or a search run. */
export type Recent =
  | {readonly kind: 'place'; readonly placeId: string}
  | {readonly kind: 'search'; readonly category: CategoryId};

export const RECENTS: readonly Recent[] = [
  {kind: 'place', placeId: 'restaurants-3'},
  {kind: 'search', category: 'coffee'},
  {kind: 'place', placeId: 'hotels-1'},
  {kind: 'place', placeId: 'gas-2'},
  {kind: 'search', category: 'groceries'},
  {kind: 'place', placeId: 'coffee-4'},
  {kind: 'place', placeId: 'pharmacy-0'},
  {kind: 'place', placeId: 'restaurants-5'},
];

/** The person using the app (an initials avatar). */
export const ME = {name: 'Rowan Ellis'} as const;
