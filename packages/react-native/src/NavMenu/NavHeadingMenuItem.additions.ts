// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for NavHeadingMenuItem (rn-library.md section 4; A §1.2, §2.1). No core .doc.mjs: the contract beside it is
// hand-written, reduced from the vendored core source.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'NavHeadingMenuItem',
  doc: null,
  contractFrom: 'packages/core/src/NavMenu/NavHeadingMenuItem.tsx',
  /** The menuitem row. */
  baseTarget: 'root',
  slots: {icon: 'icon'},
  callbacks: ['onClick'],
  sameMeaning: {onClick: 'a press, as in Compose'},
  webOnly: {
    xstyle: 'web styling input',
    className: 'web styling input',
    style: 'web styling input',
    ref: 'web element reference',
  },
};
