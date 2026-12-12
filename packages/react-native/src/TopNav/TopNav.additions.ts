// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TopNav (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TopNav',
  /** The bar. */
  baseTarget: 'root',
  slots: {
    heading: 'content',
    startContent: 'content',
    children: 'content',
    centerContent: 'content',
    endContent: 'content',
  },
  sameMeaning: {
    children:
      'an alias for startContent (the bar’s navigation items), as on the web',
  },
};
