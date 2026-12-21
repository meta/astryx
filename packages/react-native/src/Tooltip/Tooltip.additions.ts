// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Tooltip (rn-library.md section 4; A §1.2). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Tooltip',
  doc: {file: 'Tooltip/Tooltip', component: 'Tooltip'},
  /** The wrapper View around the trigger children is the anchor; `id`/`isHidden` land on it. */
  baseTarget: 'trigger',
  slots: {
    /** The trigger the tooltip describes: one control (Button, IconButton, Avatar in later batches) or any view. */
    children: 'content',
    /** The tooltip words: a string (drawn as supporting text) or inline Text; never a press target (core best practice). */
    content: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
};
