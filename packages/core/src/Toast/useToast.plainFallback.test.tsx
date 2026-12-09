// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useToast.plainFallback.test.tsx
 * @input useToast under LayerProvider, with the ToastViewport module failing
 *   to load every time, as a native module does after its download failed
 * @output Proves no toast is silent: each waiting toast's body shows as plain
 *   text in a live region, an error toast as an alert, a dismiss removes it,
 *   and a toast the fallback announced is not announced again when the
 *   viewport loads
 * @position Unit tests for useToast.tsx and toastPlainFallback.tsx. Each test
 *   reloads the modules, so the loader and the plain toasts are fresh.
 */

import {act, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

await import('../Layer/LayerProvider');
await import('./useToast');
await import('./ToastViewport');

beforeEach(async () => {
  vi.resetModules();
  document.body.innerHTML = '';
  const {__resetToastHostForTest} = await import('../Layer/toastHost');
  __resetToastHostForTest();
});

afterEach(() => {
  vi.doUnmock('./ToastViewport');
  vi.restoreAllMocks();
});

async function renderApp() {
  const {LayerProvider} = await import('../Layer/LayerProvider');
  const {useToast} = await import('./useToast');
  let show: ReturnType<typeof useToast> | null = null;
  function App() {
    show = useToast();
    return <span>App</span>;
  }
  render(
    <LayerProvider>
      <App />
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

/** The live regions that held `text` at some point during the test. */
function watchAnnouncements(text: string): Set<Element> {
  const regions = new Set<Element>();
  const observer = new MutationObserver(() => {
    for (const region of document.querySelectorAll('[aria-live]')) {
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

  it('shows a waiting toast as plain text in a live region when the viewport cannot load, and a dismiss removes it', async () => {
    vi.doMock('./ToastViewport', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const showToast = await renderApp();
    const dismiss = showToast({body: 'Saved', isAutoHide: false});
    const text = await screen.findByText('Saved');
    expect(text.closest('[aria-live="polite"]')).not.toBeNull();
    showToast({body: 'Upload failed', type: 'error'});
    expect(await screen.findByRole('alert')).toHaveTextContent('Upload failed');
    dismiss();
    await waitFor(() => {
      expect(screen.queryByText('Saved')).toBeNull();
    });
  });

  it('hides an auto-hiding plain toast after its duration and reports onHide auto', async () => {
    vi.doMock('./ToastViewport', () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const showToast = await renderApp();
    const onHide = vi.fn();
    showToast({body: 'Copied', autoHideDuration: 50, onHide});
    expect(await screen.findByText('Copied')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText('Copied')).toBeNull();
    });
    expect(onHide).toHaveBeenCalledWith('auto');
  });
});
