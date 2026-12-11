// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file valueOnlyMatchLoader.ts
 * @input valueOnlyMatches, imported on first intent
 * @output loadValueOnlyMatches, startValueOnlyMatchesLoad,
 *   getLoadedValueOnlyMatches, hasValueOnlyOptIn, findDisallowedOptIns,
 *   ValueOnlyPending; the load is Core's shared module loader
 * @position Internal to PowerSearch: the eager wiring of value-only matches.
 *   Their code loads when a person first shows intent on a field whose config
 *   opts an operator in, so a page that opts none in never loads it.
 */

import {createModuleLoader} from '../utils/moduleLoader';
import type {InternalConfig} from './useInternalConfig';
import type * as ValueOnlyMatches from './valueOnlyMatches';

export type ValueOnlyMatchModule = typeof ValueOnlyMatches;

/** A query still waiting on the module or on its sources. */
export interface ValueOnlyPending {
  query: {cancel(): void} | null;
  loading: object | null;
}

const importValueOnlyMatches = async () => import('./valueOnlyMatches');
const loader = createModuleLoader(importValueOnlyMatches);

/** Loads the module once. A failed load is tried again at the next intent. */
export async function loadValueOnlyMatches(): Promise<ValueOnlyMatchModule> {
  return loader.load();
}

/** Starts the load on a first intent; a failure waits for the next one. */
export function startValueOnlyMatchesLoad(): void {
  void loader.tryLoad();
}

export function getLoadedValueOnlyMatches(): ValueOnlyMatchModule | null {
  return loader.loaded();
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
