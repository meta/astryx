// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatComposer.doc.mjs) with this library's additions (./ChatComposer.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream:
//   leadingAccessory (Messages' + sits outside the field, beside it; core has no slot outside the body. ChatComposerCapsule (the one-row Messages shape) takes it too)
// library additions (core does not document them; offered on iOS and Android): leadingAccessory
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ChatComposer core contract: shared by iOS and Android. */
export interface ChatComposerCoreProps extends AstryxSharedBaseProps {
  /** Called when the user submits a message. */
  onSubmit: (value: string) => void;
  /** Called when the user requests to stop generation. */
  onStop?: () => void;
  /** Whether the stop button is shown instead of the send button. */
  isStopShown?: boolean;
  /** Controlled input value. */
  value?: string;
  /** Change handler for controlled mode. */
  onChange?: (value: string) => void;
  /** Placeholder text shown when the input is empty. */
  placeholder?: string;
  /** Disables the composer. */
  isDisabled?: boolean;
  /** Visual density. */
  density?: 'compact' | 'balanced' | 'spacious';
  /** Resting elevation of the composer body. `low` (the default) keeps today's raised look: low at rest, bumping to med on hover / focus. `none` flattens it and draws a border. Keyboard focus in the editor adds the shared focus ring in either presentation; pointer focus does not add that ring. */
  elevation?: 'none' | 'low';
  /** Slot: collapsible drawer above the input: attachments, context chips, etc. Use ChatComposerDrawer. */
  drawer?: React.ReactNode;
  /** Slot: left-aligned header actions (attach, mention buttons). Use icon-only size="sm" buttons. */
  headerActions?: React.ReactNode;
  /** Slot: right-aligned contextual info in the header (context window usage, ProgressBar, supporting text). */
  headerContext?: React.ReactNode;
  /** Slot: custom input element. Replaces the default input. Use ChatComposerInput for trigger menus/tokens, or wire any input (plain textarea, rich editor) to the composition contract via useChatComposerContext(): read value/onChange/onSubmit/canSend and register a focus control on inputControlRef so body-click-to-focus works. */
  input?: React.ReactNode;
  /** Slot: left-aligned footer actions (model selector, etc). */
  footerActions?: React.ReactNode;
  /** Slot: actions to the left of the send button. */
  sendActions?: React.ReactNode;
  /** Slot: custom send button. Replaces the default send/stop button. */
  sendButton?: React.ReactNode;
  /** Status message rendered below (or above) the composer. */
  status?: {type: 'error' | 'warning'; message?: string};
  /** Where to render the status. */
  statusPosition?: 'top' | 'bottom';
  /** Content outside the composer body, on its leading side (Messages' + button): on the footer row's line here, centred on the one row in ChatComposerCapsule, and staying at the bottom as the body grows. Use a circular IconButton (`surface="glass"`), named and with a hint; its touch target stays at least 44 pt. */
  leadingAccessory?: React.ReactNode;
}

export const CHAT_COMPOSER_CONTRACT: ContractData = {
  name: 'ChatComposer',
  baseTarget: 'root',
  core: {
    onSubmit: {kind: 'fn', required: true},
    onStop: {kind: 'fn', required: false},
    isStopShown: {kind: 'boolean', required: false, default: false},
    value: {kind: 'string', required: false},
    onChange: {kind: 'fn', required: false},
    placeholder: {
      kind: 'string',
      required: false,
      default: 'Type a message...',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious'],
      default: 'balanced',
    },
    elevation: {
      kind: 'enum',
      required: false,
      values: ['none', 'low'],
      default: 'low',
    },
    drawer: {kind: 'content', required: false},
    headerActions: {kind: 'content', required: false},
    headerContext: {kind: 'content', required: false},
    input: {kind: 'content', required: false},
    footerActions: {kind: 'content', required: false},
    sendActions: {kind: 'content', required: false},
    sendButton: {kind: 'content', required: false},
    status: {kind: 'record', required: false},
    statusPosition: {
      kind: 'enum',
      required: false,
      values: ['top', 'bottom'],
      default: 'bottom',
    },
    leadingAccessory: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['leadingAccessory'],
  typeOverrides: [],
};
