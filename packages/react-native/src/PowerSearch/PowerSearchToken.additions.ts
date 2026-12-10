// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for PowerSearchToken (rn-library.md section 4; A §1.2). No core .doc.mjs: the contract beside it is
// hand-written, reduced from the vendored core source.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'PowerSearchToken',
  doc: null,
  contractFrom: 'packages/core/src/PowerSearch/PowerSearchToken.tsx',
  /** The token pill (B08 Token root); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  callbacks: ['onClick', 'onRemove'],
  sameMeaning: {onClick: 'a press, as in Compose'},
};
