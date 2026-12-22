// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The player's React surface: one `PlayerStore` per app session, a 250 ms timer that advances it while playing (the
 * simulated playback — no audio), selector hooks, and the mini player's measured height (so scroll content and
 * toasts clear it).
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import {albumOf, artistOf, trackById} from './data';
import type {Album, Artist, Track} from './data';
import {PlayerStore, TICK_MS} from './player';
import type {PlayerState} from './player';

interface PlayerContextValue {
  store: PlayerStore;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);
PlayerContext.displayName = 'MusicPlayerContext';

export function PlayerProvider({
  children,
  store: given,
}: {
  children: React.ReactNode;
  store?: PlayerStore;
}): React.JSX.Element {
  const [store] = useState(() => given ?? new PlayerStore());
  const isPlaying = useSyncExternalStore(
    store.subscribe,
    () => store.getState().isPlaying,
  );
  useEffect(() => {
    if (!isPlaying) {
      return undefined;
    }
    const timer = setInterval(() => store.tick(TICK_MS), TICK_MS);
    return () => clearInterval(timer);
  }, [isPlaying, store]);
  const value = useMemo(() => ({store}), [store]);
  return (
    <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
  );
}

export function usePlayerStore(): PlayerStore {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error('usePlayerStore needs PlayerProvider');
  }
  return context.store;
}

/** Re-renders when the selected slice changes (compare by identity; select primitives or stable arrays). */
export function usePlayer<T>(select: (state: PlayerState) => T): T {
  const store = usePlayerStore();
  return useSyncExternalStore(store.subscribe, () => select(store.getState()));
}

export interface NowPlayingInfo {
  track: Track;
  album: Album;
  artist: Artist;
}

export function useCurrentTrack(): NowPlayingInfo {
  const id = usePlayer(state => state.queue[state.index]!);
  return useMemo(() => {
    const track = trackById(id);
    return {track, album: albumOf(track), artist: artistOf(track)};
  }, [id]);
}

// ── The mini player's height ─────────────────────────────────────────────────────────────────────────────────────

interface ChromeValue {
  /** The mini player's measured height plus its gap above the tab bar (0 before it lays out). */
  miniPlayerClearance: number;
  reportMiniPlayerClearance: (height: number) => void;
}

const ChromeContext = createContext<ChromeValue | null>(null);
ChromeContext.displayName = 'MusicChromeContext';

export function MusicChromeProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [miniPlayerClearance, setClearance] = useState(0);
  const reportMiniPlayerClearance = useCallback(
    (height: number) =>
      setClearance(current =>
        Math.abs(current - height) < 0.5 ? current : height,
      ),
    [],
  );
  const value = useMemo(
    () => ({miniPlayerClearance, reportMiniPlayerClearance}),
    [miniPlayerClearance, reportMiniPlayerClearance],
  );
  return (
    <ChromeContext.Provider value={value}>{children}</ChromeContext.Provider>
  );
}

export function useMusicChrome(): ChromeValue {
  const context = useContext(ChromeContext);
  if (!context) {
    throw new Error('useMusicChrome needs MusicChromeProvider');
  }
  return context;
}
