// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, it, expect, onTestFinished, vi} from 'vitest';
import {CLICK_GUARD_WINDOW_MS, swallowNextLiftClick} from './lateClick';

function click(detail: number): MouseEvent {
  const event = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    detail,
  });
  document.body.dispatchEvent(event);
  return event;
}

describe('swallowNextLiftClick', () => {
  it('swallows one lift click, and the next one acts', () => {
    const end = swallowNextLiftClick(window);
    onTestFinished(end);
    expect(click(1).defaultPrevented).toBe(true);
    expect(click(1).defaultPrevented).toBe(false);
  });

  it("lets a click with detail 0 pass: a keyboard's, a screen reader's or the page's", () => {
    const end = swallowNextLiftClick(window);
    onTestFinished(end);
    expect(click(0).defaultPrevented).toBe(false);
    expect(click(1).defaultPrevented).toBe(true);
  });

  it('ends at a new press and after the window', () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    swallowNextLiftClick(window);
    document.body.dispatchEvent(new Event('pointerdown', {bubbles: true}));
    expect(click(1).defaultPrevented).toBe(false);
    swallowNextLiftClick(window);
    vi.advanceTimersByTime(CLICK_GUARD_WINDOW_MS);
    expect(click(1).defaultPrevented).toBe(false);
  });
});
