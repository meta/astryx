// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Gallery app's library: a deterministic, generated personal photo library (no assets, no network). 2,400 items over
 * about eighteen months, newest first; each one is drawn by the library's PlaceholderArt from its seed. Generic people
 * and places; albums are rules over the items. Pure, so tests and the grid's layout math run without a renderer.
 *
 * With photo access the Library shows the person's own photos instead (`photoFromAsset`: the same `Photo` shape with an
 * `assetId`, drawn by the native thumbnail); the generated library stays the default and the fallback.
 */
import type {PhotoAsset} from '@astryxdesign/react-native';
import {AppState} from 'react-native';
import {STRINGS} from './strings';

export type PhotoKind = 'photo' | 'video';

export interface Photo {
  readonly id: string;
  /** Position in the whole library (0 is the newest): the grid's and the viewer's order. */
  readonly index: number;
  readonly seed: string;
  /** Epoch milliseconds. */
  readonly takenAt: number;
  readonly width: number;
  readonly height: number;
  readonly kind: PhotoKind;
  /** Videos: their length. */
  readonly durationMs: number;
  readonly placeId: number | null;
  readonly people: readonly number[];
  readonly isSelfie: boolean;
  readonly isScreenshot: boolean;
  readonly isPanorama: boolean;
  /** Camera settings for the info sheet. */
  readonly lens: number;
  readonly aperture: number;
  readonly iso: number;
  readonly bytes: number;
  /** A photo from the person's library: its asset id (the native thumbnail and the full-size export draw it). */
  readonly assetId?: string;
  /** A photo from the person's library with no date: it sits in a No date section after the dated ones. */
  readonly undated?: boolean;
}

export const PHOTO_COUNT = 2400;
/** The newest item's time: a fixed instant, so captures and tests are stable. */
export const NEWEST_AT = Date.UTC(2026, 10, 6, 17, 30);

export const PEOPLE: readonly string[] = [
  'Alex',
  'Sam',
  'Jordan',
  'Riley',
  'Casey',
  'Morgan',
];
export const PLACES: readonly string[] = [
  'Harbour',
  'Old Town',
  'Lakeside',
  'Hill Trail',
  'Market',
  'Coast Road',
  'City Park',
  'Station',
];

