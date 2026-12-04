// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scrollEdgeFade.ts
 * @input The inline axis state that useScrollableArea publishes
 * @output StyleX styles that fade each inline edge with hidden content
 * @position Shared scroll-edge presenter for useScrollableArea adopters
 *
 * An overflowing viewport at rest can give no sign that it scrolls. The fade
 * is that sign, on every device. It masks only an edge that hides content.
 */

import * as stylex from '@stylexjs/stylex';
import type {StyleXStyles} from '@stylexjs/stylex';
import {spacingVars} from '../theme/tokens.stylex';
import type {ScrollAxisState} from './useScrollableArea';

// An adopter can set two lengths on its viewport. `--_scroll-fade-inset` is a
// clear band at the edge. Tokenizer uses it so a fade never paints into a
// token's focus ring. `--_scroll-fade-length` is how far the fade runs after
// the band.
const INSET = 'var(--_scroll-fade-inset, 0px)';
const FADED = `calc(${INSET} + var(--_scroll-fade-length, ${spacingVars['--spacing-8']}))`;

// Each edge has a clear-band stop and a fade stop. An edge that shows no fade
// sets both to 0px.
const STOPS =
  'transparent var(--_scroll-fade-start-0), black var(--_scroll-fade-start-1), black calc(100% - var(--_scroll-fade-end-1)), transparent calc(100% - var(--_scroll-fade-end-0))';

// The fade is the top layer. It ends where a vertical classic scrollbar
// begins, so the inline-end fade reaches clear at the scrollbar's inner edge,
// as the start fade does at the box edge. Two solid layers cover each classic
// scrollbar and the border beyond it, which the viewport hook measures (0 for
// an overlay scrollbar), so a scrollbar's arrows and thumb stay crisp.
// Each classic scrollbar's thickness plus the border beyond it, and the width
// the fade spans.
const BAR_X =
  'calc(var(--_scroll-bar-x, 0px) + var(--_scroll-bar-inset-x, 0px))';
const BAR_Y =
  'calc(var(--_scroll-bar-y, 0px) + var(--_scroll-bar-inset-y, 0px))';
const FADE_WIDTH = `calc(100% - ${BAR_X})`;

const KEEP_SCROLLBARS =
  'linear-gradient(black, black), linear-gradient(black, black)';

const FADE = {
  default: `linear-gradient(to right, ${STOPS}), ${KEEP_SCROLLBARS}`,
  ':dir(rtl)': {
    default: `linear-gradient(to left, ${STOPS}), ${KEEP_SCROLLBARS}`,
    ':focus-visible': 'none',
    '@media (forced-colors: active)': 'none',
  },
  // The keyboard ring sits inside the viewport, so a fade would hide part of
  // it. Arrow keys scroll a focused viewport, and the ring marks it.
  ':focus-visible': 'none',
  // Forced colors replace the page colours. A mask would hide text the
  // reader set to show.
  '@media (forced-colors: active)': 'none',
} as const;

// The same fade shows under every pointer, so a viewport looks the same on a
// phone and on a desktop.
const FADING = {
  maskImage: FADE,
  maskSize: `${FADE_WIDTH} 100%, 100% ${BAR_Y}, ${BAR_X} 100%`,
  // A vertical scrollbar sits at the inline end, on the left in RTL.
  maskPosition: {
    default: '0 0, 0 100%, 100% 0',
    ':dir(rtl)': '100% 0, 0 100%, 0 0',
  },
  maskRepeat: 'no-repeat',
  // Keyboard scrolling brings a focused child clear of the fade.
  scrollPaddingInline: FADED,
} as const;

const START = {
  '--_scroll-fade-start-0': INSET,
  '--_scroll-fade-start-1': FADED,
  '--_scroll-fade-end-0': '0px',
  '--_scroll-fade-end-1': '0px',
} as const;
const END = {
  '--_scroll-fade-start-0': '0px',
  '--_scroll-fade-start-1': '0px',
  '--_scroll-fade-end-0': INSET,
  '--_scroll-fade-end-1': FADED,
} as const;
const BOTH = {
  '--_scroll-fade-start-0': INSET,
  '--_scroll-fade-start-1': FADED,
  '--_scroll-fade-end-0': INSET,
  '--_scroll-fade-end-1': FADED,
} as const;

const fade = stylex.create({
  start: {...FADING, ...START},
  end: {...FADING, ...END},
  both: {...FADING, ...BOTH},
});

/**
 * Styles that fade each inline edge of a scroll viewport that hides content,
 * the same under every pointer. A viewport whose inline axis does not scroll
 * gets no style, so its paint does not change.
 */
export function scrollEdgeFadeStyles(inline: ScrollAxisState): StyleXStyles {
  if (!inline.isScrollable || (inline.atStart && inline.atEnd)) {
    return null;
  }
  if (inline.atStart) {
    return fade.end;
  }
  return inline.atEnd ? fade.start : fade.both;
}

/** Turns off the fade on one inline edge that marks its overflow another way. */
export const scrollEdgeFadeOff = stylex.create({
  start: {
    '--_scroll-fade-start-0': '0px',
    '--_scroll-fade-start-1': '0px',
  },
  end: {
    '--_scroll-fade-end-0': '0px',
    '--_scroll-fade-end-1': '0px',
  },
});
