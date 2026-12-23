// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ProgressBar.markTooltipLoadFailure.test.tsx
 * @input vitest (jsdom), Testing Library, ProgressBar with its mark Tooltip
 *   module mocked to fail once
 * @output Tests that a failed mark Tooltip load keeps the bare mark, with its
 *   name and focus, warns once, and that the next focus on the mark loads the
 *   Tooltip without moving focus
 * @position Testing for ProgressBar.tsx
 */

import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

const tooltipImport = vi.hoisted(() => ({failures: 1, calls: 0}));

vi.mock('./ProgressBarMarkTooltip', async importOriginal => {
  tooltipImport.calls += 1;
  if (tooltipImport.failures > 0) {
    tooltipImport.failures -= 1;
    throw new TypeError('Failed to fetch dynamically imported module');
  }
  return importOriginal();
});

import {ProgressBar} from './ProgressBar';

const MARK = '[role="img"][aria-label="Goal"]';

async function settle() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 20));
  });
}

describe('ProgressBar mark Tooltip that fails to load', () => {
  it('keeps the bare mark and its focus, warns once; the next focus loads the Tooltip', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const {container} = render(
      <ProgressBar
        value={50}
        label="Progress"
        marks={[{value: 80, label: 'Goal'}]}
      />,
    );
    await settle();
    expect(tooltipImport.calls).toBe(1);
    const mark = container.querySelector<HTMLElement>(MARK)!;
    expect(mark).toHaveAccessibleName('Goal');
    expect(mark).toHaveAttribute('tabindex', '0');
    expect(
      warn.mock.calls.filter(([message]) =>
        String(message).includes('The mark tooltips did not load'),
      ),
    ).toHaveLength(1);
    // A re-render asks nothing: only a hover, press or focus does.
    await settle();
    expect(tooltipImport.calls).toBe(1);

    act(() => {
      mark.focus();
      fireEvent.focus(mark);
    });
    // A cold import in jsdom takes seconds.
    await waitFor(
      () =>
        expect(
          screen.getAllByText('Goal', {selector: '[hidden]', ignore: false}),
        ).not.toHaveLength(0),
      {timeout: 15000},
    );
    expect(tooltipImport.calls).toBe(2);
    // The Tooltip attaches beside the mark: the same mark keeps its focus.
    expect(container.querySelector<HTMLElement>(MARK)).toBe(mark);
    expect(document.activeElement).toBe(mark);
    expect(mark).toHaveAccessibleName('Goal');
    warn.mockRestore();
  }, 20000);
});
