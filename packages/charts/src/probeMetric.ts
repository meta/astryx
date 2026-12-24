// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file probeMetric.ts
 * @input An initial value, and how to read and compare a value that a hidden
 *   probe element resolves
 * @output The value as the browser resolves it for the probe, and the ref
 *   callback that attaches the probe
 * @position Client-only; each chart part that needs a theme value renders its
 *   own small hidden probe and reads it through this hook
 */

'use client';

import {useCallback, useState} from 'react';
import {observeResize} from '@astryxdesign/core/utils';

/**
 * The value that `read` takes from the probe `probeRef` attaches to, read
 * once when the probe attaches and again whenever one of the probe's children
 * changes size. Until the first
 * read, and where `read` gives undefined, `initial` applies; an equal read
 * keeps the current value, so it re-renders nothing. `read` and `equals` must
 * keep their identity across renders.
 */
export function useProbeMetric<T>(
  initial: T,
  read: (probe: Element) => T | undefined,
  equals: (a: T, b: T) => boolean,
) {
  const [value, setValue] = useState(initial);
  const probeRef = useCallback(
    (probe: Element | null) => {
      if (!probe) {
        return;
      }
      const update = () => {
        const next = read(probe);
        if (next !== undefined) {
          setValue(previous => (equals(previous, next) ? previous : next));
        }
      };
      // Core's observer calls each new handler at once with an entry that has
      // no size. Those calls skip the read; the one read after them takes
      // the first value.
      const stops = Array.from(probe.children, child =>
        observeResize(child, entry => {
          if (entry.contentRect) {
            update();
          }
        }),
      );
      update();
      return () => stops.forEach(stop => stop());
    },
    [read, equals],
  );
  return {value, probeRef};
}
