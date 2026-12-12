// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Typeahead/internal/searchSource.ts
 * @input The shared search types (src/internal/searchSource)
 * @output TypeaheadValue, the value type of BaseTypeahead and Typeahead
 * @position Imported by the two generated contracts through `typeImports` (core's `T | null` admits null, which no
 *   portable record carries). The search source and item types are the shared ones in src/internal/searchSource.
 */
import type {SearchableItem} from '../../internal/searchSource';

/** The selected item, or null when nothing is selected. */
export type TypeaheadValue = SearchableItem | null;
