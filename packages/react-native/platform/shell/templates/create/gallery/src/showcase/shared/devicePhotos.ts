// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The person's own photos for the Gallery and Photo feed demos, through the package's photos entry (`AstryxPhotoLibrary`,
 * `PhotoThumbnail`) and nothing else. The demos keep their generated library as the default and as the fallback: the
 * device library shows only with `full` or `limited` access and at least one photo. Everything else — never asked,
 * denied, restricted, a binary without the photos capability, a namespaced runtime (`not-allowed`), an empty simulator —
 * keeps the generated one.
 *
 * - `readAccess` never asks; `askAccess` shows the system prompt and is called only from a person's tap.
 * - `PhotoPager`: newest-first pages over `listAssets`; a `stale-cursor` answer (iOS after a library change) restarts
 *   from the newest, and a change event re-reads as many items as are loaded, so the grid keeps its place.
 * - Exported copies (`exportAssets`) are held through one registry: a copy is removed (`AstryxFiles.remove`) when its last
 *   holder lets go — also when the export finishes after the view is gone — because two views of the same photo at the
 *   same size share one file.
 * - Denied with no prompt left: Settings is the one way back (`Linking.openSettings`); the access is read again when the
 *   app returns to the foreground.
 *
 * The pure parts take the library and the file API as arguments, so tests drive them with plain fakes.
 */
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AppState, Dimensions, Linking, PixelRatio} from 'react-native';
import {AstryxPhotoLibrary} from '@astryxdesign/react-native/photos';
import {AstryxFiles} from '@astryxdesign/react-native/storage';
import type {
  AstryxPhotoLibraryApi,
  PhotoAccess,
  PhotoAsset,
  PhotoMediaType,
} from '@astryxdesign/react-native';

/** The library calls the demos use (the photos entry's `AstryxPhotoLibrary` in the app; a fake in tests). */
export type PhotoLibraryApi = Pick<
  AstryxPhotoLibraryApi,
  | 'getAccess'
  | 'requestAccess'
  | 'canPresentLimitedPicker'
  | 'presentLimitedPicker'
  | 'listAssets'
  | 'exportAssets'
  | 'addChangeListener'
>;
/** The one file call the demos use: removing an exported copy. */
export interface PhotoFilesApi {
  remove(name: string): Promise<unknown>;
}

/** Where a demo's pictures come from. */
export type PhotoSource = 'demo' | 'device';

/** The access as the demos read it: `unavailable` when the library cannot answer (no native code, a namespaced runtime, an error). */
export interface DeviceAccess {
  readonly access: PhotoAccess | 'unavailable';
  /** A tap can show the system prompt (never asked yet). */
  readonly canAsk: boolean;
  /** Limited access and the system's picker of which photos the app sees exists here (iOS 15+, Android 14+). */
  readonly canManage: boolean;
}

export const UNAVAILABLE: DeviceAccess = {
  access: 'unavailable',
  canAsk: false,
  canManage: false,
};

/** Denied with no prompt left: only the system Settings can give access now (restricted is a device policy: no way). */
export function needsSettings(access: DeviceAccess): boolean {
  return access.access === 'denied' && !access.canAsk;
}

/** Whether the access lets the app read photos. */
export function canRead(access: DeviceAccess): boolean {
  return access.access === 'full' || access.access === 'limited';
}

/**
 * The source a demo shows: the device library only when the person wants it, the access allows reading and the first
 * page holds at least one item; the generated library otherwise.
 */
export function chooseSource(
  access: DeviceAccess,
  wantsDevice: boolean,
  firstPage: readonly unknown[] | null,
): PhotoSource {
  return wantsDevice &&
    canRead(access) &&
    firstPage !== null &&
    firstPage.length > 0
    ? 'device'
    : 'demo';
}

function accessFrom(
  api: PhotoLibraryApi,
  result: Awaited<ReturnType<PhotoLibraryApi['getAccess']>>,
): DeviceAccess {
  if (!result.ok) {
    return UNAVAILABLE;
  }
  let picker = false;
  try {
    picker = result.access === 'limited' && api.canPresentLimitedPicker();
  } catch {
    picker = false;
  }
  return {access: result.access, canAsk: result.canAsk, canManage: picker};
}

