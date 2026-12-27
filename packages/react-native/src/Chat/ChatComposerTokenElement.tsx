// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatComposerTokenElement — one token chip outside the composer input (core ChatComposerTokenElement).
 * @input token ({value, label, variant?, icon?}: the badge config); id/isHidden on the chip
 * @output a B03 Badge showing the token's label (and icon) in its variant colour
 * @position attachment rows, previews, anywhere a serialized token is shown outside the input
 * RN/system control: none fits (no system chip); B03 Badge, the same chip ChatTokenizedText draws inline, so a token
 *   looks alike everywhere. core's `data-astryx-token` span serializes the token inside a contentEditable editor; the
 *   RN TextInput has no inline elements, so there is nothing to serialize into (the value stays in the caller's string).
 * Accessibility: one text element named by the label (Badge).
 * Composition: none.
 */
import React from 'react';
import {Badge} from '../Badge/Badge';
import type {RNBaseProps} from '../contract/base';
import type {ChatComposerTokenElementCoreProps} from './ChatComposerTokenElement.contract';
import {CHAT_TOKEN_DEFAULT_VARIANT} from './ChatComposerTokenElement.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ChatComposerTokenElementProps = ChatComposerTokenElementCoreProps &
  RNBaseProps;

export function ChatComposerTokenElement({
  token,
  ...base
}: ChatComposerTokenElementProps): React.JSX.Element {
  useInspectable('ChatComposerTokenElement', base);
  return (
    <Badge
      label={token.label}
      variant={token.variant ?? CHAT_TOKEN_DEFAULT_VARIANT}
      {...(token.icon !== undefined ? {icon: token.icon} : null)}
      {...base}
    />
  );
}

ChatComposerTokenElement.astryxPart = 'ChatComposerTokenElement';
