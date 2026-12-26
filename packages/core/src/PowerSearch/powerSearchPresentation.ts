// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useEffect, useRef} from 'react';
import {useAnnounce} from '../hooks/useAnnounce';
import {registerEnglishFallback} from '../i18n/englishFallback';
import english from '../i18n/generated-english/PowerSearch/powerSearchPresentation.generated';
import type {Locale} from '../i18n/types';
import type {TranslatorFn} from '../i18n/useTranslator';
import type {CalendarSystem} from '../utils/calendarSystem';
import {
  formatTokenLabel,
  formatTokenText,
  formatTokenValueText,
} from './formatTokenValue';
import {resolveOperatorLabel} from './resolveOperatorLabel';
import type {InternalConfig} from './useInternalConfig';
import type {
  PowerSearchChangeType,
  PowerSearchComponents,
  PowerSearchFilter,
  PowerSearchOperator,
} from './types';

registerEnglishFallback(english);

export function describeFilterToken(
  filter: PowerSearchFilter,
  config: InternalConfig,
  maxTokenLength: number,
  locale: Locale,
  calendar: CalendarSystem,
  t: TranslatorFn,
  timezoneID: string | undefined,
  isHydrating: boolean,
) {
  const fieldLabel = config.getField(filter.field)?.label ?? filter.field;
  const operator = config.getOperator(filter.field, filter.operator);
  const operatorLabel = operator ? resolveOperatorLabel(operator, t) : '';
  const label = formatTokenLabel(t, fieldLabel, operatorLabel);
  const value = operator
    ? formatTokenValueText(
        operator.value,
        filter.value,
        Math.max(maxTokenLength - fieldLabel.length - operatorLabel.length, 10),
        locale,
        calendar,
        t,
        timezoneID,
        !isHydrating,
      )
    : null;
  return {
    label,
    value,
    full: value == null ? label : formatTokenText(t, label, value),
  };
}

type OnChange = (
  filters: ReadonlyArray<PowerSearchFilter>,
  change: PowerSearchChangeType,
  index: number,
) => void;

/** Apply one editor result, returning a removed filter when there was one. */
export function commitFilterEdit(
  filters: ReadonlyArray<PowerSearchFilter>,
  onChange: OnChange,
  index: number | undefined,
  next: PowerSearchFilter | null,
) {
  if (index === undefined) {
    if (next != null) {
      onChange([...filters, next], 'add', filters.length);
    }
  } else if (next != null) {
    const updated = [...filters];
    updated[index] = next;
    onChange(updated, 'edit', index);
  } else {
    onChange(
      filters.filter((_, i) => i !== index),
      'remove',
      index,
    );
    return filters[index];
  }
  return undefined;
}

export function commitsWithoutEditor(
  operator: PowerSearchOperator | undefined,
  components: PowerSearchComponents | undefined,
) {
  return operator?.value.type === 'empty' && components?.empty?.Editor == null;
}

export function commitEmptyFilter(
  filters: ReadonlyArray<PowerSearchFilter>,
  onChange: OnChange,
  field: string,
  operator: string,
  index?: number,
) {
  commitFilterEdit(filters, onChange, index, {
    field,
    operator,
    value: {type: 'empty'},
  });
}

export function clearEditableFilters(
  filters: ReadonlyArray<PowerSearchFilter>,
  onChange: OnChange,
): boolean {
  const index = filters.findIndex(filter => !filter.isReadOnly);
  if (index < 0) {
    return false;
  }
  onChange(
    filters.filter(filter => filter.isReadOnly),
    'remove',
    index,
  );
  return true;
}

export function clearAllAnnouncement(
  filters: ReadonlyArray<PowerSearchFilter>,
  t: TranslatorFn,
): string {
  return filters.some(filter => filter.isReadOnly)
    ? t('@astryx.powersearch.editableFiltersRemoved')
    : t('@astryx.powersearch.allFiltersRemoved');
}

export function usePowerSearchResultCount(
  resultCount: number | string | undefined,
  t: TranslatorFn,
  isSheetOpen = false,
  defer?: (text: string) => void,
): string | null {
  const text =
    typeof resultCount === 'number'
      ? t('@astryx.powersearch.resultCount', {count: resultCount})
      : (resultCount ?? null);
  const announce = useAnnounce();
  const previousRef = useRef(text);
  // Effect: synchronizes the live region with the result count. Not a callback,
  // ref callback or CSS because the count is a controlled prop that changes
  // with no local event. The first total stays silent. A modal sheet announces
  // its own count; its closing frame defers this one.
  useEffect(() => {
    if (text === previousRef.current) {
      return;
    }
    previousRef.current = text;
    if (text != null && !isSheetOpen) {
      (defer ?? announce)(text);
    }
  }, [text, isSheetOpen, defer, announce]);
  return text;
}
