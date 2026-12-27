// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Chat/ChatMessageMetadata.doc.mjs by A §1.2
// Added here: core Chat has no
// message-actions component — ChatMessageMetadata's `footer` is where core puts a copy button or reactions — so this is
// a small row meant for that slot (or ChatMessage `metadata`). It is drawn as core's Toolbar (a named row of separately
// usable controls); `label` and `isDisabled` keep core's names, `onCopy` is core CodeBlock's.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** A response's rating: Good, Bad, or none. */
export type ChatMessageFeedback = 'good' | 'bad' | null;

/** ChatMessageActions core contract: shared by iOS and Android. */
export interface ChatMessageActionsCoreProps extends AstryxSharedBaseProps {
  /** The row's name for screen readers (core Toolbar `label`). Defaults to the catalog's "Message actions". */
  label?: string;
  /** The message's text: shows Copy (through the clipboard capability; drawn only when an engine is available). */
  copyText?: string;
  /** Called after the text is on the clipboard (core CodeBlock `onCopy`). */
  onCopy?: () => void;
  /** Shows Regenerate and is called when it is pressed. */
  onRegenerate?: () => void;
  /** Shows Share and is called when it is pressed (the app opens its share sheet). */
  onShare?: () => void;
  /** The current rating; with `onFeedbackChange`, Good and Bad are toggle buttons (`thumbsUp`/`thumbsDown`). */
  feedback?: ChatMessageFeedback;
  /** Shows Good and Bad and is called with the next rating (a pressed toggle pressed again clears it: `null`). */
  onFeedbackChange?: (feedback: ChatMessageFeedback) => void;
  /** Turns every action off (while the reply is still being written). */
  isDisabled?: boolean;
  /** More actions after the presets (IconButtons, a version pager). */
  children?: React.ReactNode;
}

export const CHAT_MESSAGE_ACTIONS_CONTRACT: ContractData = {
  name: 'ChatMessageActions',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: false},
    copyText: {kind: 'string', required: false},
    onCopy: {kind: 'fn', required: false},
    onRegenerate: {kind: 'fn', required: false},
    onShare: {kind: 'fn', required: false},
    feedback: {kind: 'enum', required: false, values: ['good', 'bad']},
    onFeedbackChange: {kind: 'fn', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
