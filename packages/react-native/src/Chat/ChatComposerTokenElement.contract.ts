// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Chat/ChatComposerTokenElement.doc.mjs) with this library's additions (./ChatComposerTokenElement.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

export interface ChatComposerToken {
  /** The serialized text the token stands for in the message string. */
  value: string;
  /** The words the chip shows. */
  label: string;
  /** Badge colour (B03 Badge's variants). */
  variant?:
    | 'neutral'
    | 'info'
    | 'success'
    | 'warning'
    | 'error'
    | 'blue'
    | 'cyan'
    | 'green'
    | 'orange'
    | 'pink'
    | 'purple'
    | 'red'
    | 'teal'
    | 'yellow';
  /** Leading glyph by shared icon name. */
  icon?: IconName;
}

/** ChatComposerTokenElement core contract: shared by iOS and Android. */
export interface ChatComposerTokenElementCoreProps extends AstryxSharedBaseProps {
  /** The token to render. Pass a badge config ({ value, label, variant?, icon? }) for the common case, or a custom render ({ value, render }) for full control. */
  token: ChatComposerToken;
}

export const CHAT_COMPOSER_TOKEN_ELEMENT_CONTRACT: ContractData = {
  name: 'ChatComposerTokenElement',
  baseTarget: 'root',
  core: {token: {kind: 'named', required: true}},
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
