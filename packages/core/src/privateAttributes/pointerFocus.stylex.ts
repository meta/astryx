// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/pointerFocus.stylex.ts
 * @input Uses StyleX and theme tokens
 * @output inputDisabledFocusStyles, every field's disabled focus ring, and
 *   inputDisabledPointerFocusProps, the handlers that keep it to keyboard
 *   focus; Field/inputDisabledFocus.ts re-exports both
 * @position Owner module of the private pointer-focus attribute: the only
 *   file that writes its name or its selector. No package entry exports it.
 */

import type * as React from 'react';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';

// A text field matches `:focus-visible` on a click too, so the ring needs to
// know which device moved focus. A press inside the field box marks the box
// until a key is pressed in it or focus leaves it; the ring skips a marked
// box. Private attribute, written only here.
const POINTER_FOCUS = 'data-astryx-pointer-focus';
const UNMARKED = `:not([${POINTER_FOCUS}])`;

function clearUnlessFocusedWithin(box: HTMLElement): void {
  if (!box.contains(box.ownerDocument.activeElement)) {
    box.removeAttribute(POINTER_FOCUS);
  }
}

/**
 * Spread on the field box that draws a disabled focus ring, so a press that
 * focuses the field draws none. A box with capture handlers of its own calls
 * these from them.
 */
export const inputDisabledPointerFocusProps = {
  onPointerDownCapture(event: React.PointerEvent<HTMLElement>) {
    event.currentTarget.setAttribute(POINTER_FOCUS, '');
  },
  onKeyDownCapture(event: React.KeyboardEvent<HTMLElement>) {
    event.currentTarget.removeAttribute(POINTER_FOCUS);
  },
  // A press that focused nothing inside the box, such as one on its padding
  // while the field is disabled, leaves no mark for the next Tab.
  onPointerUpCapture(event: React.PointerEvent<HTMLElement>) {
    clearUnlessFocusedWithin(event.currentTarget);
  },
  onPointerCancelCapture(event: React.PointerEvent<HTMLElement>) {
    clearUnlessFocusedWithin(event.currentTarget);
  },
  onBlurCapture(event: React.FocusEvent<HTMLElement>) {
    const next = event.relatedTarget;
    if (!(next instanceof Node && event.currentTarget.contains(next))) {
      event.currentTarget.removeAttribute(POINTER_FOCUS);
    }
  },
};

export const inputDisabledFocusStyles = stylex.create({
  // The shared disabled style drops the focus ring; restore it while the field's
  // own control, a direct child, has keyboard focus, so a
  // focused status button keeps only its own outline. A box a press focused
  // draws none.
  ring: {
    borderColor: {
      default: colorVars['--color-border-control'],
      [`${UNMARKED}:has(> [aria-disabled="true"]:focus-visible)`]: {
        default: colorVars['--color-accent'],
        // Forced colors repaint author borders in one system color and drop
        // the inset shadow; Highlight keeps the focused field visible.
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    boxShadow: {
      default: 'none',
      [`${UNMARKED}:has(> [aria-disabled="true"]:focus-visible)`]: `inset 0px 0px 0px 2px ${colorVars['--color-accent-muted']}`,
    },
  },
  // The same ring for a field whose input sits deeper than the wrapper's
  // direct children (Typeahead, Tokenizer). Keyed on the input itself, so a
  // focused token or status button keeps only its own outline.
  nestedRing: {
    borderColor: {
      default: colorVars['--color-border-control'],
      [`${UNMARKED}:has(input[aria-disabled="true"]:focus-visible)`]: {
        default: colorVars['--color-accent'],
        // Forced colors repaint author borders in one system color and drop
        // the inset shadow; Highlight keeps the focused field visible.
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    boxShadow: {
      default: 'none',
      [`${UNMARKED}:has(input[aria-disabled="true"]:focus-visible)`]: `inset 0px 0px 0px 2px ${colorVars['--color-accent-muted']}`,
    },
  },

  // The same ring for a disabled field box whose control is a direct-child
  // button (Tokenizer's sheet field). An aria-disabled button gets no system
  // disabled paint in forced colors, so the box at rest uses GrayText, the
  // platform's disabled color.
  buttonRing: {
    borderColor: {
      default: colorVars['--color-border-control'],
      '@media (forced-colors: active)': 'GrayText',
      ':has(> button[aria-disabled="true"]:focus-visible)': {
        default: colorVars['--color-accent'],
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    boxShadow: {
      default: 'none',
      ':has(> button[aria-disabled="true"]:focus-visible)': `inset 0px 0px 0px 2px ${colorVars['--color-accent-muted']}`,
    },
  },

  // The same ring for a disabled field box that takes keyboard focus itself
  // (a collapsed layer-mode Tokenizer's placeholder).
  selfRing: {
    borderColor: {
      default: colorVars['--color-border-control'],
      ':focus-visible': {
        default: colorVars['--color-accent'],
        // Forced colors repaint author borders in one system color and drop
        // the inset shadow; Highlight keeps the focused field visible.
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    boxShadow: {
      default: 'none',
      ':focus-visible': `inset 0px 0px 0px 2px ${colorVars['--color-accent-muted']}`,
    },
  },

  // The same ring for a field that restores it while focus is anywhere inside
  // it (TimeInput, DateRangeInput, DateTimeInput and their touch fields).
  withinRing: {
    borderColor: {
      default: colorVars['--color-border-control'],
      [`${UNMARKED}:focus-within`]: {
        default: colorVars['--color-accent'],
        // Forced colors repaint author borders in one system color and drop
        // the inset shadow; Highlight keeps the focused field visible.
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    boxShadow: {
      default: 'none',
      [`${UNMARKED}:focus-within`]: `inset 0px 0px 0px 2px ${colorVars['--color-accent-muted']}`,
    },
  },
  // The same ring for a field that restores it while its text input has focus
  // (DateInput and its native and touch fields).
  inputFocusRing: {
    borderColor: {
      default: colorVars['--color-border-control'],
      [`${UNMARKED}:has(input:focus)`]: {
        default: colorVars['--color-accent'],
        // Forced colors repaint author borders in one system color and drop
        // the inset shadow; Highlight keeps the focused field visible.
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    boxShadow: {
      default: 'none',
      [`${UNMARKED}:has(input:focus)`]: `inset 0px 0px 0px 2px ${colorVars['--color-accent-muted']}`,
    },
  },
});
