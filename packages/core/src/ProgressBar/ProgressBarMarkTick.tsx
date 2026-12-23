// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file ProgressBarMarkTick.tsx
 * @input A mark's label, its theme props and its position style
 * @output Exports ProgressBarMarkTick, a focusable mark that loads its
 *   label's Tooltip on demand and attaches it beside the mark
 * @position Internal to ProgressBar. The Tooltip module loads through the
 *   shared module loader: the first mark on the page asks for it, and after a
 *   failed load a hover, press or focus on a mark asks again.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/ProgressBar/ProgressBarMarkTooltip.tsx (the Tooltip it loads)
 * - /packages/core/src/ProgressBar/ProgressBar.markTooltipLoadFailure.test.tsx
 */

import {
  useCallback,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type FocusEvent,
  type PointerEvent,
} from 'react';
import type {TooltipPresentInterestState} from '../Tooltip/tooltipPresentInterest';
import {warnOnce} from '../utils/devWarning';
import {createModuleLoader} from '../utils/moduleLoader';
import {isElement} from '../utils/nodeType';
import type * as MarkTooltipModule from './ProgressBarMarkTooltip';

// Every mark carries a label, which a Tooltip shows. The Tooltip loads on
// demand: a ProgressBar with no marks never bundles it. The Tooltip attaches
// beside the mark, so the mark keeps its focus when the Tooltip loads.
// Bundlers replace `process.env.NODE_ENV` at build time. The declaration lets
// a product without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};
const markTooltip = createModuleLoader<typeof MarkTooltipModule>(
  async () => import('./ProgressBarMarkTooltip'),
  {
    onLoadFailure: () => {
      if (process.env.NODE_ENV !== 'production') {
        warnOnce(
          'lazy-surface:ProgressBar',
          'ProgressBar',
          'The mark tooltips did not load, so they are not shown. A later hover, press or focus on a mark asks again.',
        );
      }
    },
  },
);
const readMarkTooltip = (): typeof MarkTooltipModule.default | null =>
  markTooltip.loaded()?.default ?? null;
const readNoMarkTooltip = (): null => null;
// The first mark on the page starts the load. After a failure, only a hover,
// press or focus on a mark asks again.
let isMarkTooltipAsked = false;
const askForMarkTooltip = () => {
  if (markTooltip.loaded() == null) {
    void markTooltip.tryLoad();
  }
};

export interface ProgressBarMarkTickProps {
  readonly label: string;
  readonly className?: string;
  readonly style: CSSProperties;
  readonly [key: `data-${string}`]: string | undefined;
}

/** A focusable tick with its label's Tooltip once that has loaded. */
export function ProgressBarMarkTick({
  label,
  ...markProps
}: ProgressBarMarkTickProps) {
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const MarkTooltip = useSyncExternalStore(
    markTooltip.subscribe,
    readMarkTooltip,
    readNoMarkTooltip,
  );
  // The latest hover or focus made before the Tooltip loads. The Tooltip
  // answers it once when it mounts. A press only asks: the loaded Tooltip
  // tells a tap from a scroll.
  const interestRef = useRef<TooltipPresentInterestState>({
    interest: null,
    tapEvent: null,
    isRead: false,
  });
  // Set by the first mouse or pen move over the mark, until the pointer
  // leaves. An arrival without a move (the mark slides under a resting
  // pointer) is no hover, as on a loaded Tooltip.
  const isHoverStartedRef = useRef(false);
  const setAnchor = useCallback((node: HTMLSpanElement | null) => {
    anchorRef.current = node;
    if (node != null && !isMarkTooltipAsked) {
      isMarkTooltipAsked = true;
      askForMarkTooltip();
    }
  }, []);
  // A mounted Tooltip has its own listeners, so only a mark without one
  // holds an interest. An interest whose own ask fails is dropped, so a later
  // load for another mark does not answer it.
  const want = (interest: 'hover' | 'focus') => {
    if (markTooltip.loaded() != null) {
      return;
    }
    const state: TooltipPresentInterestState = {
      interest,
      tapEvent: null,
      isRead: false,
    };
    interestRef.current = state;
    void markTooltip.tryLoad().then(isLoaded => {
      if (!isLoaded && interestRef.current === state) {
        state.interest = null;
      }
    });
  };
  const forget = (interest: 'hover' | 'focus') => {
    const state = interestRef.current;
    if (!state.isRead && state.interest === interest) {
      state.interest = null;
    }
  };
  const onPointerMove = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.pointerType === 'touch' || isHoverStartedRef.current) {
      return;
    }
    isHoverStartedRef.current = true;
    want('hover');
  };
  const onPointerLeave = () => {
    isHoverStartedRef.current = false;
    forget('hover');
  };
  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    // A mouse press ends a hover, as it does on a mounted Tooltip.
    if (event.pointerType === 'mouse') {
      forget('hover');
    }
    askForMarkTooltip();
  };
  const onFocus = (event: FocusEvent<HTMLSpanElement>) => {
    const target = event.target;
    if (isElement(target) && target.matches(':focus-visible')) {
      want('focus');
    } else {
      askForMarkTooltip();
    }
  };
  return (
    <>
      <span
        ref={setAnchor}
        role="img"
        aria-label={label}
        tabIndex={0}
        {...markProps}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onPointerDown={onPointerDown}
        onFocus={onFocus}
        onBlur={() => forget('focus')}
      />
      {MarkTooltip != null && (
        <MarkTooltip
          content={label}
          anchorRef={anchorRef}
          interestRef={interestRef}
        />
      )}
    </>
  );
}
