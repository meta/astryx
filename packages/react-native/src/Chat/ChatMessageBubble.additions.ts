// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatMessageBubble (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ChatMessageBubble.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatMessageBubble',
  /** The bubble column (name, painted bubble, metadata); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** Bubble content: a string is rendered as B16 Markdown; elements are drawn as given. */
    children: 'content',
    /** Sender name above the bubble, aligned with its text padding. */
    name: 'content',
    /** Metadata below the bubble, aligned with its text padding. */
    metadata: 'content',
  },
  sameMeaning: {
    children: "the component's content (the bubble body), as on the web",
    name: 'the sender name drawn above the bubble, as on the web (not a form field name)',
  },
  /** core's SizeValue mixes dp with CSS strings; the documented full-column use (`width="100%"`) is the portable value. */
  projections: {width: {fill: '100%'}},
  divergesFromUpstream: {
    tone: 'Core paints both senders `color.neutral` and leaves the per-sender colour to themes (its `user`/`assistant` styles); a person-to-person thread needs your bubbles in the accent',
    hasTail:
      'Core draws the run shape with corner radii only; a tail on the last bubble of a run, drawn by the bubble and following the reading direction',
  },
  libraryProps: {
    tone: {
      type: {kind: 'enum', values: ['neutral', 'accent', 'sender']},
      optional: true,
      doc: "The filled bubble's colour: `neutral` (default, core's look for both senders), `accent` (the accent fill with on-accent words), or `sender` (the user's bubbles in the accent, everyone else's neutral). A ghost bubble stays transparent.",
    },
    hasTail: {
      type: {kind: 'boolean'},
      optional: true,
      doc: "Draws a tail at the bubble's bottom corner on the sender's side (the inline end for the user, the inline start for others; it follows right-to-left), in the bubble's fill. Put it on the last bubble of a run. Not drawn on a ghost or system bubble.",
    },
  },
};
