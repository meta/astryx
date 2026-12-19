// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useCallback, use, type ComponentType} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {dataAttr} from '../naming';
import {ToastContext, type ToastContextValue} from './ToastContext';
import type {ToastViewport as ToastViewportComponent} from './ToastViewport';
import {
  createToastQueue,
  findToastNamesake,
  readToastHost,
  subscribeToToastHost,
  ToastQueueConnector,
  type ToastHostProps,
  type ToastQueue,
} from '../Layer/toastHost';
import {ThemeSourceContext} from '../theme/useTheme';
import {createSharedContext} from '../utils/sharedContext';
import {warnOnce} from '../utils/devWarning';
import {createModuleLoader} from '../utils/moduleLoader';
import {
  clearPlainToasts,
  hidePlainToast,
  showPlainToasts,
} from './toastPlainFallback';
import type {
  ToastOptions,
  ToastDismissFn,
  ShowToastFn,
  ToastEntry,
} from './types';
import {sharedForReact} from '../utils/sharedForReact';
import {sharedSequence} from '../utils/sharedRealm';

/**
 * The same registered context that `Theme` declares. It keeps `theme/Theme`
 * and its rule generator out of this module. The shared-identity check fails
 * when the name, version or helper differs from `Theme.tsx`. Keep the default
 * the same.
 */
const ThemeNestingContext = createSharedContext(
  'ThemeNestingContext',
  1,
  false,
);

// One fallback viewport per React for every copy of Core, so toasts from a
// swizzled copy and from the package show in one stack. It holds a React
// root, so a second React keeps its own.
// A copy of Core that predates the deferred viewport renders its viewport at
// once and never sets `queue`, so the two optional fields stay optional.
const fallback: {
  context: ToastContextValue | null;
  root: Root | null;
  queue?: ToastQueue;
  isRendered?: boolean;
} = sharedForReact('toast/use-toast/fallback', 1, () => ({
  context: null as ToastContextValue | null,
  root: null as Root | null,
}));

async function importViewport(): Promise<{
  ToastViewport: typeof ToastViewportComponent;
}> {
  return import('./ToastViewport');
}

// The viewport load's state, one per React for every copy of Core. It holds
// the waiting toasts with their contexts, the retry state, and the watch for
// a viewport that another load registers.
const viewportLoad = sharedForReact('toast/use-toast/viewport-load', 1, () => ({
  waiting: new Map<string, {entry: ToastEntry; context: ToastContextValue}>(),
  retryTimer: null as ReturnType<typeof setTimeout> | null,
  retryIndex: 0,
  isWaitingForOnline: false,
  stopWatchingHost: null as (() => void) | null,
}));
const waitingForViewport = viewportLoad.waiting;

// The viewport, its cards and the swipe load with the first toast or once the
// page is idle, not with the page: the viewport shows nothing until a toast
// comes. A toast waits in its queue until the viewport connects. A failed
// load is not kept: the next toast, a later try, or the network coming back
// asks again. A bundler that loads chunks by script tag fetches the chunk
// again, and so does a newer browser for a native module. An older browser
// keeps a native module whose download failed until the page reloads. Until
// the viewport loads, the waiting toasts show as plain text.
const viewportModule = createModuleLoader(importViewport, {
  onLoadFailure: () =>
    warnOnce(
      'useToast:viewport-load-failed',
      'useToast',
      'The toast viewport did not load. Toasts show as plain text until it loads.',
    ),
});

function renderFallbackViewport(
  ToastViewport: ComponentType<ToastHostProps>,
): void {
  const {root, queue} = fallback;
  if (root == null || queue == null || fallback.isRendered === true) {
    return;
  }
  fallback.isRendered = true;
  // This root sits inside the app, so a <Theme> in toast content is nested:
  // it themes its own subtree and leaves the app's <html> sync alone.
  root.render(
    <ThemeNestingContext value={true}>
      <ToastViewport>
        <ToastQueueConnector queue={queue} />
      </ToastViewport>
    </ThemeNestingContext>,
  );
}

