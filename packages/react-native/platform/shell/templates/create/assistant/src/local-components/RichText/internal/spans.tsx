// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The entity spans RichText and ExpandableText draw: each entity is a nested Text with role link and its own press, so
 * screen readers list it among the paragraph's links (React Native exposes nested link spans; what VoiceOver and
 * TalkBack do with them is not claimed). A link opens through useOpenURL (the shared navigation rule, the app's
 * LinkProvider) after onEntityPress; a rejected address is drawn as plain text. Each span's press goes through the
 * shared press controller (textPressProps), so a moving or slid-off press opens nothing (R1, R6).
 * The lead run (gap wave 3) is drawn in the type's semibold weight in the paragraph's colour; it is a link span reported
 * as `{kind: 'lead'}` when the paragraph has onEntityPress, plain emphasised words otherwise.
 * In a selectable paragraph (`isSelectable`) a hold belongs to the system's text selection: each span gets a long-press
 * handler that does nothing, so the press controller consumes the hold and the release opens nothing (R1, R2); a still
 * tap still activates the span as far as React Native delivers it (not measured on a device).
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import {isAcceptedHref} from '../../internal/href';
import {textPressProps, usePressControl} from '@astryxdesign/react-native';
import type {RichTextEntity} from '../RichText.contract';
import {useRichTextStyles} from '../RichText.styles';
import type {TextSegment} from './entities';
import {useOpenURL} from '../../internal/sdk-first';

export function EntitySpans({
  segments,
  onEntityPress,
  isSelectable = false,
}: {
  segments: readonly TextSegment[];
  onEntityPress?: ((entity: RichTextEntity) => void) | undefined;
  isSelectable?: boolean;
}): React.JSX.Element {
  const s = useRichTextStyles();
  const openURL = useOpenURL();
  return (
    <>
      {segments.map((segment, index) => {
        if (
          segment.kind === 'text' ||
          (segment.kind === 'link' && !isAcceptedHref(segment.value))
        ) {
          return segment.text;
        }
        if (segment.kind === 'lead' && onEntityPress === undefined) {
          return (
            <RNText key={index} style={s.lead}>
              {segment.text}
            </RNText>
          );
        }
        const entity: RichTextEntity = {
          kind: segment.kind,
          text: segment.text,
          value: segment.value,
        };
        return (
          <EntitySpan
            key={index}
            entity={entity}
            style={s[segment.kind]}
            onEntityPress={onEntityPress}
            openURL={openURL}
            isSelectable={isSelectable}
          />
        );
      })}
    </>
  );
}

/** A hold inside a selectable paragraph is the system selection's; the span only consumes it (R1, R2). */
const SELECTION_HOLD = () => undefined;

/** One entity span: a nested link Text whose press the shared controller decides. */
function EntitySpan({
  entity,
  style,
  onEntityPress,
  openURL,
  isSelectable,
}: {
  entity: RichTextEntity;
  style: React.ComponentProps<typeof RNText>['style'];
  onEntityPress: ((entity: RichTextEntity) => void) | undefined;
  openURL: (href: string) => void;
  isSelectable: boolean;
}): React.JSX.Element {
  const press = usePressControl({
    onPress: () => {
      onEntityPress?.(entity);
      if (entity.kind === 'link') {
        openURL(entity.value);
      }
    },
    // a11y-alternative: the hold only opens React Native's own `selectable` text affordance — Android's selection (TalkBack's
    // selection controls and Copy), iOS's Copy menu — and the text itself is read; a Copy action for iOS is a follow-up.
    ...(isSelectable ? {onLongPress: SELECTION_HOLD} : null),
  });
  return (
    <RNText
      accessibilityRole="link"
      style={style}
      suppressHighlighting={false}
      {...textPressProps(press)}>
      {entity.text}
    </RNText>
  );
}
