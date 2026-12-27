// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file DateRangeSheet.tsx
 * @input Uses DateRangeSheetFrame through the shared module loader
 * @output Exports DateRangeSheet, the host of the range picker's bottom
 *   sheet, and loadDateRangeSheet and isDateRangeSheetLoaded, which the
 *   trigger's intent and its open call use
 * @position Internal surface host for DateRangeInput
 *
 * The host renders nothing until the sheet has loaded, so the sheet and the
 * touch modules it needs stay out of the page's first load. It renders
 * nothing on the server or while the page hydrates.
 */

import {useSyncExternalStore, type ReactElement} from 'react';
import {warnOnce} from '../utils/devWarning';
import {createModuleLoader} from '../utils/moduleLoader';
import type * as FrameModule from './DateRangeSheetFrame';
import type {DateRangeSheetProps} from './DateRangeSheetFrame';

export type {DateRangeSheetProps};

const frame = createModuleLoader<typeof FrameModule>(
  async () => import('./DateRangeSheetFrame'),
  {
    onLoadFailure: () =>
      warnOnce(
        'date-range-input:sheet-load-failed',
        'DateRangeInput',
        'The date range sheet could not load. The next open tries again.',
      ),
  },
);

const readFrame = (): typeof FrameModule | null => frame.loaded();
const readNoFrame = (): null => null;

/**
 * Loads the sheet and resolves whether it loaded. A failed load warns once
 * and is not kept, so the next intent or open asks again.
 */
export async function loadDateRangeSheet(): Promise<boolean> {
  return frame.tryLoad();
}

/** True once the sheet has loaded. */
export function isDateRangeSheetLoaded(): boolean {
  return frame.loaded() != null;
}

export function DateRangeSheet(
  props: DateRangeSheetProps,
): ReactElement | null {
  const loaded = useSyncExternalStore(frame.subscribe, readFrame, readNoFrame);
  if (loaded == null) {
    return null;
  }
  const {DateRangeSheetFrame} = loaded;
  return <DateRangeSheetFrame {...props} />;
}
