// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatComposerInput.doc.mjs) with this library's additions (./ChatComposerInput.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   handleRef (imperative ChatComposerInputHandle (insertToken, expandToken, insertText, getValue); DECISIONS A6 allows only InputHandle, which the component forwards as its ref)
//   triggers (trigger menus carry search sources and onSelect callbacks returning tokens; the RN TextInput cannot draw inline tokens and no anchored typeahead is built here)
//   debounceMs (debounces trigger searches; without triggers there is nothing to debounce)
//   hasHistory (history recall is bound to ArrowUp/ArrowDown, which the React Native TextInput does not report from a touch keyboard)
//   onPaste (a DOM clipboard event with a handled/unhandled return; React Native core has no paste event (and no clipboard, DECISIONS I6))
//   pasteAsToken (turns long pastes into expandable tokens; inline tokens cannot be drawn in the RN TextInput)
//   onFiles (web File objects from paste or drop; the React Native TextInput receives neither files nor drops)
//   onKeyDown (a DOM keyboard event; the touch keyboard Return key is covered by enterKeyHint)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: InputHandle on the control (DECISIONS A6)
// Base props attach to the control.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ChatComposerInput core contract: shared by iOS and Android. */
export interface ChatComposerInputCoreProps extends AstryxSharedBaseProps {
  /** Controlled input value. Pair with onChange for two-way binding. */
  value?: string;
  /** Called when the input value changes. The serialized string includes token placeholders. */
  onChange?: (value: string) => void;
  /** Placeholder text shown when the input is empty. */
  placeholder?: string;
  /** Maximum visible rows before the input scrolls. Use a lower value in compact layouts. */
  maxRows?: number;
  /** Accessible label announced by screen readers. */
  label?: string;
  /** Disables the input. Use during streaming or when a prerequisite is unmet. */
  isDisabled?: boolean;
  /** Called when the user presses Enter without Shift. The serialized value includes token placeholders. */
  onSubmit?: (value: string) => void;
  /** What the Return key of a touch keyboard says (the native enterkeyhint). Enter sends the message, so it defaults to send and iOS shows its Send key. When onKeyDown makes Enter insert a line break on touch keyboards, pass enter so the key shows Return again. */
  enterKeyHint?:
    'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
}

export const CHAT_COMPOSER_INPUT_CONTRACT: ContractData = {
  name: 'ChatComposerInput',
  baseTarget: 'control',
  core: {
    value: {kind: 'string', required: false},
    onChange: {kind: 'fn', required: false},
    placeholder: {
      kind: 'string',
      required: false,
      default: 'Type a message...',
    },
    maxRows: {kind: 'number', required: false, default: 8},
    label: {kind: 'string', required: false, default: 'Message input'},
    isDisabled: {kind: 'boolean', required: false, default: false},
    onSubmit: {kind: 'fn', required: false},
    enterKeyHint: {
      kind: 'enum',
      required: false,
      values: ['enter', 'done', 'go', 'next', 'previous', 'search', 'send'],
      default: 'send',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'handleRef',
    'triggers',
    'debounceMs',
    'hasHistory',
    'onPaste',
    'pasteAsToken',
    'onFiles',
    'onKeyDown',
  ],
  divergesFromUpstream: [],
  typeOverrides: [],
};
