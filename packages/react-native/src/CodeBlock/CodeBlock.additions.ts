// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CodeBlock (rn-library.md section 4; authored by A §1.2: upstream has no components/CodeBlock.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CodeBlock',
  /** The block View (header, gutter, code); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The caller's controls before Copy: ghost sm IconButtons or Buttons, one or a few. */
    endContent: 'content',
  },
  /** `fit-content` and `100%` are the two widths every platform draws; other CSS widths stay on the web. */
  projections: {width: {content: 'fit-content', fill: '100%'}},
  divergesFromUpstream: {
    scrollable:
      "The block is the screen's vertical scroller, so its lines window against its own scroll; core's block always sits in the page's flow",
    scrollProps:
      "With scrollable: the screen's scroll-view props (insets, refresh, scroll events); React Native ScrollView props, not portable",
    firstLineNumber:
      'Line numbers continue from an earlier block when an app splits a long file into blocks; core always starts at 1',
  },
  libraryProps: {
    scrollable: {
      type: {kind: 'boolean'},
      optional: true,
      doc: "Fill the parent and be its vertical scroller: the header and the lines scroll together inside the block, and only the lines near what is in view mount (the block's line window follows its own scroll). For a screen whose whole body is one block (a source or JSON viewer): drop the screen's own ScrollView and give its props through `scrollProps`. `maxHeight` does not apply. Default false: the block sits in its parent's flow.",
    },
    scrollProps: {
      type: {kind: 'named', name: 'CodeBlockScrollProps'},
      optional: true,
      doc: "With `scrollable`: the scroll-view props a screen gives its body scroller (`contentInset`, `scrollIndicatorInsets`, `contentInsetAdjustmentBehavior`, `alwaysBounceVertical`, `refreshControl`, `contentContainerStyle`, `onScroll`, `onLayout` … and a ref to the scroll view; the router's `useScreenScrollProps()` result fits). The block's own scroll handling runs beside the given `onScroll`, `onLayout`, `onContentSizeChange`, `scrollEventThrottle` and ref, which all keep working.",
    },
    firstLineNumber: {
      type: {kind: 'number'},
      optional: true,
      doc: 'The number of the first line (default 1): line numbers, `highlightLines` and diff rows count from it, so blocks that split one long file keep its numbering.',
    },
  },
  typeOverrides: {
    /** core's `string | CodeLanguage` mixes a name with a tokenizer object; the built-in names are the portable part. */
    language: 'string',
    /** core's `number | string` mixes dp with CSS lengths; the number (dp) is the portable part. */
    maxHeight: 'number',
  },
  /** A syntax theme's colours are one colour or a `[light, dark]` pair, which no portable record expresses; imported. */
  typeImports: {
    SyntaxThemeDefinition: 'theme/syntaxTypes',
    CodeBlockScrollProps: 'CodeBlock/internal/scrollContainer',
  },
  webOnly: {
    startLineNumber:
      "core's name for the first line number; here `firstLineNumber` sets it",
    highlightMode:
      'web rendering strategy (CSS Highlight API ranges or spans); native text always draws spans',
    'data-testid': 'web test selector; native platforms use the base id',
  },
};
