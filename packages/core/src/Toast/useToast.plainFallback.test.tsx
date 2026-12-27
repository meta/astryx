// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useToast.plainFallback.test.tsx
 * @input useToast under LayerProvider, with the ToastViewport module failing
 *   to load every time, as a native module does after its download failed
 * @output Proves no toast is silent: each waiting toast's body shows as plain
 *   text with no live role and is announced once through the shared
 *   announcer (an error assertively), or inside an open modal through the
 *   modal's own region; a dismiss removes it, and a toast the fallback
 *   announced is not announced again when the viewport loads
 * @position Unit tests for useToast.tsx and toastPlainFallback.tsx. Each test
 *   reloads the modules, so the loader and the plain toasts are fresh.
 */

import type {ReactNode} from 'react';
import {act, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type * as UseToastModuleType from './useToast';

await import('../Layer/LayerProvider');
await import('./useToast');
await import('./ToastViewport');

type UseToastModule = typeof UseToastModuleType;

const copies: UseToastModule[] = [];

/** Loads a copy of useToast, which the test's end resets. */
async function loadCopy(): Promise<UseToastModule> {
  const copy = await import('./useToast');
  copies.push(copy);
  return copy;
}

beforeEach(async () => {
  vi.resetModules();
  document.body.innerHTML = '';
  const {__resetToastHostForTest} = await import('../Layer/toastHost');
  __resetToastHostForTest();
  // Forget the viewport an earlier test loaded, as a fresh page would.
  const {sharedKey} = await import('../utils/sharedRealm');
  Reflect.deleteProperty(
    globalThis,
    sharedKey('react/toast/use-toast/viewport-load', 1),
  );
});

afterEach(async () => {
  vi.doUnmock('./ToastViewport');
  // Stop the test's next try and its watch for a registered viewport.
  for (const copy of copies.splice(0)) {
    copy.__resetViewportLoadForTest();
  }
  vi.restoreAllMocks();
  const {__resetLiveRegionsForTest} = await import('../hooks/useAnnounce');
  __resetLiveRegionsForTest();
});

const LIVE = '[aria-live], [role="status"], [role="alert"]';

// Every live element whose text includes `text` right now.
function liveRegionsWith(text: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(LIVE)].filter(region =>
    region.textContent?.includes(text),
  );
}

async function renderApp(children?: ReactNode) {
  const {LayerProvider} = await import('../Layer/LayerProvider');
  const {useToast} = await loadCopy();
  let show: ReturnType<typeof useToast> | null = null;
  function App() {
    show = useToast();
    return <span>App</span>;
  }
  render(
    <LayerProvider>
      <App />
      {children}
    </LayerProvider>,
  );
  return (options: Parameters<ReturnType<typeof useToast>>[0]) => {
    let dismiss: (() => void) | undefined;
    act(() => {
      dismiss = show?.(options);
    });
    return () => {
      act(() => {
        dismiss?.();
      });
    };
  };
}