/** The current access; never shows anything. */
export async function readAccess(api: PhotoLibraryApi): Promise<DeviceAccess> {
  return accessFrom(api, await api.getAccess());
}

/** The system prompt when it can show (only ever from a person's tap), then the access. */
export async function askAccess(api: PhotoLibraryApi): Promise<DeviceAccess> {
  return accessFrom(api, await api.requestAccess());
}

/** The system's picker of which photos the app sees (limited access), then the access. */
export async function manageSelection(
  api: PhotoLibraryApi,
): Promise<DeviceAccess> {
  return accessFrom(api, await api.presentLimitedPicker());
}

export interface PagerOptions {
  readonly pageSize: number;
  readonly mediaTypes?: readonly PhotoMediaType[];
}

/** What the pager holds: the items loaded so far, newest first, and whether more pages exist. */
export interface PagerState {
  readonly assets: readonly PhotoAsset[];
  /** Whether the first page has answered (false again after a reset). */
  readonly loaded: boolean;
  readonly done: boolean;
}

/**
 * Newest-first pages over `listAssets`. One request at a time; `next()` appends the next page, `reload()` re-reads from
 * the newest as many items as are loaded (a change event), and a `stale-cursor` answer restarts from the newest once.
 * Each call bumps a generation, so an answer that arrives after a `reload` or `reset` is dropped.
 */
export class PhotoPager {
  private assets: PhotoAsset[] = [];
  private cursor: string | null = null;
  private loaded = false;
  private done = false;
  private busy: Promise<void> | null = null;
  private generation = 0;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly api: PhotoLibraryApi,
    private readonly options: PagerOptions,
  ) {}

  state(): PagerState {
    return {assets: this.assets, loaded: this.loaded, done: this.done};
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Forget everything (access lost, or the source switched away). */
  reset(): void {
    this.generation++;
    this.assets = [];
    this.cursor = null;
    this.loaded = false;
    this.done = false;
    this.busy = null;
    this.emit();
  }

  /** The next page (the first one when nothing is loaded). Resolves when it is in. */
  next(): Promise<void> {
    if (this.done) {
      return Promise.resolve();
    }
    if (this.busy) {
      return this.busy;
    }
    const request: Promise<void> = this.fetch(
      this.cursor,
      this.options.pageSize,
      false,
    ).finally(() => {
      if (this.busy === request) {
        this.busy = null;
      }
    });
    this.busy = request;
    return request;
  }

  /** Re-read from the newest, as many items as are loaded (at least one page): the grid keeps its place after a change. */
  reload(): Promise<void> {
    this.generation++;
    const request: Promise<void> = this.fetch(
      null,
      Math.max(this.options.pageSize, this.assets.length),
      true,
    ).finally(() => {
      if (this.busy === request) {
        this.busy = null;
      }
    });
    this.busy = request;
    return request;
  }

  private async fetch(
    cursor: string | null,
    pageSize: number,
    replace: boolean,
    restarted = false,
  ): Promise<void> {
    const generation = this.generation;
    const result = await this.api.listAssets({
      cursor,
      pageSize,
      ...(this.options.mediaTypes
        ? {mediaTypes: this.options.mediaTypes}
        : null),
    });
    if (generation !== this.generation) {
      return;
    }
    if (!result.ok) {
      if (result.reason === 'stale-cursor' && !restarted) {
        // The library changed under a position cursor: start again from the newest, keeping the count already shown.
        await this.fetch(
          null,
          Math.max(this.options.pageSize, this.assets.length),
          true,
          true,
        );
        return;
      }
      // Any other failure ends paging here; what is loaded stays.
      this.done = true;
      if (replace) {
        this.assets = [];
      }
      this.loaded = true;
      this.emit();
      return;
    }
    if (replace) {
      this.assets = [...result.assets];
    } else {
      const seen = new Set(this.assets.map(asset => asset.id));
      this.assets = [
        ...this.assets,
        ...result.assets.filter(asset => !seen.has(asset.id)),
      ];
    }
    this.cursor = result.nextCursor;
    this.done = result.nextCursor === null;
    this.loaded = true;
    this.emit();
  }

  private emit(): void {
    this.listeners.forEach(listener => listener());
  }
}

