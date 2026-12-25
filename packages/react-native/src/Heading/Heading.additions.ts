// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Heading (rn-library.md section 4). The upstream object, packages/native/src/components/Heading.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged;
// nothing is added. Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Heading',
  baseTarget: 'root',
  doc: {file: 'Text/Heading'},
  slots: {children: 'text'},
  sameMeaning: {children: "the component's content, as on the web"},
  webOnly: {
    display: 'CSS display; native layout places text by its container',
    wordBreak: 'CSS line breaking; native text breaks by platform rules',
    textWrap: 'CSS text wrapping; native text wraps by platform rules',
    hasCapsize: 'web text-box trimming of CSS line height',
  },
};
