// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file radioGroupTabStop.ts
 * @input A radio group's element and its radios' shared `name`
 * @output useRadioGroupTabStop: the key and blur handlers that keep the
 *   group one Tab stop; keepFirstRadioInTabOrder for a group with none checked
 * @position Shared by RadioList and SelectableCardGroup, whose radios are
 *   native radios that share one `name`
 */

import {useCallback, useRef, type KeyboardEvent} from 'react';
import {isElement} from './nodeType';

/**
 * Key and blur handlers for a radio group's element. A radio group is one Tab
 * stop,
 * but Chromium can stop Tab on another radio of the group: when script
 * focused a radio and the checked one comes next, or when a re-render writes
 * the radios' `name` while none is checked. For one Tab press the group's
 * other radios leave the Tab order, so Tab leaves the group. They return
 * after the press, before the next one, and when focus leaves.
 */
export function useRadioGroupTabStop(name: string): {
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  onBlur: () => void;
} {
  const pendingRestoreRef = useRef<(() => void) | null>(null);
  const restore = useCallback(() => {
    const pending = pendingRestoreRef.current;
    pendingRestoreRef.current = null;
    pending?.();
  }, []);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.key !== 'Tab' || event.ctrlKey || event.metaKey) {
        return;
      }
      restore();
      const group = event.currentTarget;
      const from = event.target;
      // A group inside another one's option bubbles its key presses to the
      // outer group. Each group acts only on its own radios. The check does
      // not use `instanceof`: a group can render in another window, such as
      // a same-origin iframe, where that window's element classes apply.
      if (
        !isElement(from) ||
        !from.matches('input[type="radio"]') ||
        (from as HTMLInputElement).name !== name
      ) {
        return;
      }
      const others = Array.from(
        group.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
      ).filter(radio => radio !== from && radio.name === name);
      if (others.length === 0) {
        return;
      }
      const saved = others.map(
        radio => [radio, radio.getAttribute('tabindex')] as const,
      );
      for (const radio of others) {
        radio.tabIndex = -1;
      }
      pendingRestoreRef.current = () => {
        for (const [radio, tabIndex] of saved) {
          if (tabIndex == null) {
            radio.removeAttribute('tabindex');
          } else {
            radio.setAttribute('tabindex', tabIndex);
          }
        }
      };
      setTimeout(restore, 0);
    },
    [name, restore],
  );
  return {onKeyDown, onBlur: restore};
}

/**
 * After a clear, Chromium can stop Tab on another radio of a group with none
 * checked. When none of the group's radios with `name` is checked, only the
 * first stays in the Tab order, so Tab into the group lands on it. A checked
 * radio sets its own `tabIndex`.
 */
export function keepFirstRadioInTabOrder(group: Element, name: string): void {
  const radios = Array.from(
    group.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ).filter(radio => radio.name === name);
  if (radios.some(radio => radio.checked)) {
    return;
  }
  radios.forEach((radio, index) => {
    if (index === 0) {
      radio.removeAttribute('tabindex');
    } else {
      radio.tabIndex = -1;
    }
  });
}