/** The longest side of the screen in pixels: the size a full-screen photo is exported at. */
export function screenPixels(): number {
  const {width, height} = Dimensions.get('window');
  return Math.round(Math.max(width, height) * PixelRatio.get());
}

/**
 * Who holds each exported file. The native side names a copy by its asset, size and format, so two holders of the same
 * photo at the same size (the Create sheet's large photo and the post it shares; a viewer page closed and opened again)
 * share one file: it is removed only when the last holder lets go, and a holder that gets a name whose removal is
 * already under way waits for it and writes the file again. One registry per file API (`exportRegistry`).
 */
export class ExportRegistry {
  private readonly holds = new Map<string, number>();
  private readonly removing = new Map<string, Promise<void>>();
  /** Removals counted as they start: `mark()` before an export, compared in `acquire` (a removal that ran meanwhile). */
  private epoch = 0;
  private readonly removedAt = new Map<string, number>();

  constructor(private readonly files: PhotoFilesApi) {}

  /** The removal count now: read before an export starts and passed to `acquire`. */
  mark(): number {
    return this.epoch;
  }

  /**
   * Takes a hold on `name`; false when its file may be gone — a removal of it is under way, or one started after `since`
   * (the export may have answered with a file that was then removed). The caller exports again; the hold stays.
   */
  async acquire(name: string, since: number = this.epoch): Promise<boolean> {
    this.holds.set(name, (this.holds.get(name) ?? 0) + 1);
    const pending = this.removing.get(name);
    if (pending) {
      await pending;
      return false;
    }
    return (this.removedAt.get(name) ?? 0) <= since;
  }

  /** Lets go of `name`; the last holder's release removes the file. */
  release(name: string): void {
    const left = (this.holds.get(name) ?? 0) - 1;
    if (left > 0) {
      this.holds.set(name, left);
      return;
    }
    this.holds.delete(name);
    const removal: Promise<void> = Promise.resolve()
      .then(async () => {
        // A holder that arrived in the meantime keeps the file.
        if (this.holds.has(name)) {
          return;
        }
        this.removedAt.set(name, ++this.epoch);
        try {
          await this.files.remove(name);
        } catch {
          // A copy that cannot be removed stays in the cache (its clear removes it).
        }
      })
      .finally(() => {
        if (this.removing.get(name) === removal) {
          this.removing.delete(name);
        }
      });
    this.removing.set(name, removal);
  }

  /** How many holders `name` has (tests). */
  holders(name: string): number {
    return this.holds.get(name) ?? 0;
  }
}

const registries = new WeakMap<PhotoFilesApi, ExportRegistry>();
/** The registry for a file API: one per app (the app's AstryxFiles), one per fake in tests. */
export function exportRegistry(files: PhotoFilesApi): ExportRegistry {
  let registry = registries.get(files);
  if (!registry) {
    registry = new ExportRegistry(files);
    registries.set(files, registry);
  }
  return registry;
}

/** One exported copy, held. */
export interface HeldExport {
  readonly id: string;
  readonly file: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

/** Exports `ids` and takes a hold on each written file (re-writing one whose removal was under way). Failed ids are left out. */
export async function exportHeld(
  api: PhotoLibraryApi,
  registry: ExportRegistry,
  ids: readonly string[],
  maxPixels: number,
): Promise<HeldExport[]> {
  if (ids.length === 0) {
    return [];
  }
  const since = registry.mark();
  const result = await api.exportAssets(ids, {maxPixels});
  const held: HeldExport[] = [];
  for (const file of result.files ?? []) {
    if (await registry.acquire(file.name, since)) {
      held.push({
        id: file.id,
        file: file.file,
        name: file.name,
        width: file.width,
        height: file.height,
      });
      continue;
    }
    const again = (await api.exportAssets([file.id], {maxPixels})).files?.[0];
    if (!again) {
      registry.release(file.name);
      continue;
    }
    if (again.name !== file.name) {
      registry.release(file.name);
      await registry.acquire(again.name);
    }
    held.push({
      id: again.id,
      file: again.file,
      name: again.name,
      width: again.width,
      height: again.height,
    });
  }
  return held;
}

/**
 * The copy one view shows: `show(id)` exports it and lets go of the copy shown before; `release()` lets go of the last
 * one and of any copy that arrives later.
 */
export class ExportedFiles {
  private current: string | null = null;
  private request = 0;
  private released = false;
  private readonly registry: ExportRegistry;