/** A small seeded PRNG (Park–Miller, arithmetic only): the same library on every run. */
function random(seed: number): () => number {
  let state = seed % 2147483647 || 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

const LENSES = [13, 26, 77];
const APERTURES = [2.2, 1.6, 2.8];

function generate(): Photo[] {
  const next = random(20261106);
  const photos: Photo[] = [];
  let at = NEWEST_AT;
  for (let index = 0; index < PHOTO_COUNT; index++) {
    // Bursts: most gaps are minutes (a walk, a meal), some are days.
    const r = next();
    at -=
      r < 0.7
        ? Math.round(next() * 40 * 60_000)
        : r < 0.93
          ? Math.round(next() * 18 * 3_600_000)
          : Math.round((1 + next() * 4) * 86_400_000);
    const kindRoll = next();
    const isScreenshot = kindRoll < 0.03;
    const isPanorama = !isScreenshot && kindRoll < 0.045;
    const kind: PhotoKind =
      !isScreenshot && !isPanorama && kindRoll < 0.11 ? 'video' : 'photo';
    const orientation = next();
    const [width, height] = isScreenshot
      ? [1206, 2622]
      : isPanorama
        ? [8064, 2016]
        : kind === 'video'
          ? [1920, 1080]
          : orientation < 0.72
            ? [4032, 3024]
            : [3024, 4032];
    const isSelfie = !isScreenshot && !isPanorama && next() < 0.06;
    const placeRoll = next();
    const placeId =
      isScreenshot || placeRoll < 0.25
        ? null
        : Math.floor(next() * PLACES.length);
    const people: number[] = [];
    if (!isScreenshot && next() < 0.35) {
      people.push(Math.floor(next() * PEOPLE.length));
      if (next() < 0.3) {
        const other = Math.floor(next() * PEOPLE.length);
        if (!people.includes(other)) {
          people.push(other);
        }
      }
    }
    const lensIndex = isSelfie ? 1 : Math.floor(next() * LENSES.length);
    photos.push({
      id: `g${index + 1}`,
      index,
      seed: `gallery-${index + 1}`,
      takenAt: at,
      width,
      height,
      kind,
      durationMs: kind === 'video' ? Math.round((3 + next() * 90) * 1000) : 0,
      placeId,
      people,
      isSelfie,
      isScreenshot,
      isPanorama,
      lens: LENSES[lensIndex]!,
      aperture: APERTURES[lensIndex]!,
      iso: [32, 64, 125, 250, 640][Math.floor(next() * 5)]!,
      bytes: Math.round(
        (isScreenshot ? 0.6 : kind === 'video' ? 18 : 1.8 + next() * 2.4) *
          1_048_576,
      ),
    });
  }
  return photos;
}

export const PHOTOS: readonly Photo[] = generate();
const BY_ID = new Map(PHOTOS.map(photo => [photo.id, photo]));

export function photoById(id: string): Photo | undefined {
  return BY_ID.get(id);
}

export function photoRatio(photo: Photo): number {
  return photo.width > 0 && photo.height > 0 ? photo.width / photo.height : 1;
}

/**
 * A photo-library asset as a grid item at position `index`. The library knows the date, size, kind and length; place,
 * people and camera settings stay empty. An unknown date marks it `undated` (see `orderedAssets`).
 */
export function photoFromAsset(asset: PhotoAsset, index: number): Photo {
  return {
    ...(asset.creationDate === null ? {undated: true} : null),
    id: asset.id,
    index,
    seed: asset.id,
    takenAt: asset.creationDate ?? 0,
    width: asset.width,
    height: asset.height,
    kind: asset.mediaType === 'video' ? 'video' : 'photo',
    durationMs: Math.round(asset.duration * 1000),
    placeId: null,
    people: [],
    isSelfie: false,
    isScreenshot: false,
    isPanorama: false,
    lens: 0,
    aperture: 0,
    iso: 0,
    bytes: 0,
    assetId: asset.id,
  };
}

/** The library's assets in grid order: the dated ones as the library pages them (newest first), then the undated ones. */
export function orderedAssets(assets: readonly PhotoAsset[]): PhotoAsset[] {
  return [
    ...assets.filter(asset => asset.creationDate !== null),
    ...assets.filter(asset => asset.creationDate === null),
  ];
}

/** Initial favourites: about one in twenty. */
export const INITIAL_FAVORITES: readonly string[] = PHOTOS.filter(
  photo => photo.index % 19 === 3 || photo.index % 23 === 7,
).map(photo => photo.id);

// ——— Albums ———

/** Where a grid's items come from: the whole library, an album, a person, a place or a media type. */
export type GalleryScope =
  | {readonly kind: 'library'}
  | {readonly kind: 'favorites'}
  | {readonly kind: 'album'; readonly id: string}
  | {readonly kind: 'person'; readonly id: number}
  | {readonly kind: 'place'; readonly id: number}
  | {readonly kind: 'media'; readonly id: MediaType};

export type MediaType = 'videos' | 'selfies' | 'panoramas' | 'screenshots';

export interface Album {
  readonly id: string;
  readonly name: string;
  readonly test: (photo: Photo) => boolean;
}

/** Your own albums: generic names, each a rule over the library. */
export const ALBUMS: readonly Album[] = [
  {
    id: 'weekend',
    name: 'Weekend',
    test: photo =>
      new Date(photo.takenAt).getUTCDay() % 6 === 0 &&
      photo.kind === 'photo' &&
      !photo.isScreenshot,
  },
  {
    id: 'travel',
    name: 'Travel',
    test: photo =>
      photo.placeId === 5 || photo.placeId === 2 || photo.isPanorama,
  },
  {
    id: 'family',
    name: 'Family',
    test: photo => photo.people.includes(0) || photo.people.includes(1),
  },
  {id: 'garden', name: 'Garden', test: photo => photo.index % 17 === 5},
  {id: 'food', name: 'Food', test: photo => photo.placeId === 4},
  {
    id: 'walks',
    name: 'Walks',
    test: photo => photo.placeId === 3 || photo.placeId === 6,
  },
];

export const MEDIA_TYPES: readonly {
  id: MediaType;
  label: string;
  icon: 'video' | 'person' | 'viewColumns' | 'photo';
  test: (photo: Photo) => boolean;
}[] = [
  {
    id: 'videos',
    label: STRINGS.videos,
    icon: 'video',
    test: photo => photo.kind === 'video',
  },
  {
    id: 'selfies',
    label: STRINGS.selfies,
    icon: 'person',
    test: photo => photo.isSelfie,
  },
  {
    id: 'panoramas',
    label: STRINGS.panoramas,
    icon: 'viewColumns',
    test: photo => photo.isPanorama,
  },
  {
    id: 'screenshots',
    label: STRINGS.screenshots,
    icon: 'photo',
    test: photo => photo.isScreenshot,
  },
];

export function scopeTitle(scope: GalleryScope): string {
  switch (scope.kind) {
    case 'library':
      return STRINGS.recents;
    case 'favorites':
      return STRINGS.favorites;
    case 'album':
      return (
        ALBUMS.find(album => album.id === scope.id)?.name ?? STRINGS.albumsTitle
      );
    case 'person':
      return PEOPLE[scope.id] ?? STRINGS.people;
    case 'place':
      return PLACES[scope.id] ?? STRINGS.places;
    case 'media':
      return (
        MEDIA_TYPES.find(type => type.id === scope.id)?.label ??
        STRINGS.mediaTypes
      );
  }
}

/**
 * The items a scope shows, newest first, without the deleted ones. `library` is the Library's source: the person's
 * photos when it shows them (Recents and Favourites read it; albums, people, places and media types are rules over the
 * generated library).
 */
export function scopePhotos(
  scope: GalleryScope,
  favorites: Readonly<Record<string, true>>,
  deleted: Readonly<Record<string, true>>,
  library: readonly Photo[] = PHOTOS,
): Photo[] {
  const test: (photo: Photo) => boolean = (() => {
    switch (scope.kind) {
      case 'library':
        return () => true;
      case 'favorites':
        return (photo: Photo) => favorites[photo.id] === true;
      case 'album': {
        const album = ALBUMS.find(item => item.id === scope.id);
        return album ? album.test : () => false;
      }
      case 'person':
        return (photo: Photo) => photo.people.includes(scope.id);
      case 'place':
        return (photo: Photo) => photo.placeId === scope.id;
      case 'media':
        return (
          MEDIA_TYPES.find(type => type.id === scope.id)?.test ?? (() => false)
        );
    }
  })();
  const base =
    scope.kind === 'library' || scope.kind === 'favorites' ? library : PHOTOS;
  return base.filter(photo => deleted[photo.id] !== true && test(photo));
}

export function scopeKey(scope: GalleryScope): string {
  return 'id' in scope ? `${scope.kind}:${scope.id}` : scope.kind;
}

// ——— Grid layout ———

/** The column counts a pinch steps through (largest thumbnails first). */
export const COLUMN_STOPS: readonly number[] = [3, 5, 7];
export const DEFAULT_COLUMNS = 5;

/** The next stop toward bigger thumbnails (`-1`: fewer columns) or smaller ones (`+1`), clamped. */
export function stepColumns(columns: number, direction: -1 | 1): number {
  const at = COLUMN_STOPS.indexOf(columns);
  const index = at < 0 ? COLUMN_STOPS.indexOf(DEFAULT_COLUMNS) : at;
  return COLUMN_STOPS[
    Math.max(0, Math.min(COLUMN_STOPS.length - 1, index + direction))
  ]!;
}

/**
 * The column count a grid accessibility action asks for: `larger` and `increment` give bigger photos (fewer columns),
 * `smaller` and `decrement` smaller ones (more columns), clamped; any other action changes nothing (null).
 */
export function columnsForAction(
  columns: number,
  actionName: string,
): number | null {
  if (actionName === 'larger' || actionName === 'increment') {
    return stepColumns(columns, -1);
  }
  if (actionName === 'smaller' || actionName === 'decrement') {
    return stepColumns(columns, 1);
  }
  return null;
}

/**
 * The pinch's end that picks the next stop (one per pinch): spread past 1.12×, or a fast spread, for bigger thumbnails;
 * closed under 0.9×, or a fast close, for smaller ones. `velocity` is the scale's rate of change at the end (per second).
 */
export const PINCH_BIGGER = 1.12;
export const PINCH_SMALLER = 0.9;
export const PINCH_FAST = 1.5;

/** The column count a pinch ends on: one stop toward its direction, clamped; a cancelled or small pinch keeps the columns. */
export function columnsAfterPinch(
  columns: number,
  end: {
    readonly scale: number;
    readonly velocity: number;
    readonly isCancelled: boolean;
  },
): number {
  if (end.isCancelled) {
    return columns;
  }
  if (
    end.scale >= PINCH_BIGGER ||
    (end.velocity > PINCH_FAST && end.scale >= 1)
  ) {
    return stepColumns(columns, -1);
  }
  if (
    end.scale <= PINCH_SMALLER ||
    (end.velocity < -PINCH_FAST && end.scale <= 1)
  ) {
    return stepColumns(columns, 1);
  }
  return columns;
}

/**
 * Where a point of the grid shows when the fingers lift: the pinch scales the content by `scale` about the point under
 * the fingers when it began (`beginY`), and that point follows the fingers to `endY`. All three from the grid's top.
 */
export function pinchedY(
  y: number,
  beginY: number,
  endY: number,
  scale: number,
): number {
  return endY + (y - beginY) * scale;
}

/**
 * The anchor a pinch's end commits (`anchorFor` takes it): the photo under the point where the pinch began (the
 * grid's own coordinates; the rows start `contentTop` below the content's top, the list at offset `scrollY`), centred
 * where the scaled grid shows it as the fingers lift (`pinchedY`), and the offset the pinch began at. A pinch that began
 * on a month header, a gap or past a row's last cell takes the nearest photo of the first photo row from there down.
 */
export function pinchAnchor(
  layout: GridLayout,
  begin: {readonly x: number; readonly y: number; readonly offset: number},
  end: {readonly focalY: number; readonly scale: number},
  scroll: {readonly y: number; readonly contentTop: number},
  isRTL: boolean,
  width: number,
): {
  index: number | null;
  focalY: number;
  startOffset: number;
  followsFingers: true;
} {
  const at = begin.y + scroll.y - scroll.contentTop;
  let index = itemAt(layout, begin.x, at, isRTL, width);
  if (index === null) {
    const physical = isRTL ? width - begin.x : begin.x;
    const column = Math.max(
      0,
      Math.floor(physical / (layout.cell + layout.gap)),
    );
    for (let r = rowAt(layout, at); r >= 0 && r < layout.rows.length; r += 1) {
      const row = layout.rows[r]!;
      if (row.kind === 'photos') {
        index = row.start + Math.min(row.count - 1, column);
        break;
      }
    }
  }
  const row =
    index === null ? undefined : layout.rows[layout.rowOf[index] ?? -1];
  const focalY = row
    ? pinchedY(
        scroll.contentTop + row.offset + row.height / 2 - scroll.y,
        begin.y,
        end.focalY,
        end.scale,
      )
    : end.focalY;
  return {index, focalY, startOffset: begin.offset, followsFingers: true};
}

/**
 * The highest a column commit may scroll the list on iOS (its resting top, as an offset). The scroll event does not carry
 * the bars' adjusted inset, and the screen's top inset can count chrome the content is padded for, so the screen's top
 * inset is only an outer bound: within it the list goes no higher than the highest offset it came to rest at
 * (`createRestTracker`) or where the pinch began, and never stops short of offset 0.
 */
export function iosRestTop(input: {
  readonly chromeTop: number;
  readonly insetTop: number;
  readonly minSeen: number;
  readonly startOffset: number;
}): number {
  const outer = -Math.max(input.insetTop, input.chromeTop);
  return Math.max(outer, Math.min(input.minSeen, input.startOffset, 0));
}

/**
 * The highest offset the list has come to rest at (iOS: its resting top under the bars, once it has rested there). Only
 * resting offsets count (the end of a glide or of a bounce back from a pull), never a pull past the top in flight; it is
 * forgotten when the content, the insets or a programmatic scroll change where the top rests.
 */
export function createRestTracker(): {
  rest: (offset: number) => void;
  reset: () => void;
  readonly value: number;
} {
  let value = Number.POSITIVE_INFINITY;
  return {
    rest: offset => {
      value = Math.min(value, offset);
    },
    reset: () => {
      value = Number.POSITIVE_INFINITY;
    },
    get value() {
      return value;
    },
  };
}

/**
 * The list offset after a column commit where the bars are content padding (Android): the top is `top` (0, or minus the
 * list's own top inset). The focal row is centred under the fingers, never above the top and, given the new content's
 * `end` (its highest reachable offset), never past it. A pinch (`followsFingers`) always keeps its photo under the
 * fingers, a pinch that began at the top included: keeping the top there would lay the new count out from the top and
 * move the photo under the fingers by rows (1,149 px on a 5 to 3 pinch). A change with no fingers (the
 * menu, an accessibility action) that began at the top stays there, so the first month header stays below the bars.
 */
export function paddedAnchorOffset(input: {
  readonly rowOffset: number;
  readonly rowHeight: number;
  readonly focalY: number;
  readonly top: number;
  readonly startOffset: number;
  readonly end?: number;
  readonly followsFingers?: boolean;
}): number {
  const {
    rowOffset,
    rowHeight,
    focalY,
    top,
    startOffset,
    end,
    followsFingers = false,
  } = input;
  if (!followsFingers && startOffset <= top + 1) {
    return top;
  }
  const centred = Math.max(top, rowOffset + rowHeight / 2 - focalY);
  return end === undefined ? centred : Math.max(top, Math.min(end, centred));
}

/**
 * The list offset after a column commit. The row of the item under the fingers is centred under them (`focalY`, from the
 * list's top), within the list's reach: no higher than its resting top (`restTop`, the offset at which the first row sits
 * just below the bars: minus the top inset on iOS, 0 where the content is padded) and no lower than its end. A pinch that
 * started at the top stays at the top, so the first month header stays below the bars.
 */
export function anchorOffset(input: {
  readonly rowOffset: number;
  readonly rowHeight: number;
  readonly focalY: number;
  readonly restTop: number;
  readonly startOffset: number;
  readonly total: number;
  readonly viewport: number;
  readonly insetBottom: number;
}): number {
  const {
    rowOffset,
    rowHeight,
    focalY,
    restTop,
    startOffset,
    total,
    viewport,
    insetBottom,
  } = input;
  if (startOffset <= restTop + 1) {
    return Math.min(startOffset, restTop);
  }
  const end = Math.max(restTop, total - viewport + insetBottom);
  return Math.min(end, Math.max(restTop, rowOffset + rowHeight / 2 - focalY));
}

export interface GridHeaderRow {
  readonly kind: 'header';
  readonly key: string;
  readonly title: string;
  readonly offset: number;
  readonly height: number;
}

export interface GridPhotoRow {
  readonly kind: 'photos';
  readonly key: string;
  /** Positions in the grid's item list. */
  readonly start: number;
  readonly count: number;
  readonly offset: number;
  readonly height: number;
}

export type GridRow = GridHeaderRow | GridPhotoRow;

export interface GridLayout {
  readonly rows: readonly GridRow[];
  readonly cell: number;
  readonly gap: number;
  readonly columns: number;
  readonly total: number;
  /** For each item position, its row. */
  readonly rowOf: readonly number[];
}

/**
 * Dates read through one formatter per option set, made once: building a formatter is the costly step on Android's
 * engine (a cell's label, built as its row comes into view on a fast fling, made two per photo), while formatting
 * with a kept one is cheap. Each output is also kept per minute of its instant, which is as fine as any of these
 * formats reads; the store empties itself past a few thousand entries. A formatter holds the locale and time zone it
 * was made in, so both stores empty when the app comes back to the foreground (a locale or zone change in Settings
 * means leaving the app). Engines without `Intl` read through the Date methods.
 */
type DateParts = 'month' | 'day' | 'time';
type DateZone = 'utc' | 'local';
const DATE_OPTIONS: Record<DateParts, Intl.DateTimeFormatOptions> = {
  month: {month: 'long', year: 'numeric'},
  day: {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'},
  time: {hour: 'numeric', minute: '2-digit'},
};
const KEPT_DATES_LIMIT = 4096;
const dateFormatters = new Map<string, Intl.DateTimeFormat | null>();
const keptDates = new Map<string, string>();
let forgetsOnForeground = false;

/** Empties the kept formatters and words: the next read builds them in the current locale and time zone. */
export function forgetDateFormats(): void {
  dateFormatters.clear();
  keptDates.clear();
}

function forgetOnForeground(): void {
  if (forgetsOnForeground) {
    return;
  }
  forgetsOnForeground = true;
  AppState.addEventListener('change', state => {
    if (state === 'active') {
      forgetDateFormats();
    }
  });
}

function dateFormatter(
  parts: DateParts,
  zone: DateZone,
): Intl.DateTimeFormat | null {
  const key = `${parts}:${zone}`;
  let formatter = dateFormatters.get(key);
  if (formatter === undefined) {
    forgetOnForeground();
    const options =
      zone === 'utc'
        ? {...DATE_OPTIONS[parts], timeZone: 'UTC'}
        : DATE_OPTIONS[parts];
    formatter =
      typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function'
        ? new Intl.DateTimeFormat(undefined, options)
        : null;
    dateFormatters.set(key, formatter);
  }
  return formatter;
}

/** `at` as `parts` in `zone`, the same words `toLocaleDateString` / `toLocaleTimeString` give with those options. */
export function formatAt(at: number, parts: DateParts, zone: DateZone): string {
  const key = `${parts}:${zone}:${Math.floor(at / 60000)}`;
  const kept = keptDates.get(key);
  if (kept !== undefined) {
    return kept;
  }
  const formatter = dateFormatter(parts, zone);
  const options =
    zone === 'utc'
      ? {...DATE_OPTIONS[parts], timeZone: 'UTC'}
      : DATE_OPTIONS[parts];
  const date = new Date(at);
  const words = formatter
    ? formatter.format(date)
    : parts === 'time'
      ? date.toLocaleTimeString(undefined, options)
      : date.toLocaleDateString(undefined, options);
  if (keptDates.size >= KEPT_DATES_LIMIT) {
    keptDates.clear();
  }
  keptDates.set(key, words);
  return words;
}

/** A month section's title ("October 2026"). */
export function monthTitle(at: number): string {
  return formatAt(at, 'month', 'utc');
}

/**
 * A section's key is its title: sections follow the month of the reader's calendar (Gregorian, Hijri, …), so two runs
 * never share a title (an `ar-SA` locale's Hijri months cross Gregorian ones). The person's photos read in the device's
 * time zone (the generated library in UTC, so captures are stable); undated ones share one No date section.
 */
export function sectionTitle(photo: Photo): string {
  if (photo.undated) {
    return STRINGS.noDate;
  }
  return photo.assetId !== undefined
    ? formatAt(photo.takenAt, 'month', 'local')
    : monthTitle(photo.takenAt);
}

/** A photo's day and time as the grid's labels and the viewer's title read them (No date and no time when undated). */
export function photoDay(photo: Photo): string {
  if (photo.undated) {
    return STRINGS.noDate;
  }
  return photo.assetId !== undefined
    ? formatAt(photo.takenAt, 'day', 'local')
    : formatDate(photo.takenAt);
}

export function photoTime(photo: Photo): string {
  if (photo.undated) {
    return '';
  }
  return photo.assetId !== undefined
    ? formatAt(photo.takenAt, 'time', 'local')
    : formatTime(photo.takenAt);
}

/**
 * The grid's rows for `photos` at `columns` across `width`: square cells with `gap` between them, and (when
 * `sectioned`) a month header of `headerHeight` before each month's rows. Each row carries its offset, so the list's
 * `getItemLayout` and the hit test for drag-to-select need no measuring.
 */
export function gridLayout(
  photos: readonly Photo[],
  columns: number,
  width: number,
  gap: number,
  headerHeight: number,
  sectioned: boolean,
): GridLayout {
  const cell = Math.max(0, (width - gap * (columns - 1)) / columns);
  const rows: GridRow[] = [];
  const rowOf: number[] = new Array(photos.length);
  let offset = 0;
  let index = 0;
  while (index < photos.length) {
    const key = sectionTitle(photos[index]!);
    let end = index;
    if (sectioned) {
      while (end < photos.length && sectionTitle(photos[end]!) === key) {
        end++;
      }
      rows.push({
        kind: 'header',
        key: `h-${key}`,
        title: key,
        offset,
        height: headerHeight,
      });
      offset += headerHeight;
    } else {
      end = photos.length;
    }
    for (let start = index; start < end; start += columns) {
      const count = Math.min(columns, end - start);
      for (let k = 0; k < count; k++) {
        rowOf[start + k] = rows.length;
      }
      rows.push({
        // Keyed by its place in the section, so a column change keeps every row's key (rows update in place).
        kind: 'photos',
        key: `r-${key}-${(start - index) / columns}`,
        start,
        count,
        offset,
        height: cell + gap,
      });
      offset += cell + gap;
    }
    index = end;
  }
  return {rows, cell, gap, columns, total: offset, rowOf};
}

/** The row at content offset `y` (binary search over the rows' offsets), or -1 past the end. */
export function rowAt(layout: GridLayout, y: number): number {
  const {rows} = layout;
  if (rows.length === 0 || y < 0 || y >= layout.total) {
    return -1;
  }
  let low = 0;
  let high = rows.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high + 1) / 2);
    if (rows[mid]!.offset <= y) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return low;
}

