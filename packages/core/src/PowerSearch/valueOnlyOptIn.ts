// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file valueOnlyOptIn.ts
 * @input InternalConfig
 * @output hasValueOnlyOptIn and findDisallowedOptIns: which operators opt in
 *   to value-only matches; makeValueOnlyMatches and valueOnlyMatcherOf: the
 *   matcher a `PowerSearchValueOnlyMatches` value carries
 * @position Internal to PowerSearch: read by the source and the development
 *   warnings, with no value-only matching code of its own
 */

import type {PowerSearchValueOnlyMatches} from './types';
import type {InternalConfig} from './useInternalConfig';
import type {withValueOnlyMatches} from './valueOnlyMatches';

const MATCHER = Symbol.for(
  '@astryxdesign/core/power-search/value-only-matcher',
);

/** The matcher a `PowerSearchValueOnlyMatches` value carries. */
export interface ValueOnlyMatcher {
  readonly withValueOnlyMatches: typeof withValueOnlyMatches;
}

interface CarriedMatcher {
  readonly [MATCHER]?: ValueOnlyMatcher;
}

/** Wraps a matcher in the opaque value callers pass (valueOnlyMatches.ts). */
export function makeValueOnlyMatches(
  matcher: ValueOnlyMatcher,
): PowerSearchValueOnlyMatches {
  return Object.freeze(Object.defineProperty({}, MATCHER, {value: matcher}));
}

/** The matcher a config's `valueOnlyMatches` carries, or null. */
export function valueOnlyMatcherOf(
  value: PowerSearchValueOnlyMatches | undefined,
): ValueOnlyMatcher | null {
  return (value as CarriedMatcher | undefined)?.[MATCHER] ?? null;
}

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
