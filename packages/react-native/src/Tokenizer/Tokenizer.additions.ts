// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Tokenizer (rn-library.md section 4; authored by A §1.2: upstream has no components/Tokenizer.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Tokenizer',
  /** The text field: the one element a screen reader reaches (input fields route base props to their control). */
  baseTarget: 'control',
  webOnly: {
    onOpenChange: 'new in core 0.7.17; not offered here yet',
  },
  slots: {
    /** One leading glyph by shared icon name (core: ReactNode | IconType). */
    startIcon: 'icon',
    /** Trailing parts in the input row: a count, a ghost IconButton (one or two). */
    endContent: 'content',
    /** Words shown when a query matched nothing (core's ReactNode; a link or create row stays on the web). */
    emptySearchText: 'text',
  },
  divergesFromUpstream: {
    startIcon: 'icon slot declared ahead of upstream, DECISIONS A1',
  },
  /**
   * core is generic over the item type T, which no contract can express; upstream would leave the value, the change
   * callback and the source out (named generics are not portable). Items are a portable `{id, label}` record here,
   * and the search source, whose methods return promises, is the library type imported below (DECISIONS I2).
   */
  typeOverrides: {
    searchSource: 'TokenizerSearchSource',
    value: 'TokenizerItem[]',
    onChange: '(items: TokenizerItem[], change: TokenizerChange) => void',
  },
  types: {
    TokenizerItem: {
      id: {type: {kind: 'string'}},
      label: {type: {kind: 'string'}},
    },
    TokenizerChange: {
      type: {
        type: {kind: 'enum', values: ['add', 'create', 'remove', 'reorder']},
      },
      item: {type: {kind: 'named', name: 'TokenizerItem'}},
    },
  },
  /** `search(query, context)` and `bootstrap()` return promises; no portable record carries a function that returns a value. */
  typeImports: {TokenizerSearchSource: 'Tokenizer/TokenizerSearchSource'},
  /**
   * `presentation` is core's stable prop with core's default, 'adaptive' (main d34fe915): the sheet on a compact touch
   * screen, the anchored menu with a mouse or trackpad pointer or on a wide window.
   */
};
