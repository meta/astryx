// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for NavIcon (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'NavIcon',
  /** The circular container. */
  baseTarget: 'root',
  /** Core takes an Icon element (any icon-sized node); kept as child content. */
  slots: {icon: 'content'},
};
