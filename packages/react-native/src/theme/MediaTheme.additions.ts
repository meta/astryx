// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for MediaTheme (rn-library.md section 4; A §1.2). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'MediaTheme',
  /** No view of its own; `id`/`isHidden` land on the boundary View it renders only when they are given. */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
};
