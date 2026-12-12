// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SizeProvider (rn-library.md section 4; A §1.2, §2.1). No core .doc.mjs: the contract beside it is hand-written.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'SizeProvider',
  doc: null,
  contractFrom: 'packages/core/src/SizeContext/SizeContext.ts',
  /** No view of its own; `id`/`isHidden` land on the boundary View it renders only when they are given. */
  baseTarget: 'root',
  slots: {
    /** The subtree whose unsized parts (an Icon in a slot, later batches) draw at `size`; any content. */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
};
