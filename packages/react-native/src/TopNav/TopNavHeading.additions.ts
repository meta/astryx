// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TopNavHeading (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TopNavHeading',
  /** The heading block (its link, trigger or plain frame). */
  baseTarget: 'root',
  slots: {logo: 'content', headerEndContent: 'content', menu: 'content'},
  webOnly: {
    as: 'a web link element type (LinkProvider’s `component`); routing goes through LinkProvider’s opener',
  },
};
