// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatTokenizedText (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ChatTokenizedText.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatTokenizedText',
  /** The one RN Text run the words and inline chips flow in. */
  baseTarget: 'root',
  slots: {
    /** The plain message string holding serialized token values. */
    children: 'text',
  },
  sameMeaning: {
    children: "the component's content (the message text), as on the web",
  },
  /** The badge-config record ChatComposerTokenElement's contract declares (one declaration per folder). */
  typeImports: {ChatComposerToken: 'Chat/ChatComposerTokenElement.contract'},
};
