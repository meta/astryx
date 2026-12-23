// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * RichText — plain text whose @mentions, #hashtags and links are pressable spans.
 * @input children, type, color, maxLines, entities, onEntityPress, lead, isSelectable; id/isHidden
 * @output one Text paragraph in the type's style; each found entity a nested link span in the accent colour (links
 *   underlined); an optional lead run (an author's name) first, semibold; cut with an ellipsis at maxLines;
 *   `isSelectable` lets the system select and copy the words (React Native `selectable`)
 * @position post bodies, captions, bios, comments; ExpandableText draws through it
 * RN/system control: React Native `Text` with nested `Text` spans (UILabel/NSAttributedString and Android spans
 *   underneath); no dependency.
 * Composition: the paragraph is one text element; entity spans carry role link and their own press. Words grow with
 *   the text size (textStyle, no caps).
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {textRamp} from '@astryxdesign/react-native';
import {ALL_ENTITY_KINDS, parseEntities, withLead} from './internal/entities';
import {EntitySpans} from './internal/spans';
import type {RichTextCoreProps} from './RichText.contract';
import {useRichTextStyles} from './RichText.styles';
import {useRecordedTextLayout} from '../internal/textLines';

export type RichTextProps = RichTextCoreProps & RNBaseProps;

export function RichText({
  children,
  type = 'body',
  color,
  maxLines = 0,
  entities = ALL_ENTITY_KINDS,
  onEntityPress,
  lead,
  isSelectable = false,
  ...base
}: RichTextProps): React.JSX.Element {
  const s = useRichTextStyles();
  const segments = React.useMemo(
    () => withLead(lead, parseEntities(children, entities)),
    [children, entities, lead],
  );
  const tone =
    (color ?? (type === 'supporting' ? 'secondary' : 'primary')) === 'secondary'
      ? s.secondary
      : s.primary;
  const baseProps = baseTargetProps(base);
  // Under a host that keeps a floating control off pressable spans, the drawn lines are recorded (internal/textLines).
  const onTextLayout = useRecordedTextLayout();
  return (
    <RNText
      {...baseProps}
      {...(maxLines > 0
        ? {numberOfLines: maxLines, ellipsizeMode: 'tail' as const}
        : null)}
      style={[s.type[type], tone, baseProps.style]}
      {...(isSelectable ? {selectable: true} : null)}
      {...(onTextLayout ? {onTextLayout} : null)}
      {...textRamp(type)}>
      <EntitySpans
        segments={segments}
        onEntityPress={onEntityPress}
        isSelectable={isSelectable}
      />
    </RNText>
  );
}
