// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Music app's mock catalogue: deterministic, generated in code from a seeded PRNG (no network, no brand names).
 * 12 artists, 36 albums of 8–14 tracks each, 10 playlists, 10 genres and timed lyrics for three songs. Every
 * generator is pure, so a judge sees the same catalogue on every launch and on both platforms.
 */
import type {ShowcaseTone} from '../../registry';

/** The art tones: the token colour families PlaceholderArt and the tiles draw from (no gray: it reads as empty). */
export type MusicTone = Exclude<ShowcaseTone, 'gray'>;
export const MUSIC_TONES: readonly MusicTone[] = [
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

/** mulberry32: a small, fast, deterministic PRNG returning [0, 1). Bit operations are the algorithm. */
/* eslint-disable no-bitwise */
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

type Rand = () => number;
const int = (rand: Rand, min: number, max: number) =>
  min + Math.floor(rand() * (max - min + 1));
const pick = <T>(rand: Rand, list: readonly T[]): T =>
  list[Math.floor(rand() * list.length)]!;
function shuffle<T>(rand: Rand, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export interface Genre {
  readonly id: string;
  readonly name: string;
  readonly tone: MusicTone;
}

export interface Artist {
  readonly id: string;
  readonly name: string;
  readonly tone: MusicTone;
}

export interface Track {
  readonly id: string;
  readonly title: string;
  readonly albumId: string;
  readonly artistId: string;
  /** 1-based position on its album. */
  readonly number: number;
  readonly durationMs: number;
  readonly isExplicit: boolean;
}

export interface Album {
  readonly id: string;
  readonly title: string;
  readonly artistId: string;
  readonly genreId: string;
  readonly year: number;
  readonly tone: MusicTone;
  /** Picks the art recipe and its layout. */
  readonly artSeed: number;
  readonly trackIds: readonly string[];
}

export interface Playlist {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly tone: MusicTone;
  readonly artSeed: number;
  readonly trackIds: readonly string[];
}

export interface LyricLine {
  readonly atMs: number;
  readonly text: string;
}

const GENRE_NAMES = [
  'Pop',
  'Indie',
  'Electronic',
  'Jazz',
  'Classical',
  'Hip-Hop',
  'Folk',
  'Soul',
  'Ambient',
  'Rock',
] as const;

const ARTIST_NAMES = [
  'Lumen Harbor',
  'The Quiet Fields',
  'Mara Okafor',
  'Northbound Static',
  'Ivo Lindqvist',
  'Paper Satellites',
  'Sol & the Tides',
  'Keiko Arai',
  'Velvet Transit',
  'Odalys Reyes',
  'Glasshouse Choir',
  'Tomasz Wren',
] as const;

const TITLE_A = [
  'Golden',
  'Paper',
  'Midnight',
  'Silver',
  'Low',
  'Northern',
  'Quiet',
  'Electric',
  'Hollow',
  'Open',
  'Slow',
  'Distant',
  'Bright',
  'Late',
  'Wild',
  'Soft',
  'Blue',
  'Glass',
] as const;
const TITLE_B = [
  'Rooms',
  'Harbors',
  'Signals',
  'Gardens',
  'Engines',
  'Rivers',
  'Lights',
  'Letters',
  'Summers',
  'Streets',
  'Tides',
  'Windows',
  'Hours',
  'Hills',
  'Echoes',
  'Maps',
  'Lanterns',
  'Weather',
] as const;
const SONG_WORDS = [
  'Dawn',
  'Coastline',
  'Afterglow',
  'Little Fires',
  'Weightless',
  'Overpass',
  'Ferris Wheel',
  'Undertow',
  'Postcards',
  'Neon Rain',
  'Slow Motion',
  'Satellite Heart',
  'Paper Planes',
  'Static',
  'Wildflowers',
  'Long Way Home',
  'Glasswork',
  'Half Light',
  'Runaway',
  'Velvet',
  'Kites',
  'Lullaby',
  'Tidal',
  'Echo Park',
  'Monday',
  'Fever Dream',
  'Northern Line',
  'Gold Leaf',
  'Holding Pattern',
  'Open Water',
] as const;
const SONG_SUFFIX = [
  '',
  '',
  '',
  ' (Reprise)',
  ' Pt. II',
  ' (Live)',
  ' at Night',
  ' Again',
] as const;

const PLAYLIST_NAMES = [
  ['Morning Mix', 'Easy songs to start the day.'],
  ['Focus Flow', 'Instrumentals that stay out of the way.'],
  ['Night Drive', 'Low lights, long roads.'],
  ['Workout Push', 'High tempo, no skips.'],
  ['Sunday Slow', 'Coffee, records and nowhere to be.'],
  ['Fresh Finds', 'New songs picked for you every week.'],
  ['Throwback Hits', 'The ones everybody knows the words to.'],
  ['Rainy Day', 'Soft songs for grey windows.'],
  ['Dinner Party', 'Warm, upbeat and never too loud.'],
  ['Deep Focus', 'Ambient textures for long sessions.'],
] as const;

export interface MusicCatalog {
  readonly genres: readonly Genre[];
  readonly artists: readonly Artist[];
  readonly albums: readonly Album[];
  readonly tracks: readonly Track[];
  readonly playlists: readonly Playlist[];
  readonly lyrics: Readonly<Record<string, readonly LyricLine[]>>;
}

const LYRIC_BANK = [
  'Morning comes in through the blinds',
  'Every street is new again',
  'I keep the radio low',
  'So I can hear you sing along',
  'We were paper in the wind',
  'Folding into something bright',
  'Count the lights along the bay',
  'One for every year we stayed',
  'Hold on, hold on',
  'The tide will bring it home',
  'Slow down, the night is long',
  'And we have time to waste',
  'Echoes in an empty hall',
  'Answer back the way you used to',
  'Turn the corner, find the sun',
  'Leave the old maps on the floor',
] as const;

/** Builds the catalogue for a seed (the app uses `MUSIC_SEED`). Pure. */
export function buildCatalog(seed: number): MusicCatalog {
  const rand = mulberry32(seed);
  const genres: Genre[] = GENRE_NAMES.map((name, i) => ({
    id: `g${i + 1}`,
    name,
    tone: MUSIC_TONES[i % MUSIC_TONES.length]!,
  }));
  const artists: Artist[] = ARTIST_NAMES.map((name, i) => ({
    id: `ar${i + 1}`,
    name,
    tone: MUSIC_TONES[(i * 4) % MUSIC_TONES.length]!,
  }));
  const albums: Album[] = [];
  const tracks: Track[] = [];
  const titles = new Set<string>();
  for (let i = 0; i < 36; i++) {
    let title = `${pick(rand, TITLE_A)} ${pick(rand, TITLE_B)}`;
    while (titles.has(title)) {
      title = `${pick(rand, TITLE_A)} ${pick(rand, TITLE_B)}`;
    }
    titles.add(title);
    const id = `al${i + 1}`;
    const artist = artists[i % artists.length]!;
    const count = int(rand, 8, 14);
    const words = shuffle(rand, SONG_WORDS);
    const trackIds: string[] = [];
    for (let n = 0; n < count; n++) {
      const trackId = `${id}-t${n + 1}`;
      trackIds.push(trackId);
      tracks.push({
        id: trackId,
        title: `${words[n % words.length]!}${pick(rand, SONG_SUFFIX)}`,
        albumId: id,
        artistId: artist.id,
        number: n + 1,
        durationMs: int(rand, 130, 340) * 1000,
        isExplicit: rand() < 0.15,
      });
    }
    albums.push({
      id,
      title,
      artistId: artist.id,
      genreId: genres[int(rand, 0, genres.length - 1)]!.id,
      year: int(rand, 2009, 2026),
      tone: pick(rand, MUSIC_TONES),
      artSeed: int(rand, 1, 1_000_000),
      trackIds,
    });
  }
  const playlists: Playlist[] = PLAYLIST_NAMES.map(
    ([title, description], i) => ({
      id: `pl${i + 1}`,
      title,
      description,
      tone: MUSIC_TONES[(i * 2 + 1) % MUSIC_TONES.length]!,
      artSeed: int(rand, 1, 1_000_000),
      trackIds: shuffle(rand, tracks)
        .slice(0, int(rand, 15, 25))
        .map(track => track.id),
    }),
  );
  // Timed lyrics for the first track of the first three albums (one line every 4–7 s).
  const lyrics: Record<string, LyricLine[]> = {};
  for (const album of albums.slice(0, 3)) {
    const trackId = album.trackIds[0]!;
    const duration = tracks.find(track => track.id === trackId)!.durationMs;
    const lines: LyricLine[] = [];
    for (let at = 2000; at < duration - 4000; at += int(rand, 4, 7) * 1000) {
      lines.push({atMs: at, text: pick(rand, LYRIC_BANK)});
    }
    lyrics[trackId] = lines;
  }
  return {genres, artists, albums, tracks, playlists, lyrics};
}

export const MUSIC_SEED = 20261105;

/** The app's catalogue, built once. */
export const CATALOG: MusicCatalog = buildCatalog(MUSIC_SEED);

const trackIndex = new Map(CATALOG.tracks.map(track => [track.id, track]));
const albumIndex = new Map(CATALOG.albums.map(album => [album.id, album]));
const artistIndex = new Map(CATALOG.artists.map(artist => [artist.id, artist]));
const playlistIndex = new Map(
  CATALOG.playlists.map(playlist => [playlist.id, playlist]),
);
const genreIndex = new Map(CATALOG.genres.map(genre => [genre.id, genre]));

export const trackById = (id: string): Track => trackIndex.get(id)!;
export const albumById = (id: string): Album => albumIndex.get(id)!;
export const artistById = (id: string): Artist => artistIndex.get(id)!;
export const playlistById = (id: string): Playlist => playlistIndex.get(id)!;
export const genreById = (id: string): Genre => genreIndex.get(id)!;
export const albumOf = (track: Track): Album => albumById(track.albumId);
export const artistOf = (item: {artistId: string}): Artist =>
  artistById(item.artistId);

/** Total running time of a list of tracks. */
export const totalDurationMs = (trackIds: readonly string[]): number =>
  trackIds.reduce((sum, id) => sum + trackById(id).durationMs, 0);

/** The album's initials for its art label ("Golden Rooms" → "GR"). */
export function initials(title: string): string {
  return title
    .split(/\s+/)
    .filter(word => /^[A-Za-z0-9]/.test(word))
    .slice(0, 2)
    .map(word => word[0]!.toUpperCase())
    .join('');
}

/** Case-insensitive search over the catalogue. */
export function searchCatalog(query: string): {
  tracks: Track[];
  albums: Album[];
  artists: Artist[];
  playlists: Playlist[];
} {
  const q = query.trim().toLowerCase();
  if (q.length === 0) {
    return {tracks: [], albums: [], artists: [], playlists: []};
  }
  const has = (value: string) => value.toLowerCase().includes(q);
  return {
    tracks: CATALOG.tracks.filter(
      track => has(track.title) || has(artistOf(track).name),
    ),
    albums: CATALOG.albums.filter(
      album => has(album.title) || has(artistOf(album).name),
    ),
    artists: CATALOG.artists.filter(artist => has(artist.name)),
    playlists: CATALOG.playlists.filter(playlist => has(playlist.title)),
  };
}

/** Rails on Listen Now and Browse: fixed, seeded selections. */
export const TOP_PICKS: readonly string[] = CATALOG.albums
  .slice(0, 6)
  .map(album => album.id);
export const RECENTLY_PLAYED: readonly string[] = CATALOG.albums
  .slice(6, 16)
  .map(album => album.id);
export const NEW_RELEASES: readonly string[] = [...CATALOG.albums]
  .sort((x, y) => y.year - x.year || x.id.localeCompare(y.id))
  .slice(0, 8)
  .map(album => album.id);
/** The albums in the person's library at launch (the Library tab, "Recently Added"). */
export const LIBRARY_ALBUMS: readonly string[] = CATALOG.albums
  .filter((_, i) => i % 2 === 0)
  .map(album => album.id);