// A page that imports useToast loads the viewport once it has loaded and the
// browser is idle, so a first toast usually shows at once. A failed preload
// is silent: the first toast asks again.
function preloadViewportWhenIdle(): void {
  if (typeof window === 'undefined') {
    return;
  }
  const preload = () => {
    viewportModule.load().catch(() => {});
  };
  const whenIdle = () => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(preload, {timeout: 5000});
    } else {
      window.setTimeout(preload, 1);
    }
  };
  if (document.readyState === 'complete') {
    whenIdle();
  } else {
    window.addEventListener('load', whenIdle, {once: true});
  }
}
preloadViewportWhenIdle();

/** The waits before the next tries, after a failed load, in ms. */
const RETRY_DELAYS_MS: ReadonlyArray<number> = [1000, 4000];

// Tries again after a failed load: after each wait in RETRY_DELAYS_MS, then
// when the network comes back. A toast in between tries at once.
function retryViewportLater(): void {
  if (viewportLoad.retryTimer != null || typeof window === 'undefined') {
    return;
  }
  const delay = RETRY_DELAYS_MS[viewportLoad.retryIndex];
  if (delay != null) {
    viewportLoad.retryIndex += 1;
    viewportLoad.retryTimer = setTimeout(() => {
      viewportLoad.retryTimer = null;
      requestViewport();
    }, delay);
    return;
  }
  if (!viewportLoad.isWaitingForOnline) {
    viewportLoad.isWaitingForOnline = true;
    window.addEventListener(
      'online',
      () => {
        viewportLoad.isWaitingForOnline = false;
        viewportLoad.retryIndex = 0;
        requestViewport();
      },
      {once: true},
    );
  }
}

/**
 * Test-only: forget this React's viewport load, as on a fresh page. It stops
 * the next try and the watch for a registered viewport.
 */
export function __resetViewportLoadForTest(): void {
  if (viewportLoad.retryTimer != null) {
    clearTimeout(viewportLoad.retryTimer);
  }
  viewportLoad.retryTimer = null;
  viewportLoad.retryIndex = 0;
  viewportLoad.isWaitingForOnline = false;
  viewportLoad.stopWatchingHost?.();
  viewportLoad.stopWatchingHost = null;
  waitingForViewport.clear();
}

/** Shows the waiting toasts as cards in `viewport`, in place of plain text. */
function showInViewport(viewport: ComponentType<ToastHostProps>): void {
  viewportLoad.stopWatchingHost?.();
  viewportLoad.stopWatchingHost = null;
  waitingForViewport.clear();
  clearPlainToasts();
  renderFallbackViewport(viewport);
}

/** Loads the viewport for a toast; LayerProvider's outlet shows it once loaded. */
function requestViewport(): void {
  void viewportModule.tryLoad().then(isLoaded => {
    const loaded = viewportModule.loaded();
    // Any copy of Core on this React, a released one too, registers its
    // viewport as it loads, and that viewport serves this React's queues. So
    // a copy whose own chunk failed still shows its toasts as cards.
    const viewport =
      isLoaded && loaded != null ? loaded.ToastViewport : readToastHost();
    if (viewport != null) {
      showInViewport(viewport);
      return;
    }
    // Until the viewport loads, each waiting toast shows as plain text, so
    // no toast is silent.
    showPlainToasts(
      [...waitingForViewport.values()].map(({entry}) => entry),
      id => {
        waitingForViewport.get(id)?.context.removeToast(id, 'auto');
        waitingForViewport.delete(id);
      },
    );
    // The idle preload or another copy of Core can register a viewport
    // before the next try. The plain text goes as that viewport arrives.
    viewportLoad.stopWatchingHost ??= subscribeToToastHost(() => {
      const host = readToastHost();
      if (host != null) {
        showInViewport(host);
      }
    });
    retryViewportLater();
  });
}

const ROOT_THEME_ATTRS = ['data-theme', dataAttr('theme')] as const;

