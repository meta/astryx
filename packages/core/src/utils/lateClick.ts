// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file lateClick.ts
 * @input A window whose next lift click must not act a second time
 * @output CLICK_GUARD_WINDOW_MS, isLiftClick, swallowClick and
 *   swallowNextLiftClick
 * @position The smallest click guard: one late click within the window.
 *   utils/clickGuard.ts builds its guard on these parts; Button arms
 *   swallowNextLiftClick alone, so a page of Buttons loads only this file.
 *
 * SYNC: When modified, update lateClick.test.ts and clickGuard.ts.
 */

import {subscribeInput} from './inputStream';

/**
 * How long after a release the browser's click is still swallowed, in ms.
 * Browsers report it right after the release; the next `pointerdown`
 * disarms the guard first, so this bounds only a click that never comes.
 */
export const CLICK_GUARD_WINDOW_MS = 400;

/**
 * Whether `event` is a click a lift makes. A click with `detail` 0 is a
 * keyboard's, a screen reader's, or one that the page dispatches.
 */
export function isLiftClick(event: MouseEvent): boolean {
  return event.detail !== 0;
}

/** Cancels `event`, and no later listener hears it. */
export function swallowClick(event: Event): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}

/**
 * Swallows the next lift click on `view` within the window, unless a new
 * press starts first. Returns the call that ends it at once.
 */
export function swallowNextLiftClick(view: Window): () => void {
  const end = () => {
    stopClick();
    stopPress();
    view.clearTimeout(timer);
  };
  const stopClick = subscribeInput(
    view,
    'click',
    event => {
      if (isLiftClick(event)) {
        swallowClick(event);
        end();
      }
    },
    {cancels: true},
  );
  const stopPress = subscribeInput(view, 'pointerdown', () => end());
  const timer = view.setTimeout(end, CLICK_GUARD_WINDOW_MS);
  return end;
}
