// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file searchItemValues.ts
 * @input The items a value editor's typeahead or tokenizer picks
 * @output stringValueOf, stringListValueOf, entityListValueOf: the filter
 *   value each search-source value type stores for picked items
 * @position Internal to PowerSearch. The value editors and the value-only
 *   rows commit through these, so a row commits what its editor would store.
 */

import type {SearchableItem} from '../Typeahead/types';
import type {
  FilterValueEntityList,
  FilterValueString,
  FilterValueStringList,
} from './types';

export function stringValueOf(item: SearchableItem): FilterValueString {
  return {type: 'string', value: item.label};
}

export function stringListValueOf(
  items: ReadonlyArray<SearchableItem>,
): FilterValueStringList {
  return {type: 'string_list', value: items.map(item => item.label)};
}

/** An item's `auxiliaryData.photo` comes back as the entity's `photo`. */
export function entityListValueOf(
  items: ReadonlyArray<SearchableItem>,
): FilterValueEntityList {
  return {
    type: 'entity_list',
    value: items.map(item => {
      const aux = item.auxiliaryData as {photo?: string} | undefined;
      return {
        id: item.id,
        label: item.label,
        ...(aux?.photo ? {photo: aux.photo} : {}),
      };
    }),
  };
}