// The fallback container is a separate tree with no ThemeContext. A toast
// shown from inside a Theme draws under that Theme (CallerTheme). For other
// toasts, this copies the theme attributes of <html> to the container, so the
// theme's scoped CSS reaches them. The container lives as long as the app, so
// the observer stays connected.
function syncRootThemeAttrs(container: HTMLElement): void {
  const sync = () => {
    let mirroredMode: string | null = null;
    for (const attr of ROOT_THEME_ATTRS) {
      const value = document.documentElement.getAttribute(attr);
      if (value == null) {
        container.removeAttribute(attr);
      } else {
        container.setAttribute(attr, value);
        if (attr === 'data-theme') {
          mirroredMode = value;
        }
      }
    }
    // Pages whose built theme CSS pins color-scheme unconditionally (#3658)
    // would otherwise resolve light-dark() tokens by OS preference while the
    // mirrored mode above follows the app theme; the inline style wins over
    // that CSS.
    if (mirroredMode === 'light' || mirroredMode === 'dark') {
      container.style.colorScheme = mirroredMode;
    } else {
      container.style.removeProperty('color-scheme');
    }
  };
  sync();
  const observer = new MutationObserver(sync);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [...ROOT_THEME_ATTRS],
  });
}

function getFallbackContext(): ToastContextValue {
  if (fallback.context) {
    return fallback.context;
  }

  if (typeof document === 'undefined') {
    throw new Error(
      'useToast: Cannot create fallback viewport during SSR. ' +
        'Wrap your app with <LayerProvider>.',
    );
  }

  warnOnce(
    'toast-fallback-viewport',
    'useToast',
    'No LayerProvider found. Using fallback viewport. ' +
      'Wrap your app with <LayerProvider> for full control.',
  );

  const container = document.createElement('div');
  container.setAttribute('data-astryx-toast-fallback', '');
  document.body.appendChild(container);
  syncRootThemeAttrs(container);

  // Toasts wait in the queue until the fallback viewport's context connects.
  const queue = createToastQueue();
  fallback.root = createRoot(container);
  fallback.queue = queue;

  fallback.context = queue.context;
  return queue.context;
}

// One sequence for every copy of Core: toasts from a swizzled copy share the
// package's queue, so their ids must not repeat.
const nextToastId = sharedSequence('toast/use-toast/toast-id', 1);
function generateToastId(): string {
  return `astryx-toast-${nextToastId()}`;
}

/**
 * Hook to show toast notifications.
 *
 * Returns an imperative function that shows a toast and returns a dismiss function.
 * Works with or without a provider — falls back to a self-mounting viewport.
 *
 * @example
 * ```
 * function SaveButton() {
 *   const toast = useToast();
 *   const handleSave = async () => {
 *     try {
 *       await saveData();
 *       toast({ body: 'Saved successfully' });
 *     } catch {
 *       toast({ body: 'Failed to save', type: 'error' });
 *     }
 *   };
 *   return <Button label="Save" onClick={handleSave} />;
 * }
 * ```
 */
export function useToast(): ShowToastFn {
  const contextFromProvider = use(ToastContext);
  // The fallback viewport renders outside this tree, and a host page can
  // rewrite `<html>`. So the toast takes its caller's Theme.
  const callerTheme = use(ThemeSourceContext);

  const showToast = useCallback(
    (options: ToastOptions): ToastDismissFn => {
      const ctx = contextFromProvider ?? getFallbackContext();
      const id = generateToastId();
      const entry: ToastEntry = {
        id,
        options,
        createdAt: Date.now(),
        ...(contextFromProvider == null && callerTheme != null
          ? {callerTheme}
          : null),
      };
      ctx.addToast(entry);
      if (viewportModule.loaded() == null && readToastHost() == null) {
        // A waiting toast meets a namesake as its queue does: an ignored one
        // never waits, and an overwrite takes the old one's place.
        const held = [...waitingForViewport.values()]
          .filter(waiting => waiting.context === ctx)
          .map(waiting => waiting.entry);
        const {namesake, isDropped} = findToastNamesake(held, entry);
        if (namesake != null && !isDropped) {
          waitingForViewport.delete(namesake.id);
          hidePlainToast(namesake.id);
        }
        if (!isDropped) {
          waitingForViewport.set(id, {entry, context: ctx});
        }
      }
      requestViewport();
      return () => {
        waitingForViewport.delete(id);
        hidePlainToast(id);
        ctx.removeToast(id, 'manual');
      };
    },
    [contextFromProvider, callerTheme],
  );

  return showToast;
}
