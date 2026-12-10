// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for PageDots (rn-library.md section 4; A §1.2). PORTED from core Pagination's dots variant (names,
// types and defaults kept); `variant` and an optional `onChange` are library additions. The contract beside it is
// hand-written because core documents the dots inside Pagination, not as a component of their own.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'PageDots',
  doc: null,
  contractFrom: 'packages/core/src/Pagination/Pagination.doc.mjs',
  /** The indicator row (one adjustable element when it has onChange); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  callbacks: ['onChange'],
  sameMeaning: {
    onChange: 'the page the reader moved to, as in core Pagination',
  },
};
