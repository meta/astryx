// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Gallery app's session state and the grid ↔ viewer link.
 *
 * - State: favourites and deletes, in memory only (the photo library is read, never written: a favourite or a delete of
 *   one of the person's photos stays in this session).
 * - `library`: the Library's source — the person's photos with `full` or `limited` access and at least one photo, the
 *   generated library otherwise (`shared/devicePhotos`), paged newest first.
 * - `GalleryHero`: what the shared-element-like open and close need across screens without re-rendering the grid —
 *   each mounted thumbnail's view (to measure where the viewer should shrink back to), the item the viewer shows (its
 *   thumbnail hides while it is "lifted" into the viewer; one cell re-renders through `useSyncExternalStore`), and the
 *   open grid's `reveal(id)`, which scrolls the item into view before the close measures it.
 */
import React from 'react';
import type {View} from 'react-native';

/** A mounted view's handle (React Native 0.88's element type). */
export type ViewHandle = React.ComponentRef<typeof View>;
import {INITIAL_FAVORITES, orderedAssets, PHOTOS, photoFromAsset} from './data';
import type {Photo} from './data';
import {DEVICE_PHOTOS, useDevicePhotos} from '../../shared/devicePhotos';
import type {
  DevicePhotos,
  PhotoFilesApi,
  PhotoLibraryApi,
} from '../../shared/devicePhotos';

/** The Library's photos: the source's items as grid items, plus the device library's controls. */
export interface GalleryLibrary extends Omit<DevicePhotos, 'assets'> {
  readonly photos: readonly Photo[];
}

/** One page of the person's library: about six screens of the default five-column grid, so a fast fling stays ahead of paging. */
export const LIBRARY_PAGE_SIZE = 240;

export interface GalleryState {
  readonly favorites: Readonly<Record<string, true>>;
  readonly deleted: Readonly<Record<string, true>>;
}

export type GalleryAction =
  | {type: 'favorite'; ids: readonly string[]; value: boolean}
  | {type: 'delete'; ids: readonly string[]}
  /** Undo a delete: the items come back, with the favourites they had (`favorites`, a subset of `ids`). */
  | {type: 'restore'; ids: readonly string[]; favorites: readonly string[]};

export const INITIAL_GALLERY_STATE: GalleryState = {
  favorites: Object.fromEntries(
    INITIAL_FAVORITES.map(id => [id, true as const]),
  ),
  deleted: {},
};

export function galleryReducer(
  state: GalleryState,
  action: GalleryAction,
): GalleryState {
  switch (action.type) {
    case 'favorite': {
      const favorites: Record<string, true> = {...state.favorites};
      for (const id of action.ids) {
        if (action.value) {
          favorites[id] = true;
        } else {
          delete favorites[id];
        }
      }
      return {...state, favorites};
    }
    case 'delete': {
      const deleted: Record<string, true> = {...state.deleted};
      const favorites: Record<string, true> = {...state.favorites};
      for (const id of action.ids) {
        deleted[id] = true;
        delete favorites[id];
      }
      return {favorites, deleted};
    }
    case 'restore': {
      const deleted: Record<string, true> = {...state.deleted};
      const favorites: Record<string, true> = {...state.favorites};
      for (const id of action.ids) {
        delete deleted[id];
      }
      for (const id of action.favorites) {
        favorites[id] = true;
      }
      return {favorites, deleted};
    }
  }
}

export interface WindowRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** How long a thumbnail may take to report its frame before the viewer goes without it. */
const MEASURE_TIMEOUT_MS = 100;

/** The viewer's status bar: not open, open with its chrome (light), or open with the chrome hidden (hidden). */
export type ViewerStatusBar = 'none' | 'shown' | 'hidden';

export class GalleryHero {
  private readonly views = new Map<string, ViewHandle>();
  private lifted: string | null = null;
  private readonly listeners = new Set<() => void>();
  private revealer: ((id: string) => void) | null = null;
  private bar: ViewerStatusBar = 'none';

  register(id: string, view: ViewHandle | null): void {
    if (view) {
      this.views.set(id, view);
    } else {
      this.views.delete(id);
    }
  }

  /**
   * Where item `id`'s thumbnail is on screen, or null when it is not mounted, measures empty or does not answer within
   * `MEASURE_TIMEOUT_MS` (the viewer then opens or closes without the grow and shrink).
   */
  measure(id: string): Promise<WindowRect | null> {
    const view = this.views.get(id);
    if (!view || typeof view.measureInWindow !== 'function') {
      return Promise.resolve(null);
    }
    return new Promise(resolve => {
      const timer = setTimeout(() => resolve(null), MEASURE_TIMEOUT_MS);
      view.measureInWindow((x, y, width, height) => {
        clearTimeout(timer);
        resolve(width > 0 && height > 0 ? {x, y, width, height} : null);
      });
    });
  }

