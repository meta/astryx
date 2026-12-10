// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatTokenizedText — a message string with serialized token values drawn as inline chips (core ChatTokenizedText).
 * @input children (the plain message string), tokens (badge configs, matched literally; empty values ignored);
 *   id/isHidden on the text run
 * @output one RN Text run: the unmatched words exactly as written, each matched value replaced by a B03 Badge inline
 * @position inside a ChatMessageBubble (or anywhere a stored message holds @mentions, #tags, /commands)
 * RN/system control: RN `Text` (platform text layout, selection, Dynamic Type) with Badge views nested inline (React
 *   Native lays a View inside Text as an inline attachment). No system rich-text view takes a theme's chip.
 * Accessibility: one text element; its label is the message with each token's label in place of its value, so the
 *   reading order matches what is shown (inline attachments are not reliably read inside a Text).
 * Composition: words take the surrounding owner's colour and type (SurroundingText), e.g. a user bubble's foreground.
 */
import React from 'react';
import {Text} from 'react-native';
import {Badge} from '../Badge/Badge';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useSurroundingText} from '../internal/surroundingText';
import {textRamp} from '../theme/typography';
import type {ChatTokenizedTextCoreProps} from './ChatTokenizedText.contract';
import {useChatTokenizedTextStyles} from './ChatTokenizedText.styles';
import {CHAT_TOKEN_DEFAULT_VARIANT} from './ChatComposerTokenElement.styles';
import {splitTokens} from './internal/tokens';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ChatTokenizedTextProps = ChatTokenizedTextCoreProps & RNBaseProps;

export function ChatTokenizedText({
  children,
  tokens,
  ...base
}: ChatTokenizedTextProps): React.JSX.Element {
  useInspectable('ChatTokenizedText', base);
  const s = useChatTokenizedTextStyles();
  const surrounding = useSurroundingText();
  const segments = React.useMemo(
    () => splitTokens(children, tokens),
    [children, tokens],
  );
  const hasTokens = segments.some(segment => segment.kind === 'token');
  const spoken = segments
    .map(segment =>
      segment.kind === 'text' ? segment.text : segment.token.label,
    )
    .join('');
  const baseProps = baseTargetProps(base);
  return (
    <Text
      {...baseProps}
      {...(hasTokens ? {accessibilityLabel: spoken} : null)}
      style={[
        s.words,
        surrounding.textStyle,
        surrounding.color !== undefined && {color: surrounding.color},
        baseProps.style,
      ]}
      {...textRamp('body')}>
      {segments.map((segment, index) =>
        segment.kind === 'text' ? (
          segment.text
        ) : (
          <Badge
            key={`${index}:${segment.token.value}`}
            label={segment.token.label}
            variant={segment.token.variant ?? CHAT_TOKEN_DEFAULT_VARIANT}
            {...(segment.token.icon !== undefined
              ? {icon: segment.token.icon}
              : null)}
          />
        ),
      )}
    </Text>
  );
}

ChatTokenizedText.astryxPart = 'ChatTokenizedText';
