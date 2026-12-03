// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file valueOnlyOptIn.ts
 * @input InternalConfig
 * @output hasValueOnlyOptIn and findDisallowedOptIns: which operators opt in
 *   to value-only matches
 * @position Internal to PowerSearch: read by the source and the development
 *   warnings, with no value-only matching code of its own
 */

import type {InternalConfig} from './useInternalConfig';

/** Whether a field that allows value matches has an operator that opts in. */
export function hasValueOnlyOptIn(config: InternalConfig): boolean {
  return config
    .getVisibleFields()
    .some(
      field =>
        field.isValueMatchAllowed !== false &&
        field.operators.some(operator => operator.isValueOnlyMatchAllowed),
    );
}

/** The opted-in operators a field may not use: its value matches are off. */
export function findDisallowedOptIns(
  config: InternalConfig,
): ReadonlyArray<{field: string; operator: string}> {
  return config
    .getVisibleFields()
    .flatMap(field =>
      field.isValueMatchAllowed === false
        ? field.operators
            .filter(operator => operator.isValueOnlyMatchAllowed === true)
            .map(operator => ({field: field.key, operator: operator.key}))
        : [],
    );
}
