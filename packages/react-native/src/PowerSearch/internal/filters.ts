// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/PowerSearch/internal/filters.ts
 * @input The PowerSearch config, a filter, and lengths
 * @output Lookups (field by key, operator by key, the default operator, the nearest editable filter after a removal) and the token words: core's
 *   `formatFilterValue` for the portable value types (a string as typed, an enum value by its label) cut to fit
 * @position Shared by PowerSearch, PowerSearchToken and PowerSearchFilterEditor (batch B13). Core's helpers are not
 *   vendored; the rules here follow PowerSearchToken.tsx: the value gets `maxLength` less the field and operator labels,
 *   never under 10 characters, and is cut with an ellipsis.
 */
import type {
  PowerSearchConfig,
  PowerSearchField,
  PowerSearchFilter,
  PowerSearchFilterValue,
  PowerSearchOperator,
} from '../PowerSearch.contract';

export const POWER_SEARCH_MIN_VALUE_LENGTH = 10;
const ELLIPSIS = '…';

export function findField(
  config: PowerSearchConfig,
  key: string,
): PowerSearchField | undefined {
  return config.fields.find(field => field.key === key);
}

export function findOperator(
  field: PowerSearchField,
  key: string,
): PowerSearchOperator | undefined {
  return field.operators.find(operator => operator.key === key);
}

/** The field's default operator, else its first. */
export function defaultOperator(
  field: PowerSearchField,
): PowerSearchOperator | undefined {
  return (
    (field.defaultOperator !== undefined
      ? findOperator(field, field.defaultOperator)
      : undefined) ?? field.operators[0]
  );
}

/** A new filter for a field, with its default operator and an empty value. */
export function draftFilter(field: PowerSearchField): PowerSearchFilter {
  const operator = defaultOperator(field);
  return {
    field: field.key,
    operator: operator?.key ?? '',
    value: {type: operator?.value.type ?? 'string', value: ''},
  };
}

/** Cuts words to `length` characters (graphemes counted as code points), ending with an ellipsis. */
export function cut(words: string, length: number): string {
  const characters = Array.from(words);
  return characters.length <= length
    ? words
    : `${characters.slice(0, Math.max(1, length - 1)).join('')}${ELLIPSIS}`;
}

/** The value's words: a string as typed, an enum value by its label (the raw value when the label is unknown). */
export function valueWords(
  operator: PowerSearchOperator | undefined,
  value: PowerSearchFilterValue,
): string {
  if (value.type === 'enum') {
    return (
      operator?.value.values?.find(option => option.value === value.value)
        ?.label ?? value.value
    );
  }
  return value.value;
}

/** Core PowerSearchToken: the room left for the value. */
export function valueLength(
  maxLength: number,
  field: PowerSearchField,
  operatorLabel: string,
): number {
  return Math.max(
    maxLength -
      Array.from(field.label).length -
      Array.from(operatorLabel).length,
    POWER_SEARCH_MIN_VALUE_LENGTH,
  );
}

/**
 * After a removal at `removedIndex`, the nearest remaining editable filter, preferring the one after it on a tie (core
 * `nearestEditableIndex`); undefined when none is editable.
 */
export function nearestEditableIndex(
  next: ReadonlyArray<PowerSearchFilter>,
  removedIndex: number,
): number | undefined {
  let nearest: number | undefined;
  next.forEach((filter, at) => {
    if (filter.isReadOnly === true) {
      return;
    }
    if (nearest === undefined) {
      nearest = at;
      return;
    }
    const distance = Math.abs(at - removedIndex);
    const best = Math.abs(nearest - removedIndex);
    if (
      distance < best ||
      (distance === best && at >= removedIndex && nearest < removedIndex)
    ) {
      nearest = at;
    }
  });
  return nearest;
}
