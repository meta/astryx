// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useCallback, use} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {dataAttr} from '../naming';
import {ToastContext, type ToastContextValue} from './ToastContext';
import type {ToastViewport as ToastViewportComponent} from './ToastViewport';
import {
  createToastQueue,
  ToastQueueConnector,
  type ToastQueue,
} from '../Layer/toastHost';
import {ThemeNestingContext} from '../theme/Theme';
import {ThemeSourceContext} from '../theme/useTheme';
import {devWarn, warnOnce} from '../utils/devWarning';
import {createModuleLoader} from '../utils/moduleLoader';
import {failedModuleUrl, retryUrl, RETRY_DELAYS_MS} from './toastViewportRetry';
import type {
  ToastOptions,
  ToastDismissFn,
  ShowToastFn,
  ToastEntry,
} from './types';
import {sharedForReact} from '../utils/sharedForReact';
import {sharedSequence} from '../utils/sharedRealm';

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

interface ToastViewportModule {
  ToastViewport: typeof ToastViewportComponent;
}

let loadAttempt = 0;
let failedViewportUrl: string | null = null;

// After a failed native module load the browser keeps the failure for that
// URL, so a retry asks for the URL that failed with a new query, when the
// engine names it. A bundler that loads chunks by script tag fetches the
// chunk again on a plain retry.
async function importViewport(): Promise<ToastViewportModule> {
  loadAttempt += 1;
  try {
    if (failedViewportUrl == null) {
      return await import('./ToastViewport');
    }
    const retrySpecifier = retryUrl(failedViewportUrl, loadAttempt);
    return (await import(
      /* @vite-ignore */ /* webpackIgnore: true */ /* turbopackIgnore: true */ retrySpecifier
    )) as ToastViewportModule;
  } catch (error) {
    failedViewportUrl = failedModuleUrl(error) ?? failedViewportUrl;
    throw error;
  }
}

// The viewport, its cards and the swipe load with the first toast or once the
// page is idle, not with the page: the viewport shows nothing until a toast
// comes. A toast waits in its queue until the viewport connects. A failed
// load is not kept: the next toast, a later try, or the network coming back
// asks again.
const viewportModule = createModuleLoader(importViewport, {
  onLoadFailure: () =>
    devWarn(
      'useToast',
      `The toast viewport did not load (try ${loadAttempt}). Toasts wait and show once it loads.`,
    ),
});

function renderFallbackViewport(
  ToastViewport: typeof ToastViewportComponent,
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

let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryIndex = 0;
let isWaitingForOnline = false;

// Tries again after a failed load: after each wait in RETRY_DELAYS_MS, then
// when the network comes back. A toast in between tries at once.
function retryViewportLater(): void {
  if (retryTimer != null || typeof window === 'undefined') {
    return;
  }
  const delay = RETRY_DELAYS_MS[retryIndex];
  if (delay != null) {
    retryIndex += 1;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      requestViewport();
    }, delay);
    return;
  }
  if (!isWaitingForOnline) {
    isWaitingForOnline = true;
    window.addEventListener(
      'online',
      () => {
        isWaitingForOnline = false;
        retryIndex = 0;
        requestViewport();
      },
      {once: true},
    );
  }
}

/** Loads the viewport for a toast; LayerProvider's outlet shows it once loaded. */
function requestViewport(): void {
  void viewportModule.tryLoad().then(isLoaded => {
    const loaded = viewportModule.loaded();
    if (isLoaded && loaded != null) {
      renderFallbackViewport(loaded.ToastViewport);
      return;
    }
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
      requestViewport();
      return () => ctx.removeToast(id, 'manual');
    },
    [contextFromProvider, callerTheme],
  );

  return showToast;
}
