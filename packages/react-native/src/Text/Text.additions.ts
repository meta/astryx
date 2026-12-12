// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Text (rn-library.md section 4). The upstream object, packages/native/src/components/Text.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged, plus the
// library's status colours (`color` success/warning/error/info). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Text',
  baseTarget: 'root',
  slots: {children: 'text'},
  sameMeaning: {children: "the component's content, as on the web"},
  webOnly: {
    display: 'CSS display; native layout places text by its container',
    wordBreak: 'CSS line breaking; native text breaks by platform rules',
    textWrap: 'CSS text wrapping; native text wraps by platform rules',
    hasCapsize: 'web text-box trimming of CSS line height',
  },
  divergesFromUpstream: {
    hasShrinkToFit:
      "for a long single-word heading, a metric figure: the web shrinks no text; SwiftUI's .minimumScaleFactor can, so a line that must stay whole (with maxLines) shrinks to fit instead of cutting (React Native's shrink prop, set only through the platform layer)",
    minimumScale:
      'The smallest share of the type size hasShrinkToFit may shrink to (SwiftUI minimumScaleFactor)',
    maxFontSizeMultiplier:
      "an app's fixed-height rows: a mini player, a calendar disc: the web has no text-size setting to limit; React Native's own maxFontSizeMultiplier, passed on, with the line height kept to the limited size (React Native 0.88 Android limits only the font size)",
    color:
      "for status text: core's Text colours stop at primary, secondary, disabled, placeholder and accent; a status line (a passed check, an overdue total) on the web takes a CSS colour, which React Native Text has no class for, so `color` also takes the status roles success, warning, error and info (the theme's textSuccess … textInfo tokens)",
  },
  libraryValues: {color: ['success', 'warning', 'error', 'info']},
  libraryProps: {
    hasShrinkToFit: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Shrinks the words to fit in maxLines (1 when maxLines is 0) instead of cutting them with an ellipsis, down to minimumScale of the size. For a heading or figure that must stay whole; body text should wrap.',
    },
    minimumScale: {
      type: {kind: 'number'},
      optional: true,
      doc: 'The smallest share of the size hasShrinkToFit may shrink to, from 0.1 to 1. Default 0.6.',
    },
    maxFontSizeMultiplier: {
      type: {kind: 'number'},
      optional: true,
      doc: "The app's own limit on how far the text size grows these words (React Native's maxFontSizeMultiplier; 1 or more, smaller values are ignored). The line height grows with the limited size too. Default: the surrounding owner's limit, else none. The library sets no limit of its own.",
    },
  },
};
