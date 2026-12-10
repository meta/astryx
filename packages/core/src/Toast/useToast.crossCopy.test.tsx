// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useToast.crossCopy.test.tsx
 * @input Two copies of useToast on one page: two copies of Core on one React,
 *   or two Reacts, with the toast viewport chunk failing for one of them
 * @output Proves a toast shows once: a copy whose chunk failed shows its toast
 *   in the viewport another copy on its React loaded or registered (a released
 *   copy too), and one React's waiting toast never shows in another React's
 *   plain fallback
 * @position Unit tests for useToast.tsx's per-React load state. Each test
 *   reloads the modules, so every copy starts fresh.
 */

import {act, render, screen, waitFor} from '@testing-library/react';
import type * as ReactModule from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {useToast as useToastFn} from './useToast';

await import('./useToast');
await import('./ToastViewport');

/** Forgets the viewport an earlier test loaded, as a fresh page would. */
async function forgetLoadedViewport(): Promise<void> {
  const {sharedKey} = await import('../utils/sharedRealm');
  Reflect.deleteProperty(
    globalThis,
    sharedKey('react/toast/use-toast/viewport-load', 1),
  );
}

// The page's shared live regions also hold the words for a moment.
const ignore = '[data-astryx-live-region], script, style';

beforeEach(async () => {
  vi.resetModules();
  document.body.innerHTML = '';
  await forgetLoadedViewport();
  const {__resetToastHostForTest} = await import('../Layer/toastHost');
  __resetToastHostForTest();
});

afterEach(async () => {
  vi.doUnmock('./ToastViewport');
  vi.doUnmock('react');
  vi.restoreAllMocks();
  const {__resetLiveRegionsForTest} = await import('../hooks/useAnnounce');
  __resetLiveRegionsForTest();
});

type UseToast = typeof useToastFn;

/**
 * Makes the next copy of Core stand for its own React. Core keys its
 * per-React state by React's own functions, so a copy that sees new ones
 * keeps state apart from every other copy, also from earlier tests.
 */
function asNewReact(): void {
  // Modules loaded before this, such as the reset in beforeEach, see the
  // real React.
  vi.resetModules();
  let wrapped: typeof ReactModule | null = null;
  vi.doMock('react', async importOriginal => {
    const react = await importOriginal<typeof ReactModule>();
    wrapped ??= {
      ...react,
      createElement: react.createElement.bind(react),
      createContext: react.createContext.bind(react),
    };
    return wrapped;
  });
}

/** Renders an app that calls `useToast`; returns its show function. */
function renderApp(useToast: UseToast) {
  let show: ReturnType<UseToast> | null = null;
  function App() {
    show = useToast();
    return null;
  }
  render(<App />, {
    container: document.body.appendChild(document.createElement('div')),
  });
  return (body: string) => {
    act(() => {
      show?.({body, isAutoHide: false});
    });
  };
}

describe('useToast across copies', () => {
  it('a copy whose viewport chunk fails shows its toast once, in the viewport another copy on its React loaded', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    asNewReact();
    const {useToast: usePackageToast} = await import('./useToast');
    const showFromPackage = renderApp(usePackageToast);
    showFromPackage('From the package');
    await waitFor(() => {
      expect(
        screen
          .getByText('From the package', {ignore})
          .closest('[data-toast-id]'),
      ).not.toBeNull();
    });

    // A second copy of Core on the same React, whose own chunk fails. The
    // mock of React stays, so the copy sees the same React.
    vi.resetModules();
    vi.doMock('./ToastViewport', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    const {useToast: useCopyToast} = await import('./useToast');
    const showFromCopy = renderApp(useCopyToast);
    showFromCopy('From the copy');
    await waitFor(() => {
      expect(
        screen.getByText('From the copy', {ignore}).closest('[data-toast-id]'),
      ).not.toBeNull();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(screen.getAllByText('From the copy', {ignore})).toHaveLength(1);
  });

  it("one React's waiting toast never shows in another React's plain fallback", async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.doMock('./ToastViewport', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    asNewReact();
    const {useToast: useToastA} = await import('./useToast');
    const showFromA = renderApp(useToastA);
    showFromA('From app A');
    await screen.findByText('From app A', {ignore});

    vi.resetModules();
    asNewReact();
    const {useToast: useToastB} = await import('./useToast');
    const showFromB = renderApp(useToastB);
    showFromB('From app B');
    await screen.findByText('From app B', {ignore});
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(screen.getAllByText('From app A', {ignore})).toHaveLength(1);
    expect(screen.getAllByText('From app B', {ignore})).toHaveLength(1);
  });

  it('a released copy of Core whose viewport registered serves the toast of a copy whose chunk failed, once', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    asNewReact();
    // A released copy keeps no load state of this version: it only
    // registers its viewport as that module loads.
    await import('./ToastViewport');

    vi.resetModules();
    vi.doMock('./ToastViewport', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    const {useToast} = await import('./useToast');
    const show = renderApp(useToast);
    show('From the current copy');
    await waitFor(() => {
      expect(
        screen
          .getByText('From the current copy', {ignore})
          .closest('[data-toast-id]'),
      ).not.toBeNull();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(screen.getAllByText('From the current copy', {ignore})).toHaveLength(
      1,
    );
  });
});
