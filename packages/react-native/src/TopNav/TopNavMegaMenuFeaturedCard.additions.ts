// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TopNavMegaMenuFeaturedCard (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TopNavMegaMenuFeaturedCard',
  /** The card frame. */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {
    children: 'custom content drawn below the card’s body, as on the web',
  },
};
