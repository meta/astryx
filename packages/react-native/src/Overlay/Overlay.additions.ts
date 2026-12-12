// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Overlay (rn-library.md section 4; A §1.2). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Overlay',
  /** The root View holds the base content and the scrim; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The overlay content inside the scrim: compact actions or labels (Button, Text, Badge in later batches); one or many. */
    content: 'content',
    /** The base surface the overlay sits on: an image, video poster, card or media view; one or many. */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
  /** core's `'dark' | 'light' | false` mixes strings and a boolean, which has no portable form; `none` is the web's `false`. */
  projections: {scrim: {dark: 'dark', light: 'light', none: 'false'}},
};
