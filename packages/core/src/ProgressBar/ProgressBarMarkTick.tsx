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
} from 'react';
import {warnOnce} from '../utils/devWarning';
import {createModuleLoader} from '../utils/moduleLoader';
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
          'The mark tooltips did not load, so they are not shown. A later hover or focus on a mark asks again.',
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
  const setAnchor = useCallback((node: HTMLSpanElement | null) => {
    anchorRef.current = node;
    if (node != null && !isMarkTooltipAsked) {
      isMarkTooltipAsked = true;
      askForMarkTooltip();
    }
  }, []);
  return (
    <>
      <span
        ref={setAnchor}
        role="img"
        aria-label={label}
        tabIndex={0}
        {...markProps}
        onPointerEnter={askForMarkTooltip}
        onPointerDown={askForMarkTooltip}
        onFocus={askForMarkTooltip}
      />
      {MarkTooltip != null && (
        <MarkTooltip content={label} anchorRef={anchorRef} />
      )}
    </>
  );
}
