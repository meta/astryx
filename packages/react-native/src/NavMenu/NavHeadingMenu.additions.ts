// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for NavHeadingMenu (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'NavHeadingMenu',
  doc: {file: 'NavMenu/NavMenu'},
  /** The menu container. */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: 'the menu’s rows, as on the web'},
  /** Core's `number | string` (dp or a CSS length) keeps its numeric arm (DECISIONS I2); the CSS-length arm is lost. */
  typeOverrides: {minWidth: 'number'},
};
