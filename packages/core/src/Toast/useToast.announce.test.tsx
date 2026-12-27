// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useToast.announce.test.tsx
 * @input useToast with no LayerProvider, in a module graph whose fallback
 *   viewport has not mounted yet (its module is already loaded)
 * @output Proof that the first toast after a cold mount of the fallback
 *   viewport is announced in the page's polite live region
 * @position Unit test for useToast.tsx's fallback viewport and its
 *   announcement; its own file, so the fallback starts unmounted
 */

import {describe, expect, it} from 'vitest';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {useToast} from './useToast';

// The viewport loads with the first toast. Its module loads once here, while
// the file is collected, so the timed test does not wait for a cold
// transform. No viewport mounts until a toast comes.
await import('./ToastViewport');

function ShowToastButton() {
  const showToast = useToast();
  return (
    <button type="button" onClick={() => showToast({body: 'Saved to drafts'})}>
      Show
    </button>
  );
}

describe('useToast fallback viewport, cold mount', () => {
  it('announces the first toast in the polite live region', async () => {
    expect(document.querySelector('[data-astryx-toast-fallback]')).toBeNull();
    render(<ShowToastButton />);
    act(() => {
      fireEvent.click(screen.getByRole('button', {name: 'Show'}));
    });
    await waitFor(() => {
      const polite = [
        ...document.querySelectorAll<HTMLElement>('[aria-live="polite"]'),
      ];
      expect(
        polite.some(region => region.textContent?.includes('Saved to drafts')),
      ).toBe(true);
    });
  });
});
