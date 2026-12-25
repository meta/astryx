// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file seriesLayer.tsx
 * @input The series' rendered output in base order, their paint roles, and
 *   Chart's series highlight
 * @output The chart's clipped series groups, dimmed and ordered for the
 *   current highlight target
 * @position Inside Chart's plot SVG, between the grid and the axes
 *
 * Chart renders each series once per Chart render and hands the elements in.
 * A highlight change re-renders only this layer, which draws one group per
 * series. Each group receives the same element object, so React skips the
 * mark's own subtree: no layout, resolve, render or mark update runs for a
 * highlight.
 */

'use client';

import {type ReactNode, useSyncExternalStore} from 'react';
import * as stylex from '@stylexjs/stylex';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {durationVars, easeVars} from '@astryxdesign/core/theme/tokens.stylex';
import {
  overlayCanvasHook,
  resolveHighlightTarget,
  seriesPaintOrder,
  type HighlightItem,
  type SeriesHighlightStore,
  type SeriesPaintRole,
} from './seriesHighlight';
import {chartsSlot} from './sharedSlot';

const styles = stylex.create({
  // The emphasis fades with the theme's short motion, which script reads
  // from the computed timing; no CSS transition runs. Under Reduce Motion
  // it changes at once.
  emphasis: {
    transitionProperty: 'none',
    transitionDuration: {
      default: durationVars['--duration-fast-min'],
      '@media (prefers-reduced-motion: reduce)': '0s',
    },
    transitionTimingFunction: easeVars['--ease-standard'],
  },
  dimmed: {
    opacity: dataVars['--opacity-data-dimmed'],
  },
  // Local paint order among the chart's overlay canvases, which copy the
  // group's classes; it does nothing on the SVG group itself. ChartTooltip's
  // point highlight paints above it.
  raised: {
    zIndex: 1,
  },
});

// Each group's last dimmed state, so a commit can tell which groups changed.
// Shared by every copy of the package, like the other chart slots.
const lastDimmed = chartsSlot(
  'series-emphasis-last-dimmed',
  1,
  () => new WeakMap<Element, boolean>(),
  (value): value is WeakMap<Element, boolean> => value instanceof WeakMap,
);
const FADE = 'astryx-series-emphasis';
const FULL_EMPHASIS = '1';

/** Milliseconds from the first entry of a computed CSS time list. */
function cssTimeMs(value: string): number {
  const first = value.split(',')[0]?.trim() ?? '';
  const amount = Number.parseFloat(first);
  if (!Number.isFinite(amount)) {
    return 0;
  }
  return first.endsWith('ms') ? amount : amount * 1000;
}

/**
 * Fades a group, and the overlay canvases that copy its classes, when its
 * emphasis changes in a commit. Script runs the fade, not a CSS transition.
 * React moves groups in the DOM to change the paint order. A moved element
 * loses a CSS transition but keeps a script animation. A fade that is
 * still running starts the next one from the opacity it shows. Both ends
 * are CSS values the browser resolves, so the fade ends on the element's
 * own style and a reversal does not jump. The group's computed transition
 * timing gives the motion tokens and Reduce Motion (0s: no fade).
 */
function fadeEmphasis(
  group: Element,
  canvases: readonly Element[],
  dimmed: boolean,
): void {
  const was = lastDimmed.get(group);
  lastDimmed.set(group, dimmed);
  if (
    was === undefined ||
    was === dimmed ||
    typeof group.animate !== 'function'
  ) {
    return;
  }
  const timing = getComputedStyle(group);
  const duration = cssTimeMs(timing.transitionDuration);
  const dimmedOpacity = dataVars['--opacity-data-dimmed'];
  const previous = was ? dimmedOpacity : FULL_EMPHASIS;
  const next = dimmed ? dimmedOpacity : FULL_EMPHASIS;
  for (const element of [group, ...canvases]) {
    const running = element
      .getAnimations()
      .filter(animation => animation.id === FADE);
    const from =
      running.length > 0 ? getComputedStyle(element).opacity : previous;
    for (const animation of running) {
      animation.cancel();
    }
    if (duration > 0) {
      element.animate([{opacity: from}, {opacity: next}], {
        duration,
        easing: timing.transitionTimingFunction,
        id: FADE,
      });
    }
  }
}

/** One series in the layer, in `series` order. */
export interface SeriesLayerEntry {
  readonly uid: string;
  readonly role: SeriesPaintRole;
  /** The series whose emphasis a linked utility mark takes. */
  readonly owner?: string;
  readonly element: ReactNode;
}

export interface SeriesLayerProps {
  readonly entries: readonly SeriesLayerEntry[];
  readonly store: SeriesHighlightStore;
  /** The items that target series, or null where the highlight does not apply. */
  readonly items: readonly HighlightItem[] | null;
}

export function SeriesLayer({entries, store, items}: SeriesLayerProps) {
  const sources = useSyncExternalStore(
    store.subscribe,
    store.getSources,
    store.getSources,
  );
  const target = items ? resolveHighlightTarget(sources, items) : null;
  const byUid = new Map(entries.map(entry => [entry.uid, entry]));
  // A new callback on each render, so React calls it on every commit that
  // can change the groups' classes, and their overlay canvases copy them.
  const syncGroup = (dimmed: boolean) => (group: SVGGElement | null) => {
    if (group) {
      overlayCanvasHook.groups.add(group);
      fadeEmphasis(group, overlayCanvasHook.sync?.(group) ?? [], dimmed);
    }
  };
  return seriesPaintOrder(entries, target).map(uid => {
    const entry = byUid.get(uid);
    if (!entry) {
      return null;
    }
    const emphasisOf = entry.owner ?? entry.uid;
    const takesEmphasis = entry.role !== 'free';
    const dimmed = target != null && takesEmphasis && !target.has(emphasisOf);
    const raised = target != null && takesEmphasis && target.has(uid);
    return (
      <g
        key={uid}
        ref={syncGroup(dimmed)}
        {...(items != null
          ? stylex.props(
              styles.emphasis,
              dimmed && styles.dimmed,
              raised && styles.raised,
            )
          : {})}>
        {entry.element}
      </g>
    );
  });
}
