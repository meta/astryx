// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatDictationButton.doc.mjs) with this library's additions (./ChatDictationButton.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   dictation (the useChatDictation / useSpeechRecognition state (Web Speech API); React Native core has no speech runtime and the library adds no dependency, so nothing can be bound and the button renders its unsupported form)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ChatDictationButton core contract: shared by iOS and Android. */
export interface ChatDictationButtonCoreProps extends AstryxSharedBaseProps {
  /** Button size. Matches ChatComposer density. */
  size?: 'sm' | 'md';
  /** When true, renders nothing if the browser does not support SpeechRecognition. When false, keeps the button visible but disabled. */
  isHiddenWhenUnsupported?: boolean;
  /** Accessible label override. Defaults to "Start dictation" or "Stop dictation" based on state. */
  label?: string;
}

export const CHAT_DICTATION_BUTTON_CONTRACT: ContractData = {
  name: 'ChatDictationButton',
  baseTarget: 'root',
  core: {
    size: {kind: 'enum', required: false, values: ['sm', 'md'], default: 'md'},
    isHiddenWhenUnsupported: {kind: 'boolean', required: false, default: true},
    label: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['dictation', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
