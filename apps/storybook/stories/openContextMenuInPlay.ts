// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file openContextMenuInPlay.ts
 * @input A ContextMenu trigger in a rendered story
 * @output Exports openContextMenuInPlay, which opens the menu from a play
 *   function and resolves when the menu shows and rests
 * @position Story helper for ContextMenu stories that a screenshot captures
 *   open
 *
 * ContextMenu loads its menu at the trigger's first intent, so the menu
 * shows a moment after the open request. A capture waits for the play
 * function to finish; this helper makes the play function wait for the menu.
 */

import {waitFor} from 'storybook/test';

export async function openContextMenuInPlay(
  trigger: Element | null,
  clientX: number,
  clientY: number,
): Promise<void> {
  trigger?.dispatchEvent(
    new MouseEvent('contextmenu', {bubbles: true, clientX, clientY}),
  );
  // The menu renders in the top layer, outside the canvas.
  await waitFor(
    () => {
      if (document.querySelector('[role="menu"]') == null) {
        throw new Error('The context menu is not open yet.');
      }
    },
    {timeout: 10000},
  );
  // The entrance starts in the next frame; then wait for it to end.
  await new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  );
  await Promise.all(
    document
      .getAnimations()
      .filter(
        animation =>
          animation.effect?.getComputedTiming().iterations !== Infinity,
      )
      .map(animation => animation.finished.catch(() => undefined)),
  );
}
