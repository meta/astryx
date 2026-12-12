// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatSendButton.doc.mjs) with this library's additions (./ChatSendButton.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream:
//   accessibilityHint (A send that waits for something (a compose sheet with no recipient yet) says why it is dimmed; the web shows that reason as visible text beside the button)
// library additions (core does not document them; offered on iOS and Android): accessibilityHint
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** ChatSendButton core contract: shared by iOS and Android. */
export interface ChatSendButtonCoreProps extends AstryxSharedBaseProps {
  /** Whether the stop button is shown. Defaults to context value. */
  isStopShown?: boolean;
  /** Whether the send button is disabled. Defaults to !canSend from context. */
  isDisabled?: boolean;
  /** Called when the user clicks send. Defaults to context onSubmit. */
  onSend?: () => void;
  /** Called when the user clicks stop during streaming. Defaults to context onStop. */
  onStop?: () => void;
  /** Custom icon for the send state. Defaults to arrowUp from icon registry. */
  sendIcon?: IconName;
  /** Custom icon for the stop state. Defaults to stop from icon registry. */
  stopIcon?: IconName;
  /** Button size. */
  size?: 'sm' | 'md';
  /** What screen readers add after the send button's name, e.g. why it is disabled ("Add someone to send"). The send state only. */
  accessibilityHint?: string;
}

export const CHAT_SEND_BUTTON_CONTRACT: ContractData = {
  name: 'ChatSendButton',
  baseTarget: 'root',
  core: {
    isStopShown: {kind: 'boolean', required: false},
    isDisabled: {kind: 'boolean', required: false},
    onSend: {kind: 'fn', required: false},
    onStop: {kind: 'fn', required: false},
    sendIcon: {kind: 'icon', required: false},
    stopIcon: {kind: 'icon', required: false},
    size: {kind: 'enum', required: false, values: ['sm', 'md'], default: 'md'},
    accessibilityHint: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: ['accessibilityHint'],
  typeOverrides: [],
};
