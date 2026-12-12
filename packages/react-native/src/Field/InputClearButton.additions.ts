// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for InputClearButton (rn-library.md section 4; A §1.2, §2.1). No core .doc.mjs: the contract beside it is
// hand-written, reduced from the vendored core source.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'InputClearButton',
  doc: null,
  contractFrom: 'packages/core/src/Field/InputClearButton.tsx',
  baseTarget: 'root',
  callbacks: ['onClick'],
  sameMeaning: {onClick: 'a press, as in Compose'},
  webOnly: {
    xstyle: 'web styling input',
    iconClassName: 'web styling input (class names on the glyph)',
  },
};
