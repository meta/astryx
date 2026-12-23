// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The simulated player: a small external store (useSyncExternalStore) holding the queue, the position and the
 * transport state. No audio — `tick(ms)` advances the position (the provider drives it from a 250 ms timer while
 * playing), and reaching a track's end moves to the next one (or repeats). The library edits the person can make
 * (removing songs and playlists, adding albums) live here too, in memory for the session.
 */
import {
  albumById,
  CATALOG,
  LIBRARY_ALBUMS,
  playlistById,
  trackById,
} from './data';

export type RepeatMode = 'off' | 'all' | 'one';

/** Where audio would go (the output picker). */
export const OUTPUT_IDS = [
  'phone',
  'headphones',
  'living-room',
  'kitchen',
] as const;
export type OutputId = (typeof OUTPUT_IDS)[number];

export interface PlayerState {
  /** The play order (track ids); `index` is the current track. */
  readonly queue: readonly string[];
  readonly index: number;
  readonly positionMs: number;
  readonly isPlaying: boolean;
  readonly isShuffled: boolean;
  readonly repeat: RepeatMode;
  /** 0…1. */
  readonly volume: number;
  readonly output: OutputId;
  /** Where the queue came from ("album:al3", "playlist:pl2", "songs"), for the Now Playing context line. */
  readonly source: string;
  /** The source's own order, which turning shuffle off restores. */
  readonly sourceOrder: readonly string[];
  /** The person's library: albums in it, songs and playlists removed from it. */
  readonly libraryAlbums: readonly string[];
  readonly removedTracks: readonly string[];
  readonly removedPlaylists: readonly string[];
  readonly pinnedPlaylists: readonly string[];
}

/** Past this much of a track, Previous restarts it instead of going back (the platform players' behaviour). */
export const RESTART_THRESHOLD_MS = 3000;
export const TICK_MS = 250;

export function initialPlayerState(): PlayerState {
  const album = CATALOG.albums[0]!;
  return {
    queue: album.trackIds,
    index: 0,
    positionMs: 0,
    isPlaying: false,
    isShuffled: false,
    repeat: 'off',
    volume: 0.7,
    output: 'phone',
    source: `album:${album.id}`,
    sourceOrder: album.trackIds,
    libraryAlbums: LIBRARY_ALBUMS,
    removedTracks: [],
    removedPlaylists: [],
    pinnedPlaylists: [],
  };
}

/** The tracks a source plays, in album or playlist order. */
export function sourceTracks(source: string): readonly string[] {
  const [kind, id] = source.split(':');
  if (kind === 'album' && id) {
    return albumById(id).trackIds;
  }
  if (kind === 'playlist' && id) {
    return playlistById(id).trackIds;
  }
  return CATALOG.tracks.map(track => track.id);
}

/** A seeded-by-position shuffle that keeps `first` at the front (deterministic, so tests and reruns agree). */
export function shuffledFrom(ids: readonly string[], first: string): string[] {
  const rest = ids.filter(id => id !== first);
  let seed = rest.length * 7919 + first.length;
  for (let i = rest.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const j = seed % (i + 1);
    [rest[i], rest[j]] = [rest[j]!, rest[i]!];
  }
  return [first, ...rest];
}

type Listener = () => void;

export class PlayerStore {
  private state: PlayerState;
  private readonly listeners = new Set<Listener>();

