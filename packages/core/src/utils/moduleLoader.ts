// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file moduleLoader.ts
 * @input A function that imports a module on demand
 * @output Exports `createModuleLoader`: one shared load of that module, the
 *   module once it has loaded, a subscription to its load, and a load that
 *   reports a failure instead of throwing; and `useLoadedModule`, which
 *   renders the module once its load lands
 * @position Internal utility. A component that loads a module before it is
 *   needed renders the loaded module directly, with no suspended render, so
 *   React does not hold back what it shows.
 */

import {useEffect, useState} from 'react';

/** One module, loaded once on demand. Internal. */
export interface ModuleLoader<T> {
  /**
   * Loads the module, or returns the load already running or done. A failed
   * load is not kept: the next call asks the module loader again (a loader
   * that retries then loads it; a browser does not fetch a native module again
   * once its import failed).
   */
  load(): Promise<T>;
  /** The module once it has loaded, else null. */
  loaded(): T | null;
  /**
   * Calls `listener` each time a load completes, until the returned function
   * removes it. A host that renders the loaded module subscribes with this.
   */
  subscribe(listener: () => void): () => void;
  /**
   * Loads the module and resolves whether it loaded. A failure calls the
   * loader's `onLoadFailure` and resolves false; it is not kept, as `load`
   * says.
   */
  tryLoad(): Promise<boolean>;
}

interface ModuleLoaderOptions {
  /** Called when a `tryLoad` fails, for example to warn once. */
  onLoadFailure?: () => void;
}

export function createModuleLoader<T>(
  importModule: () => Promise<T>,
  {onLoadFailure}: ModuleLoaderOptions = {},
): ModuleLoader<T> {
  let module: T | null = null;
  let pending: Promise<T> | null = null;
  const listeners = new Set<() => void>();
  const load = async (): Promise<T> => {
    pending ??= importModule().then(
      loadedModule => {
        module = loadedModule;
        return loadedModule;
      },
      (error: unknown) => {
        pending = null;
        throw error;
      },
    );
    return pending;
  };
  return {
    load,
    loaded: () => module,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async tryLoad() {
      try {
        await load();
      } catch {
        onLoadFailure?.();
        return false;
      }
      for (const listener of listeners) {
        listener();
      }
      return true;
    },
  };
}

/**
 * The module `loader` holds, or null until it has loaded. While `start` is
 * given and the module is not loaded, the component starts the load with it
 * and renders the module when the load lands. A failed load leaves null, and
 * a later render with `start` tries again.
 */
export function useLoadedModule<T>(
  loader: ModuleLoader<T>,
  start: (() => Promise<T>) | null,
): T | null {
  const [module, setModule] = useState<T | null>(() => loader.loaded());
  // Syncs with the module loader: renders the module once its load lands.
  useEffect(() => {
    if (start == null || module != null) {
      return;
    }
    let isCurrent = true;
    start().then(
      loaded => {
        if (isCurrent) {
          setModule(() => loaded);
        }
      },
      () => {},
    );
    return () => {
      isCurrent = false;
    };
  }, [start, module]);
  return module;
}