  constructor(
    private readonly api: PhotoLibraryApi,
    files: PhotoFilesApi,
  ) {
    this.registry = exportRegistry(files);
  }

  /** The file URI of `id` at most `maxPixels` on its longest side, or null when it could not be written (or was superseded). */
  async show(id: string, maxPixels: number): Promise<string | null> {
    const request = ++this.request;
    this.drop();
    const [file] = await exportHeld(this.api, this.registry, [id], maxPixels);
    if (!file) {
      return null;
    }
    if (this.released || request !== this.request) {
      this.registry.release(file.name);
      return null;
    }
    this.current = file.name;
    return file.file;
  }

  release(): void {
    this.released = true;
    this.request++;
    this.drop();
  }

  private drop(): void {
    if (this.current === null) {
      return;
    }
    this.registry.release(this.current);
    this.current = null;
  }
}

/**
 * A viewer's full-size copies: one export per asset (kept while it stays near the page in view), `keep(ids)` lets go
 * of every other asset's copy, `releaseAll()` (the viewer closes) of all of them, also of any that finish later.
 */
export class ExportWindow {
  private readonly entries = new Map<
    string,
    {promise: Promise<string | null>; name: string | null}
  >();
  private generation = 0;
  private readonly registry: ExportRegistry;

  constructor(
    private readonly api: PhotoLibraryApi,
    files: PhotoFilesApi,
    private readonly maxPixels: number,
  ) {
    this.registry = exportRegistry(files);
  }

  /** The file URI of `id`'s copy (exported once), or null when it could not be written or was let go meanwhile. */
  request(id: string): Promise<string | null> {
    const existing = this.entries.get(id);
    if (existing) {
      return existing.promise;
    }
    const generation = this.generation;
    const entry: {promise: Promise<string | null>; name: string | null} = {
      promise: Promise.resolve(null),
      name: null,
    };
    entry.promise = exportHeld(
      this.api,
      this.registry,
      [id],
      this.maxPixels,
    ).then(([file]) => {
      if (!file) {
        return null;
      }
      if (generation !== this.generation || this.entries.get(id) !== entry) {
        this.registry.release(file.name);
        return null;
      }
      entry.name = file.name;
      return file.file;
    });
    this.entries.set(id, entry);
    return entry.promise;
  }

  /** Lets go of the copies of every asset not in `ids`. */
  keep(ids: readonly string[]): void {
    const wanted = new Set(ids);
    for (const [id, entry] of [...this.entries]) {
      if (wanted.has(id)) {
        continue;
      }
      this.entries.delete(id);
      if (entry.name !== null) {
        this.registry.release(entry.name);
      }
    }
  }

