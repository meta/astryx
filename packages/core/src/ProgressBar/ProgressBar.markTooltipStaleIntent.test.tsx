// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ProgressBar.markTooltipStaleIntent.test.tsx
 * @input vitest (jsdom), Testing Library, ProgressBar with its mark Tooltip
 *   module mocked to fail twice
 * @output Tests that an arrival without a move asks nothing, and that a focus
 *   whose own retry fails is dropped, so the load another mark's hover
 *   starts opens only that mark's Tooltip
 * @position Testing for ProgressBarMarkTick.tsx
 */

import {act, fireEvent, render, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

const tooltipImport = vi.hoisted(() => ({failures: 2, calls: 0}));

vi.mock('./ProgressBarMarkTooltip', async importOriginal => {
  tooltipImport.calls += 1;
  if (tooltipImport.failures > 0) {
    tooltipImport.failures -= 1;
    throw new TypeError('Failed to fetch dynamically imported module');
  }
  return importOriginal();
});

import {ProgressBar} from './ProgressBar';

async function settle() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 20));
  });
}

describe('ProgressBar mark Tooltip after failed retries', () => {
  it('drops a focus whose retry failed; the next hover opens only its own mark', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const proto = window.HTMLElement.prototype;
    const original = {show: proto.showPopover, hide: proto.hidePopover};
    const shown: Element[] = [];
    proto.showPopover = vi.fn(function (this: Element) {
      shown.push(this);
    });
    proto.hidePopover = vi.fn();
    try {
      const {container} = render(
        <ProgressBar
          value={50}
          label="Progress"
          marks={[
            {value: 30, label: 'Start'},
            {value: 80, label: 'Goal'},
          ]}
        />,
      );
      await settle();
      // The first mark's ask at mount fails.
      expect(tooltipImport.calls).toBe(1);
      const start = container.querySelector<HTMLElement>(
        '[role="img"][aria-label="Start"]',
      )!;
      const goal = container.querySelector<HTMLElement>(
        '[role="img"][aria-label="Goal"]',
      )!;

      // An arrival without a move is no hover and asks nothing.
      fireEvent.pointerEnter(start, {pointerType: 'mouse'});
      await settle();
      expect(tooltipImport.calls).toBe(1);

      // Keyboard focus on Start asks again, and that retry fails too. Tab
      // focus matches :focus-visible in a browser; jsdom does not model it.
      const realMatches = start.matches.bind(start);
      vi.spyOn(start, 'matches').mockImplementation((selector: string) =>
        selector === ':focus-visible' ? true : realMatches(selector),
      );
      act(() => {
        start.focus();
        fireEvent.focus(start);
      });
      await settle();
      expect(tooltipImport.calls).toBe(2);

      // With focus still on Start, a hover on Goal loads the Tooltip. Only
      // Goal's opens.
      fireEvent.pointerEnter(goal, {pointerType: 'mouse'});
      fireEvent.pointerMove(goal, {pointerType: 'mouse'});
      // A cold import in jsdom takes seconds; the hover delay follows.
      await waitFor(() => expect(shown).toHaveLength(1), {timeout: 15000});
      expect(tooltipImport.calls).toBe(3);
      expect(shown[0]).toHaveTextContent('Goal');
      await settle();
      expect(shown).toHaveLength(1);
    } finally {
      proto.showPopover = original.show;
      proto.hidePopover = original.hide;
      warn.mockRestore();
    }
  }, 20000);
});
