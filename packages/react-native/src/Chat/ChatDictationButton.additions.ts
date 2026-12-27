// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatDictationButton (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ChatDictationButton.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatDictationButton',
  /** The microphone press target (shown disabled, or nothing); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  webOnly: {
    dictation:
      'the useChatDictation / useSpeechRecognition state (Web Speech API); React Native core has no speech runtime and the library adds no dependency, so nothing can be bound and the button renders its unsupported form',
  },
};