  /** Lets go of every copy, and of any export still running when it finishes. */
  releaseAll(): void {
    this.generation++;
    this.keep([]);
  }
}

/** Writes each asset as a held file (a post keeps its pictures for the session); `releaseAll` lets go of them. */
export function exportMany(
  api: PhotoLibraryApi,
  files: PhotoFilesApi,
  ids: readonly string[],
  maxPixels: number,
): Promise<HeldExport[]> {
  return exportHeld(api, exportRegistry(files), ids, maxPixels);
}

/** Lets go of held files (each is removed once nothing else holds it). */
export function releaseAll(
  files: PhotoFilesApi,
  names: readonly string[],
): void {
  const registry = exportRegistry(files);
  for (const name of names) {
    registry.release(name);
  }
}

/** The app's library and file API (tests pass fakes to the hooks instead). */
export const DEVICE_PHOTOS: {api: PhotoLibraryApi; files: PhotoFilesApi} = {
  api: AstryxPhotoLibrary,
  files: AstryxFiles,
};

export interface DevicePhotos {
  readonly access: DeviceAccess;
  readonly source: PhotoSource;
  /** The device items loaded so far (empty on the generated source). */
  readonly assets: readonly PhotoAsset[];
  /** Whether more device pages exist. */
  readonly hasMore: boolean;
  /** Load the next page (a list's end reached). */
  readonly loadMore: () => void;
  /** Ask for access (a tap): the system prompt, then the device library when allowed. */
  readonly ask: () => Promise<void>;
  /** Limited access: the system's picker of which photos the app sees. */
  readonly manage: () => Promise<void>;
  /** Denied with no prompt left: the system Settings (the access is read again on return). */
  readonly openSettings: () => void;
  /** The person's choice between their photos and the generated library (default: their photos when allowed). */
  readonly wantsDevice: boolean;
  readonly setWantsDevice: (wants: boolean) => void;
}

/**
 * The device library for a demo screen: reads the access on mount (never asks), loads the first page when it can read,
 * follows change events (re-reading the access and the loaded pages) and answers which source to show.
 */
export function useDevicePhotos(
  options: PagerOptions,
  deps: {api: PhotoLibraryApi; files: PhotoFilesApi} = DEVICE_PHOTOS,
): DevicePhotos {
  const {api} = deps;
  const {pageSize} = options;
  const mediaKey = options.mediaTypes?.join(',') ?? '';
  const pager = useMemo(
    () =>
      new PhotoPager(api, {
        pageSize,
        ...(mediaKey
          ? {mediaTypes: mediaKey.split(',') as PhotoMediaType[]}
          : null),
      }),
    [api, pageSize, mediaKey],
  );
  const [access, setAccess] = useState<DeviceAccess>(UNAVAILABLE);
  const [page, setPage] = useState<PagerState>(() => pager.state());
  const [wantsDevice, setWantsDevice] = useState(true);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    const unsubscribe = pager.subscribe(() => {
      if (alive.current) {
        setPage(pager.state());
      }
    });
    return () => {
      alive.current = false;
      unsubscribe();
    };
  }, [pager]);

  const apply = useCallback(
    (next: DeviceAccess) => {
      if (!alive.current) {
        return;
      }
      setAccess(next);
      if (!canRead(next)) {
        pager.reset();
        return;
      }
      if (pager.state().loaded) {
        void pager.reload();
      } else {
        void pager.next();
      }
    },
    [pager],
  );

  useEffect(() => {
    void readAccess(api).then(apply);
    let subscription: {remove(): void} | null = null;
    try {
      subscription = api.addChangeListener(() => {
        void readAccess(api).then(apply);
      });
    } catch {
      subscription = null;
    }
    // Access changed in Settings while the app was away: read it again on return.
    const foreground = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void readAccess(api).then(apply);
      }
    });
    return () => {
      subscription?.remove();
      foreground.remove();
    };
  }, [api, apply]);

  const loadMore = useCallback(() => {
    if (canRead(access)) {
      void pager.next();
    }
  }, [pager, access]);
  const ask = useCallback(async () => {
    setWantsDevice(true);
    apply(await askAccess(api));
  }, [api, apply]);
  const manage = useCallback(async () => {
    apply(await manageSelection(api));
  }, [api, apply]);

  const openSettings = useCallback(() => {
    setWantsDevice(true);
    void Linking.openSettings();
  }, []);

  const source = chooseSource(
    access,
    wantsDevice,
    page.loaded ? page.assets : null,
  );
  return {
    access,
    source,
    assets: source === 'device' ? page.assets : [],
    hasMore: !page.done,
    loadMore,
    ask,
    manage,
    openSettings,
    wantsDevice,
    setWantsDevice,
  };
}

/**
 * One asset's full-size copy for as long as the calling view shows it: exported at the screen's pixel size, removed when
 * the id changes or the view unmounts. Null until written (the view shows the native thumbnail meanwhile).
 */
export function useExportedPhoto(
  assetId: string | null,
  deps: {api: PhotoLibraryApi; files: PhotoFilesApi} = DEVICE_PHOTOS,
): string | null {
  const {api, files} = deps;
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    setUri(null);
    if (assetId === null) {
      return;
    }
    const exported = new ExportedFiles(api, files);
    let current = true;
    void exported.show(assetId, screenPixels()).then(file => {
      if (current) {
        setUri(file);
      }
    });
    return () => {
      current = false;
      exported.release();
    };
  }, [assetId, api, files]);
  return uri;
}
