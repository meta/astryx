// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatMessageBubble.doc.mjs) with this library's additions (./ChatMessageBubble.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream:
//   tone (Core paints both senders `color.neutral` and leaves the per-sender colour to themes (its `user`/`assistant` styles); a person-to-person thread needs your bubbles in the accent)
//   hasTail (Core draws the run shape with corner radii only; a tail on the last bubble of a run, drawn by the bubble and following the reading direction)
// library additions (core does not document them; offered on iOS and Android): tone, hasTail
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ChatMessageBubble core contract: shared by iOS and Android. */
export interface ChatMessageBubbleCoreProps extends AstryxSharedBaseProps {
  /** Bubble content: text, Markdown, or any ReactNode. */
  children: React.ReactNode;
  /** Visual variant. 'filled' renders sender-colored background (default). 'ghost' renders transparent background but keeps padding for alignment. */
  variant?: 'filled' | 'ghost';
  /** Sender name rendered above the bubble, aligned with bubble text padding. Use on the first bubble in a message. Non-rendering scalar values (null, undefined, booleans, and the empty string) omit the aligned wrapper; numeric 0 remains aligned. If the first content is raw (no bubble), use ChatMessage's `name` prop instead. */
  name?: React.ReactNode;
  /** Metadata content rendered below the bubble, aligned with bubble text padding. Use on the last bubble in a message. Non-rendering scalar values (null, undefined, booleans, and the empty string) omit the aligned wrapper; numeric 0 remains aligned. If the last content is raw (no bubble), use ChatMessage's `metadata` prop instead. */
  metadata?: React.ReactNode;
  /** Position within a multi-bubble group. Controls corner radius reduction on the sender side. Leave unset for standalone bubbles (full radius). */
  group?: 'first' | 'middle' | 'last';
  /** Width of the bubble (number = pixels, string = used as-is). When set, replaces the default max(80%, 280px) width cap. Combine with variant="ghost" to let custom content (an artifact card, attachments) span the full message column. Native values: `fill` is the web's `"100%"`. */
  width?: 'fill';
  /** The filled bubble's colour: `neutral` (default, core's look for both senders), `accent` (the accent fill with on-accent words), or `sender` (the user's bubbles in the accent, everyone else's neutral). A ghost bubble stays transparent. */
  tone?: 'neutral' | 'accent' | 'sender';
  /** Draws a tail at the bubble's bottom corner on the sender's side (the inline end for the user, the inline start for others; it follows right-to-left), in the bubble's fill. Put it on the last bubble of a run. Not drawn on a ghost or system bubble. */
  hasTail?: boolean;
}

export const CHAT_MESSAGE_BUBBLE_CONTRACT: ContractData = {
  name: 'ChatMessageBubble',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['filled', 'ghost'],
      default: 'filled',
    },
    name: {kind: 'content', required: false},
    metadata: {kind: 'content', required: false},
    group: {kind: 'enum', required: false, values: ['first', 'middle', 'last']},
    width: {kind: 'enum', required: false, values: ['fill']},
    tone: {
      kind: 'enum',
      required: false,
      values: ['neutral', 'accent', 'sender'],
    },
    hasTail: {kind: 'boolean', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {width: {fill: '100%'}},
  webOnly: [],
  divergesFromUpstream: ['tone', 'hasTail'],
  typeOverrides: [],
};
