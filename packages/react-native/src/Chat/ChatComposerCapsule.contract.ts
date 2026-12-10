// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Chat/ChatComposer.doc.mjs by A §1.2
// Added here: core ChatComposer has one
// shape, the input above a footer row. Core describes ChatComposer as a layout shell of named slots, so the Messages
// shape is a second shell over the same slots, context and semantics rather than a layout prop: one row in a field 40 pt
// tall that grows with its lines, footer actions leading and send actions + the send button trailing inside it, the
// drawer and header row stacked inside it above the row, and `leadingAccessory` outside it. Every prop keeps core
// ChatComposer's name and meaning.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ChatComposerCapsule core contract: shared by iOS and Android. */
export interface ChatComposerCapsuleCoreProps extends AstryxSharedBaseProps {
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
  /** Elevation of the field: `low` (the default) a low shadow, `none` flat with a border. Either stays as it is while the input is focused: the field draws no focus look (core's ring is for keyboard focus only, which React Native cannot tell from touch focus; Messages changes nothing on focus). */
  elevation?: 'none' | 'low';
  /** Slot: collapsible drawer above the input row, inside the field: attachments, context chips, etc. Use ChatComposerDrawer. */
  drawer?: React.ReactNode;
  /** Slot: left-aligned header actions (attach, mention buttons). Use icon-only size="sm" buttons. */
  headerActions?: React.ReactNode;
  /** Slot: right-aligned contextual info in the header (context window usage, ProgressBar, supporting text). */
  headerContext?: React.ReactNode;
  /** Slot: custom input element. Replaces the default input. Use ChatComposerInput for trigger menus/tokens, or wire any input (plain textarea, rich editor) to the composition contract via useChatComposerContext(): read value/onChange/onSubmit/canSend and register a focus control on inputControlRef so body-click-to-focus works. */
  input?: React.ReactNode;
  /** Slot: actions leading the input inside the field's one row (core's footer actions: a model selector, etc). */
  footerActions?: React.ReactNode;
  /** Slot: actions before the send button, trailing inside the field's one row (a dictation button). */
  sendActions?: React.ReactNode;
  /** Slot: custom send button. Replaces the default send/stop button (sm here: a 28 pt circle at the default text size, its touch target kept at 44 pt). */
  sendButton?: React.ReactNode;
  /** Status message rendered below (or above) the composer. */
  status?: {type: 'error' | 'warning'; message?: string};
  /** Where to render the status. */
  statusPosition?: 'top' | 'bottom';
  /** Content outside the field, 12 pt before it on its leading side (Messages' + button): centred on the one row and staying at the bottom as the field grows. Use a circular IconButton (`surface="glass"`), named and with a hint: here it draws at the row's height (40 pt at the default text size, as Messages' +) and its touch target stays the platform's (44 pt iOS, 48 dp Android) through hitSlop. */
  leadingAccessory?: React.ReactNode;
}

export const CHAT_COMPOSER_CAPSULE_CONTRACT: ContractData = {
  name: 'ChatComposerCapsule',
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
  divergesFromUpstream: [],
  typeOverrides: [],
};
