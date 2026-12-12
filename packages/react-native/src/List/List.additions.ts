// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for List (rn-library.md section 4; authored by A §1.2: upstream has no components/List.ts).
// Its contract is the `.contract.ts` beside it.
// Library additions ahead of core 0.7.17 (recorded in List's gaps): `density` gains `table` (the rows take Item's table
// density), and List takes `separatorInset` ('full' | 'text' | 'content' | 'auto' | 'none'), `variant` ('plain' |
// 'insetGrouped': iOS Settings' grouped list), `footer`, `separatorColor` ('auto' | 'border') and `rowMinHeight` (the rows' minimum height, raised to the touch
// target) beside its contract props
// (List.tsx ListLibraryProps). The contract generator only types props core documents, so these are not in LIST_CONTRACT;
// they are declared and documented on the component.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'List',
  /** The list View (role list) that holds the header and the rows; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {children: 'content', header: 'content'},
  sameMeaning: {children: "the list's ListItem rows, as on the web"},
  divergesFromUpstream: {
    density:
      "Core 0.7.17 has compact, balanced and spacious; 'table' gives every row Item's table density (iOS cell inset and scaled minimum height)",
    itemHeight:
      'Core has no data mode; exact row heights (one number, or one per item) let the recycling engine place rows with no measuring',
    itemType:
      'Core has no data mode; row kinds keep each kind of row in its own recycled views',
  },
  /**
   * Data-mode sizing and reuse. Both take a callback that returns a value, which no portable record expresses, so their
   * types are imported (the contract records an item of unknown type; List.tsx types them per item).
   */
  libraryProps: {
    itemHeight: {
      type: {kind: 'named', name: 'ListItemHeight'},
      optional: true,
      doc: "Row heights with no measuring: one number for every row, or a function that gives each item's row its exact height. A result that is not a finite number of at least 0 measures that row instead. Unset: rows are measured. Applies while the List is its own scroller.",
    },
    itemType: {
      type: {kind: 'named', name: 'ListItemType'},
      optional: true,
      doc: 'The kind of row an item draws: a row reuses views only from rows of the same kind (a header row never becomes a photo row). Unset: one kind. Applies while the List is its own scroller.',
    },
  },
  typeImports: {
    ListItemHeight: 'List/internal/itemSizing',
    ListItemType: 'List/internal/itemSizing',
  },
  /** Data mode only: in flow inside a parent's scroll, or with children, the List forwards no handle (the ref stays null). */
  handle: {
    name: 'ListHandle',
    doc: "the List's own scroller in data mode: scrollToOffset, scrollToIndex, scrollToEnd",
  },
  /** core's density union plus the library's `table` (see divergesFromUpstream). */
  typeOverrides: {density: "'compact' | 'balanced' | 'spacious' | 'table'"},
  webOnly: {
    /**
     * Core's `start` numbers an ordered list (listStyle="decimal"). Upstream's reader leaves `listStyle` web-only (its
     * name ends in `Style`, read as a web styling input), so this library draws no markers and `start` has no effect.
     */
    start:
      "applies only with listStyle='decimal', which upstream's contract reader leaves web-only",
  },
};