  constructor(state: PlayerState = initialPlayerState()) {
    this.state = state;
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = (): PlayerState => this.state;

  private set(patch: Partial<PlayerState>): void {
    this.state = {...this.state, ...patch};
    for (const listener of this.listeners) {
      listener();
    }
  }

  currentTrackId(): string {
    return this.state.queue[this.state.index]!;
  }

  /** Plays `source`'s tracks starting at `trackId` (shuffled if shuffle is on, with that track first). */
  playSource(
    source: string,
    trackId?: string,
    options: {shuffle?: boolean} = {},
  ): void {
    this.playTracks(sourceTracks(source), source, trackId, options);
  }

  /** Plays a list of tracks (a screen's own list, such as the library's songs) labelled with `source`. */
  playTracks(
    list: readonly string[],
    source: string,
    trackId?: string,
    options: {shuffle?: boolean} = {},
  ): void {
    const removed = new Set(this.state.removedTracks);
    const ids = list.filter(id => !removed.has(id));
    if (ids.length === 0) {
      return;
    }
    const shuffle = options.shuffle ?? this.state.isShuffled;
    const start =
      trackId && ids.includes(trackId)
        ? trackId
        : shuffle
          ? ids[(ids.length * 31) % ids.length]!
          : ids[0]!;
    const queue = shuffle ? shuffledFrom(ids, start) : ids;
    this.set({
      queue,
      index: queue.indexOf(start),
      positionMs: 0,
      isPlaying: true,
      source,
      sourceOrder: ids,
      isShuffled: shuffle,
    });
  }

  togglePlay(): void {
    this.set({isPlaying: !this.state.isPlaying});
  }

  setPlaying(isPlaying: boolean): void {
    if (isPlaying !== this.state.isPlaying) {
      this.set({isPlaying});
    }
  }

  next(): void {
    const {queue, index, repeat} = this.state;
    if (index < queue.length - 1) {
      this.set({index: index + 1, positionMs: 0});
    } else if (repeat === 'all') {
      this.set({index: 0, positionMs: 0});
    } else {
      this.set({index: 0, positionMs: 0, isPlaying: false});
    }
  }

  previous(): void {
    const {index, positionMs, queue, repeat} = this.state;
    if (
      positionMs > RESTART_THRESHOLD_MS ||
      (index === 0 && repeat !== 'all')
    ) {
      this.set({positionMs: 0});
    } else {
      this.set({
        index: index === 0 ? queue.length - 1 : index - 1,
        positionMs: 0,
      });
    }
  }

  seek(positionMs: number): void {
    const duration = trackById(this.currentTrackId()).durationMs;
    this.set({
      positionMs: Math.max(0, Math.min(duration, Math.round(positionMs))),
    });
  }

  /** Advances the simulated clock; at a track's end, repeats it (repeat one) or moves on. */
  tick(ms: number): void {
    if (!this.state.isPlaying) {
      return;
    }
    const duration = trackById(this.currentTrackId()).durationMs;
    const next = this.state.positionMs + ms;
    if (next < duration) {
      this.set({positionMs: next});
      return;
    }
    if (this.state.repeat === 'one') {
      this.set({positionMs: 0});
    } else {
      this.next();
    }
  }

  setVolume(volume: number): void {
    this.set({volume: Math.max(0, Math.min(1, volume))});
  }

  setOutput(output: OutputId): void {
    this.set({output});
  }

  toggleShuffle(): void {
    const {queue, index, isShuffled, sourceOrder} = this.state;
    const current = queue[index]!;
    if (isShuffled) {
      const removed = new Set(this.state.removedTracks);
      const ordered = sourceOrder.filter(id => !removed.has(id));
      const restored = ordered.includes(current)
        ? ordered
        : [current, ...ordered];
      this.set({
        isShuffled: false,
        queue: restored,
        index: restored.indexOf(current),
      });
    } else {
      // Keep what already played; shuffle what is still to come.
      const upcoming = shuffledFrom(queue.slice(index), current);
      this.set({
        isShuffled: true,
        queue: [...queue.slice(0, index), ...upcoming],
        index,
      });
    }
  }

  cycleRepeat(): void {
    const order: RepeatMode[] = ['off', 'all', 'one'];
    this.set({
      repeat: order[(order.indexOf(this.state.repeat) + 1) % order.length]!,
    });
  }

  setRepeat(repeat: RepeatMode): void {
    this.set({repeat});
  }

  /** Inserts `trackId` right after the current track ("Play Next"). */
  playNext(trackId: string): void {
    const {queue, index} = this.state;
    const without = queue.filter((id, i) => id !== trackId || i === index);
    const at = without.indexOf(queue[index]!) + 1;
    this.set({
      queue: [...without.slice(0, at), trackId, ...without.slice(at)],
      index: at - 1,
    });
  }

  /** Appends `trackId` to the end of the queue ("Play Last"). */
  playLast(trackId: string): void {
    const {queue, index} = this.state;
    if (queue[index] === trackId) {
      return;
    }
    const current = queue[index]!;
    const without = queue.filter(id => id !== trackId);
    this.set({queue: [...without, trackId], index: without.indexOf(current)});
  }

  /** Moves an upcoming queue entry by `delta` places, staying after the current track. */
  moveUpcoming(position: number, delta: number): void {
    const {queue, index} = this.state;
    const target = position + delta;
    if (position <= index || target <= index || target >= queue.length) {
      return;
    }
    const next = [...queue];
    const [moved] = next.splice(position, 1);
    next.splice(target, 0, moved!);
    this.set({queue: next});
  }

  /** Jumps to a queue entry and plays it. */
  jumpTo(position: number): void {
    if (position < 0 || position >= this.state.queue.length) {
      return;
    }
    this.set({index: position, positionMs: 0, isPlaying: true});
  }

  /** Moves an upcoming entry to play right after the current track. */
  moveToNext(position: number): void {
    const {index} = this.state;
    if (position <= index + 1) {
      return;
    }
    this.moveUpcoming(position, index + 1 - position);
  }

  /** Removes an upcoming queue entry. */
  removeUpcoming(position: number): void {
    const {queue, index} = this.state;
    if (position <= index) {
      return;
    }
    this.set({queue: queue.filter((_, i) => i !== position)});
  }

  removeTrackFromLibrary(trackId: string): void {
    if (!this.state.removedTracks.includes(trackId)) {
      this.set({removedTracks: [...this.state.removedTracks, trackId]});
    }
  }

  restoreTrack(trackId: string): void {
    this.set({
      removedTracks: this.state.removedTracks.filter(id => id !== trackId),
    });
  }

  removePlaylist(playlistId: string): void {
    if (!this.state.removedPlaylists.includes(playlistId)) {
      this.set({
        removedPlaylists: [...this.state.removedPlaylists, playlistId],
      });
    }
  }

  togglePinPlaylist(playlistId: string): void {
    const pinned = this.state.pinnedPlaylists;
    this.set({
      pinnedPlaylists: pinned.includes(playlistId)
        ? pinned.filter(id => id !== playlistId)
        : [playlistId, ...pinned],
    });
  }

  toggleAlbumInLibrary(albumId: string): void {
    const albums = this.state.libraryAlbums;
    this.set({
      libraryAlbums: albums.includes(albumId)
        ? albums.filter(id => id !== albumId)
        : [albumId, ...albums],
    });
  }
}

/** "3:07" (and "1:02:05" past an hour). */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
}

/** Whole minutes, rounded, for a footer ("48 minutes"). */
export const totalMinutes = (ms: number): number =>
  Math.max(1, Math.round(ms / 60000));