  setRevealer(reveal: ((id: string) => void) | null): void {
    this.revealer = reveal;
  }

  reveal(id: string): void {
    this.revealer?.(id);
  }

  lift(id: string | null): void {
    if (this.lifted === id) {
      return;
    }
    this.lifted = id;
    this.listeners.forEach(listener => listener());
  }

  liftedId(): string | null {
    return this.lifted;
  }

  /**
   * The viewer's status bar, for the grid page under it: a `transparentModal` does not take the status bar's
   * appearance on iOS (the presenting stack's top screen keeps it), so the viewer reports here and the grid page sets
   * its own `statusBarStyle` and `statusBarHidden` while the viewer is open (light over the dark viewer).
   */
  setViewerBar(bar: ViewerStatusBar): void {
    if (this.bar === bar) {
      return;
    }
    this.bar = bar;
    this.listeners.forEach(listener => listener());
  }

  viewerBar(): ViewerStatusBar {
    return this.bar;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

interface GalleryStore {
  readonly state: GalleryState;
  readonly dispatch: React.Dispatch<GalleryAction>;
  readonly hero: GalleryHero;
  readonly library: GalleryLibrary;
  /** The photo library and file calls (the app's; fakes in tests). */
  readonly photoLibrary: {api: PhotoLibraryApi; files: PhotoFilesApi};
}

const GalleryStoreContext = React.createContext<GalleryStore | null>(null);

export function GalleryStoreProvider({
  children,
  initialState = INITIAL_GALLERY_STATE,
  photoLibrary = DEVICE_PHOTOS,
}: {
  children: React.ReactNode;
  initialState?: GalleryState;
  photoLibrary?: {api: PhotoLibraryApi; files: PhotoFilesApi};
}): React.JSX.Element {
  const [state, dispatch] = React.useReducer(galleryReducer, initialState);
  const [hero] = React.useState(() => new GalleryHero());
  const {assets, ...device} = useDevicePhotos(
    {pageSize: LIBRARY_PAGE_SIZE},
    photoLibrary,
  );
  // Grid items keep their identity across pages and changes (a cell re-renders only when its own item changes).
  const cache = React.useRef(new Map<string, Photo>());
  const photos = React.useMemo(() => {
    if (device.source !== 'device') {
      return PHOTOS;
    }
    const next = new Map<string, Photo>();
    const items = orderedAssets(assets).map((asset, index) => {
      const key = `${asset.id}|${index}|${asset.creationDate}|${asset.width}x${asset.height}`;
      const item = cache.current.get(key) ?? photoFromAsset(asset, index);
      next.set(key, item);
      return item;
    });
    cache.current = next;
    return items;
  }, [device.source, assets]);
  const {
    access,
    source,
    hasMore,
    loadMore,
    ask,
    manage,
    openSettings,
    wantsDevice,
    setWantsDevice,
  } = device;
  const library = React.useMemo<GalleryLibrary>(
    () => ({
      access,
      source,
      hasMore,
      loadMore,
      ask,
      manage,
      openSettings,
      wantsDevice,
      setWantsDevice,
      photos,
    }),
    [
      access,
      source,
      hasMore,
      loadMore,
      ask,
      manage,
      openSettings,
      wantsDevice,
      setWantsDevice,
      photos,
    ],
  );
  const value = React.useMemo(
    () => ({state, dispatch, hero, library, photoLibrary}),
    [state, hero, library, photoLibrary],
  );
  return (
    <GalleryStoreContext.Provider value={value}>
      {children}
    </GalleryStoreContext.Provider>
  );
}

export function useGalleryStore(): GalleryStore {
  const store = React.useContext(GalleryStoreContext);
  if (!store) {
    throw new Error('useGalleryStore outside GalleryStoreProvider');
  }
  return store;
}

/** The viewer's status bar state (see `GalleryHero.setViewerBar`). */
export function useViewerBar(hero: GalleryHero): ViewerStatusBar {
  return React.useSyncExternalStore(
    hero.subscribe,
    () => hero.viewerBar(),
    () => 'none',
  );
}

/** Whether item `id` is lifted into the viewer (its thumbnail hides); re-renders only the cell whose answer changes. */
export function useIsLifted(hero: GalleryHero, id: string): boolean {
  return React.useSyncExternalStore(
    hero.subscribe,
    () => hero.liftedId() === id,
    () => false,
  );
}