/**
 * The item position under a point in the grid's content (`x` from the list's leading-physical edge, `y` from its
 * content top), or null over a header, a gap past the last cell or outside. Right to left, the first column is on
 * the right.
 */
export function itemAt(
  layout: GridLayout,
  x: number,
  y: number,
  isRTL: boolean,
  width: number,
): number | null {
  const row = layout.rows[rowAt(layout, y)];
  if (!row || row.kind !== 'photos') {
    return null;
  }
  const physical = isRTL ? width - x : x;
  const column = Math.floor(physical / (layout.cell + layout.gap));
  if (column < 0 || column >= row.count) {
    return null;
  }
  return row.start + column;
}

/** The selection after dragging from `anchor` to `current` over `ids`: the range added to (or removed from) `base`. */
export function dragSelection(
  ids: readonly string[],
  base: ReadonlySet<string>,
  anchor: number,
  current: number,
  adding: boolean,
): Set<string> {
  const next = new Set(base);
  const [from, to] = anchor <= current ? [anchor, current] : [current, anchor];
  for (let index = from; index <= to; index++) {
    const id = ids[index];
    if (id === undefined) {
      continue;
    }
    if (adding) {
      next.add(id);
    } else {
      next.delete(id);
    }
  }
  return next;
}

// ——— Words ———

export function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function formatDate(at: number): string {
  return formatAt(at, 'day', 'utc');
}

export function formatTime(at: number): string {
  return formatAt(at, 'time', 'utc');
}

export function fileName(photo: Photo): string {
  return `IMG_${String(4000 + PHOTO_COUNT - photo.index).padStart(4, '0')}.${photo.kind === 'video' ? 'MOV' : photo.isScreenshot ? 'PNG' : 'HEIC'}`;
}
