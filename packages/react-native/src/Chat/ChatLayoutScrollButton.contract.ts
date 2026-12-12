// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatLayoutScrollButton.doc.mjs) with this library's additions (./ChatLayoutScrollButton.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// library additions (core does not document them; offered on iOS and Android): onPress
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ChatLayoutScrollButton core contract: shared by iOS and Android. */
export interface ChatLayoutScrollButtonCoreProps extends AstryxSharedBaseProps {
  /** Whether the button is visible. Bind to a scroll-position check so the button only appears when the user has scrolled up. */
  isVisible: boolean;
  /** Optional label that expands the button (e.g. "New messages"). Use to signal unread content below the fold. */
  label?: string;
  /** Click handler: typically scrolls to bottom and dismisses the new message indicator. */
  onClick: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
}

export const CHAT_LAYOUT_SCROLL_BUTTON_CONTRACT: ContractData = {
  name: 'ChatLayoutScrollButton',
  baseTarget: 'root',
  core: {
    isVisible: {kind: 'boolean', required: true},
    label: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: true},
    onPress: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
