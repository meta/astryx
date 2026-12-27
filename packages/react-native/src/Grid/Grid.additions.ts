// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Grid (rn-library.md section 4; authored by A §1.2: upstream has no components/Grid.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Grid',
  baseTarget: 'container',
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  /**
   * Core's `number | {minWidth, max?, repeat?}` mixes kinds, which the portable contract cannot carry (no Swift or Kotlin
   * form), so the contract keeps the numeric arm. GridProps (Grid.tsx) restates `columns` as `number | GridColumns`
   * (auto-fit columns): the object is as many tracks of at least `minWidth` dp as fit the
   * measured width (at most `max`), `repeat: 'fit'` letting a short last row's items stretch.
   */
  typeOverrides: {columns: 'number'},
  types: {
    GridColumns: {
      minWidth: {
        type: {kind: 'number'},
        doc: 'The least width of a column in dp; as many columns as fit the grid width.',
      },
      max: {
        type: {kind: 'number'},
        optional: true,
        doc: 'At most this many columns.',
      },
      repeat: {
        type: {kind: 'enum', values: ['fill', 'fit']},
        optional: true,
        doc: "'fill' (default) keeps empty tracks so every column keeps its width; 'fit' drops them when there are fewer items than columns, so the items stretch.",
      },
    },
  },
};
