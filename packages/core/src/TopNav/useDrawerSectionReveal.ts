// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useDrawerSectionReveal.ts
 * @input Whether a TopNav drawer section is expanded
 * @output Exports useDrawerSectionReveal: the section's region ref, the
 *   callback that measures a change before it commits, and whether the region
 *   is hidden
 * @position Internal to TopNav; TopNavMenu and TopNavMegaMenu use it in drawer
 *   mode. The reveal itself is the shared motion/useLayoutReveal.
 */

import {useMemo, useRef, type RefObject} from 'react';
import {createAnimatedLayout} from '../motion/animatedLayout';
import {useLayoutReveal} from '../motion/useLayoutReveal';

export interface DrawerSectionReveal {
  /** The section's items region. */
  regionRef: RefObject<HTMLDivElement | null>;
  /** Pass to `LayoutChangeSnapshot` with `isExpanded` as its value. */
  measureBefore: () => void;
  /** True once a collapse has played its exit. */
  isHidden: boolean;
}

/**
 * A per-frame height change would lay out every section below on every frame.
 * The shared reveal lays them out once and glides them there, and the region
 * reveals or conceals by its edge. The area is the nearest nav, native or ARIA
 * dialog around the section, so every section that moves is in it.
 */
export function useDrawerSectionReveal(
  isExpanded: boolean,
): DrawerSectionReveal {
  const regionRef = useRef<HTMLDivElement>(null);
  const layout = useMemo(
    () =>
      createAnimatedLayout(
        () =>
          regionRef.current?.parentElement?.closest(
            'dialog, [role="dialog"], nav',
          ) ?? null,
      ),
    [],
  );
  const {measureBefore, isExiting} = useLayoutReveal(
    isExpanded,
    layout,
    regionRef,
  );
  return {regionRef, measureBefore, isHidden: !isExpanded && !isExiting};
}
