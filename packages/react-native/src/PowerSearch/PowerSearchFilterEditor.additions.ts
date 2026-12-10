// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for PowerSearchFilterEditor (rn-library.md section 4; A §1.2). No core .doc.mjs: the contract beside it is
// hand-written, reduced from the vendored core source.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'PowerSearchFilterEditor',
  doc: null,
  contractFrom: 'packages/core/src/PowerSearch/PowerSearchFilterEditor.tsx',
  /** The editor's container (operator, value, actions); `id`/`isHidden` land on it. */
  baseTarget: 'container',
  callbacks: ['onSave', 'onCancel'],
};
