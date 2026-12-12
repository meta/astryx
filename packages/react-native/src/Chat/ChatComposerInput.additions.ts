// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatComposerInput (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ChatComposerInput.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatComposerInput',
  /** The multi-line RN TextInput: the one element a screen reader reaches (input fields route base props to it). */
  baseTarget: 'control',
  /** The forwarded ref is InputHandle on the RN TextInput (DECISIONS A6). */
  handle: 'InputHandle',
  webOnly: {
    handleRef:
      'imperative ChatComposerInputHandle (insertToken, expandToken, insertText, getValue); DECISIONS A6 allows only InputHandle, which the component forwards as its ref',
    triggers:
      'trigger menus carry search sources and onSelect callbacks returning tokens; the RN TextInput cannot draw inline tokens and no anchored typeahead is built here',
    debounceMs:
      'debounces trigger searches; without triggers there is nothing to debounce',
    hasHistory:
      'history recall is bound to ArrowUp/ArrowDown, which the React Native TextInput does not report from a touch keyboard',
    pasteAsToken:
      'turns long pastes into expandable tokens; inline tokens cannot be drawn in the RN TextInput',
    onFiles:
      'web File objects from paste or drop; the React Native TextInput receives neither files nor drops',
    onPaste:
      'a DOM clipboard event with a handled/unhandled return; React Native core has no paste event (and no clipboard, DECISIONS I6)',
    onKeyDown:
      'a DOM keyboard event; the touch keyboard Return key is covered by enterKeyHint',
  },
};
