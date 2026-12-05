// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableFallbackWarning.ts
 * @input Why Table ignores a fallback plugin
 * @output The development warning for an ignored fallback plugin
 * @position Loaded with the fallback plugins, not with Table, so a Table
 *   without them carries none of the message text
 */

import {useDevWarningPerMessage} from '../../../hooks/useDevWarning';
import type {TableFallbackWarningProps} from '../../tableFallbacks';

/** Warns once in development about each ignored fallback plugin. */
export function TableFallbackWarning({
  mode,
  duplicates,
}: TableFallbackWarningProps): null {
  useDevWarningPerMessage(
    'Table',
    mode === 'children'
      ? 'Children mode ignores fallback plugins.'
      : `Only the first ${[...new Set(duplicates)].join(', ')} fallback plugin applies.`,
    mode === 'children' || duplicates.length > 0,
  );
  return null;
}