/** How many times a live region's text came to include `text`. */
function countAnnouncements(text: string): {count: number} {
  const counter = {count: 0};
  const holding = new Set<Element>();
  const observer = new MutationObserver(() => {
    for (const region of document.querySelectorAll(LIVE)) {
      const has = region.textContent?.includes(text) === true;
      if (has && !holding.has(region)) {
        holding.add(region);
        counter.count += 1;
      } else if (!has) {
        holding.delete(region);
      }
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  return counter;
}

/** The live regions that held `text` at some point during the test. */
function watchAnnouncements(text: string): Set<Element> {
  const regions = new Set<Element>();
  const observer = new MutationObserver(() => {
    for (const region of document.querySelectorAll(LIVE)) {
      if (region.textContent?.includes(text)) {
        regions.add(region);
      }
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  return regions;
}

describe('useToast plain fallback', () => {
  it('announces a toast once when the viewport loads after the plain fallback showed it', async () => {
    let failures = 2;
    vi.doMock('./ToastViewport', async importOriginal => {
      if (failures > 0) {
        failures -= 1;
        throw new Error('Failed to fetch dynamically imported module');
      }
      return importOriginal();
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const regions = watchAnnouncements('Saved once');
    const showToast = await renderApp();
    await waitFor(() => {
      expect(failures).toBe(1);
    });
    showToast({body: 'Saved once', isAutoHide: false});
    await screen.findByText('Saved once');
    showToast({body: 'Second', isAutoHide: false});
    await waitFor(() => {
      expect(
        screen.getByText('Saved once').closest('[data-toast-id]'),
      ).not.toBeNull();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 300));
    });
    expect(regions.size).toBe(1);
  });

  it('shows a waiting toast as plain text with no live role, announces it once through the shared announcer, an error assertively, and a dismiss removes it', async () => {
    vi.doMock('./ToastViewport', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const showToast = await renderApp();
    const announcements = countAnnouncements('Saved');
    const dismiss = showToast({body: 'Saved', isAutoHide: false});
    const text = await screen.findByText('Saved', {selector: 'div'});
    expect(text.closest(LIVE)).toBeNull();
    await waitFor(() => {
      expect(liveRegionsWith('Saved')).toHaveLength(1);
    });
    expect(liveRegionsWith('Saved')[0]).toHaveAttribute(
      'data-astryx-live-region',
      'polite',
    );
    showToast({body: 'Upload failed', type: 'error'});
    const error = await screen.findByText('Upload failed', {selector: 'div'});
    expect(error.closest(LIVE)).toBeNull();
    await waitFor(() => {
      expect(liveRegionsWith('Upload failed')).toHaveLength(1);
    });
    expect(liveRegionsWith('Upload failed')[0]).toHaveAttribute(
      'data-astryx-live-region',
      'assertive',
    );
    expect(announcements.count).toBe(1);
    dismiss();
    await waitFor(() => {
      expect(screen.queryByText('Saved', {selector: 'div'})).toBeNull();
    });
  });

  it("shows a waiting toast inside an open modal and announces it once through the modal's own region", async () => {
    vi.doMock('./ToastViewport', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    HTMLDialogElement.prototype.showModal = vi.fn(function (
      this: HTMLDialogElement,
    ) {
      this.setAttribute('open', '');
    });
    HTMLDialogElement.prototype.close = vi.fn(function (
      this: HTMLDialogElement,
    ) {
      this.removeAttribute('open');
    });
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      return selector === ':modal'
        ? this instanceof HTMLDialogElement && this.open
        : matches.call(this, selector);
    });
    const {Dialog} = await import('../Dialog/Dialog');
    const showToast = await renderApp(
      <Dialog isOpen onOpenChange={() => {}} aria-label="Edit">
        <span>Edit form</span>
      </Dialog>,
    );
    const dialog = await screen.findByRole('dialog', {name: 'Edit'});
    const announcements = countAnnouncements('Saved in dialog');
    showToast({body: 'Saved in dialog', isAutoHide: false});
    const text = await screen.findByText('Saved in dialog', {selector: 'div'});
    expect(dialog.contains(text)).toBe(true);
    expect(text.closest(LIVE)).toBeNull();
    await waitFor(() => {
      expect(liveRegionsWith('Saved in dialog')).toHaveLength(1);
    });
    const [region] = liveRegionsWith('Saved in dialog');
    expect(dialog.contains(region)).toBe(true);
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
    });
    expect(announcements.count).toBe(1);
  });

  it('shows a plain toast only while its queue holds it: an ignored namesake never shows, and an overwrite replaces the old one', async () => {
    vi.doMock('./ToastViewport', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const showToast = await renderApp();
    const ignore = '[data-astryx-live-region], script, style';
    showToast({body: 'First save', uniqueID: 'save', isAutoHide: false});
    await screen.findByText('First save', {ignore});
    showToast({
      body: 'Ignored save',
      uniqueID: 'save',
      collisionBehavior: 'ignore',
      isAutoHide: false,
    });
    showToast({body: 'Latest save', uniqueID: 'save', isAutoHide: false});
    await screen.findByText('Latest save', {ignore});
    expect(screen.queryByText('First save', {ignore})).toBeNull();
    expect(screen.queryByText('Ignored save', {ignore})).toBeNull();
  });

  it('hides an auto-hiding plain toast after its duration and reports onHide auto', async () => {
    vi.doMock('./ToastViewport', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const showToast = await renderApp();
    const onHide = vi.fn();
    const ignore = '[data-astryx-live-region], script, style';
    showToast({body: 'Copied', autoHideDuration: 50, onHide});
    expect(await screen.findByText('Copied', {ignore})).toBeInTheDocument();
    await waitFor(() => {
      expect(onHide).toHaveBeenCalledWith('auto');
    });
    expect(screen.queryByText('Copied', {ignore})).toBeNull();
  });
});
