// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatTokenizedText.doc.mjs) with this library's additions (./ChatTokenizedText.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// library types, imported:
//   ChatComposerToken (src/Chat/ChatComposerTokenElement.contract)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {ChatComposerToken} from '../Chat/ChatComposerTokenElement.contract';

/** ChatTokenizedText core contract: shared by iOS and Android. */
export interface ChatTokenizedTextCoreProps extends AstryxSharedBaseProps {
  /** The plain text message containing serialized token values. Patterns matching a token's value are replaced with inline token content. */
  children: string;
  /** Token definitions using the same type as composer input. Each non-empty value is matched literally. Empty values are ignored. Structured tokens render a Badge, while custom tokens render caller content. */
  tokens?: ReadonlyArray<ChatComposerToken>;
}

export const CHAT_TOKENIZED_TEXT_CONTRACT: ContractData = {
  name: 'ChatTokenizedText',
  baseTarget: 'root',
  core: {
    children: {kind: 'string', required: true},
    tokens: {kind: 'array', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
