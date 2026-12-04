// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input How the user last interacted in the element's document
 *   (utils/interactionModality)
 * @output useKeyboardFocus: whether focus inside an element came from the
 *   keyboard, for a ring that `:focus-visible` alone cannot keep
 *   keyboard-only. Internal; not exported from the package
 * @position Shared by text-entry fields and search inputs. Browsers match
 *   `:focus-visible` on a text field after a click or a tap, so their rings
 *   ask this instead
 */

import {useCallback, useState, type FocusEvent} from 'react';
import {
  getInteractionModality,
  useInteractionModalityTracking,
} from '../utils/interactionModality';

export interface KeyboardFocus {
  /** Whether focus is inside the element and came from the keyboard. */
  isKeyboardFocus: boolean;
  /** Call from the element's `onFocus`. Focus from a child bubbles here. */
  onFocus: (event: FocusEvent<Element>) => void;
  /** Call from the element's `onBlur`. */
  onBlur: () => void;
}

export function useKeyboardFocus(): KeyboardFocus {
  useInteractionModalityTracking();
  const [isKeyboardFocus, setIsKeyboardFocus] = useState(false);
  const onFocus = useCallback((event: FocusEvent<Element>) => {
    // The element's own document, so a field in an iframe reads its input.
    setIsKeyboardFocus(
      getInteractionModality(event.currentTarget) === 'keyboard',
    );
  }, []);
  const onBlur = useCallback(() => setIsKeyboardFocus(false), []);
  return {isKeyboardFocus, onFocus, onBlur};
}
