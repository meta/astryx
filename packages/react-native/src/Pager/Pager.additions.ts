// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Pager (rn-library.md section 4; A §1.2). LIBRARY ADDITION: core and lab have no paged container;
// the contract beside it is hand-written (pages numbered from 1 as in core Pagination).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Pager',
  doc: null,
  contractFrom: 'packages/core/src/Carousel/Carousel.doc.mjs',
  /** The pager frame (the gesture-owner touch frame around the paged scroller); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The pages, one child per page (many). */
    children: 'content',
  },
  callbacks: ['onPageChange'],
  sameMeaning: {children: "the component's content, as on the web"},
};
