// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useToast.deferredViewport.test.tsx
 * @input useToast under LayerProvider, with the ToastViewport module loaded
 *   through useToast's own loader and, in one test, failing to load twice
 * @output Proves the viewport loads once the page is idle with no toast, and
 *   that no toast is lost when its load fails: a toast waits in the queue as
 *   plain text, the next toast asks for the viewport again, and both show as
 *   cards.
 * @position Unit tests for useToast.tsx's deferred viewport. Each test
 *   reloads the modules, so the loader and the registered viewport are fresh.
 */

import {act, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type * as UseToastModuleType from './useToast';

// The modules load once while the file is collected, so a cold transform
// never runs inside a timed test.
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
});

async function renderApp() {
  const {LayerProvider} = await import('../Layer/LayerProvider');
  const {useToast} = await loadCopy();
  let show: ReturnType<typeof useToast> | null = null;
  function App() {
    show = useToast();
    return <p>App</p>;
  }
  render(
    <LayerProvider>
      <App />
    </LayerProvider>,
  );
  return {
    showToast: (body: string) => {
      act(() => {
        show?.({body, isAutoHide: false});
      });
    },
  };
}

describe('useToast deferred viewport', () => {
  it('loads the viewport once the page is idle, before any toast', async () => {
    await renderApp();
    expect(screen.getByText('App')).toBeInTheDocument();
    await waitFor(() => {
      expect(document.querySelector('[popover="manual"]')).not.toBeNull();
    });
  });

  it('shows a first toast without a LayerProvider once the fallback viewport loads', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const {useToast} = await loadCopy();
    let show: ReturnType<typeof useToast> | null = null;
    function App() {
      show = useToast();
      return <p>Bare app</p>;
    }
    render(<App />);
    act(() => {
      show?.({body: 'Fallback toast', isAutoHide: false});
    });
    expect(await screen.findByText('Fallback toast')).toBeInTheDocument();
    warn.mockRestore();
  });

  it('loses no toast when the viewport fails to load: the next toast loads it, and both show', async () => {
    let failures = 2;
    vi.doMock('./ToastViewport', async importOriginal => {
      if (failures > 0) {
        failures -= 1;
        throw new Error('Failed to fetch dynamically imported module');
      }
      return importOriginal();
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const {showToast} = await renderApp();
    // The idle preload fails silently.
    await waitFor(() => {
      expect(failures).toBe(1);
    });
    // The first toast's load fails too, so the toast waits as plain text.
    showToast('First');
    // The page's shared live region also holds the words for a moment.
    const ignore = '[data-astryx-live-region], script, style';
    const plain = await screen.findByText('First', {ignore});
    expect(plain.closest('[data-toast-id]')).toBeNull();
    expect(
      plain.closest('[aria-live], [role="status"], [role="alert"]'),
    ).toBeNull();
    // The next toast loads the viewport: both show as cards, and the plain
    // text leaves.
    showToast('Second');
    await waitFor(() => {
      expect(
        screen.getByText('First', {ignore}).closest('[data-toast-id]'),
      ).not.toBeNull();
    });
    expect(
      screen.getByText('Second', {ignore}).closest('[data-toast-id]'),
    ).not.toBeNull();
    expect(screen.getAllByText('First', {ignore})).toHaveLength(1);
    expect(failures).toBe(0);
    warn.mockRestore();
  });
});
