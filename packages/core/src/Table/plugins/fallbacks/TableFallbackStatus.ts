// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableFallbackStatus.ts
 * @input Why Table ignores a fallback plugin, and the loading fallback
 * @output The development warning for an ignored fallback plugin, and the
 *   loading announcement
 * @position Loaded with the fallback plugins, not with Table, so a Table
 *   without them carries none of the message text
 */

import {use, type RefObject} from 'react';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../../../i18n/useComponentTranslator';
import english from '../../../i18n/generated-english/Table/plugins/fallbacks/TableFallbackStatus.generated';
import {useBusyAnnouncement} from '../../../hooks/useBusyAnnouncement';
import {useDevWarningPerMessage} from '../../../hooks/useDevWarning';
import type {TableFallbackStatusProps} from '../../tableFallbacks';
import {TableRuntimeContext} from '../../tableRuntime';

const NO_ELEMENT: RefObject<Element | null> = {current: null};

registerEnglishFallback(english);

/**
 * Warns once in development about each ignored fallback plugin. Announces
 * each busy start of the loading fallback once, unless an incremental-loading
 * command is busy as it begins and announces it.
 */
export function TableFallbackStatus({
  mode,
  set: {declared, fallbacks},
  isOwnedElsewhere,
}: TableFallbackStatusProps): null {
  const t = useComponentTranslator();
  // Every later declaration of a kind, even the same plugin listed again.
  const kinds = declared.map(fallback => fallback.kind);
  const duplicates = kinds.filter((kind, index) => kinds.indexOf(kind) < index);
  // Rendered inside the Table, whose scroll area holds the announcement's
  // element.
  const elementRef = use(TableRuntimeContext)?.viewport ?? NO_ELEMENT;
  const isBusy = mode === 'data' && fallbacks.loading?.isLoading === true;
  useDevWarningPerMessage(
    'Table',
    mode === 'children'
      ? 'Children mode ignores fallback plugins.'
      : `Only the first ${[...new Set(duplicates)].join(', ')} fallback plugin applies.`,
    mode === 'children' || duplicates.length > 0,
  );
  useBusyAnnouncement(
    isBusy,
    t('@astryx.table.loading'),
    elementRef,
    isOwnedElsewhere,
  );
  return null;
}
