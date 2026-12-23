// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MetadataListItem — one labelled value in a MetadataList (core MetadataListItem).
 * @input label, children (the value), icon (before the label words); id/isHidden
 * @output the label (supporting, secondary) and the value (body, primary), side by side or the label on top, as its
 *   MetadataList decides; a words value makes the entry one element read as "label, value"
 * @position inside MetadataList (reads MetadataListContext); alone it lays out as a vertical single-column entry
 * RN/system control: none fits (no description-list element in React Native). Views and React Native `Text`. A value
 *   that is not words (a Badge, a Link) is not merged, so its own element and actions stay reachable.
 * Composition: the value and the icon read their colour and type through SurroundingText.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {useMetadataListContext} from './internal/context';
import type {MetadataListItemCoreProps} from './MetadataListItem.contract';
import {useMetadataListItemStyles} from './MetadataListItem.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type MetadataListItemProps = MetadataListItemCoreProps & RNBaseProps;

export function MetadataListItem({
  label,
  children,
  icon,
  ...base
}: MetadataListItemProps): React.JSX.Element {
  useInspectable('MetadataListItem', base);
  const s = useMetadataListItemStyles();
  const a = useAstryx();
  const strings = useStrings();
  const list = useMetadataListContext();
  const stackAtLargeText = useStackAtLargeText();
  // Alone (no MetadataList) the item stacks at large text sizes too, as its list would.
  const position = list?.labelPosition ?? (stackAtLargeText ? 'top' : 'start');
  const isWords = typeof children === 'string' || typeof children === 'number';
  const baseProps = baseTargetProps(base);
  const hasIcon = icon !== undefined && icon !== null && icon !== false;
  const labelBlock = (
    <View
      style={[
        s.label,
        position === 'start' &&
          (list?.labelWidth !== undefined
            ? {width: list.labelWidth}
            : s.labelColumn),
      ]}>
      {hasIcon ? (
        <SurroundingText
          color={s.icon.color ?? a.tokens.color.iconSecondary}
          textStyle={s.labelWords}>
          {icon}
        </SurroundingText>
      ) : null}
      <RNText style={s.labelWords} {...textRamp('body')}>
        {label}
      </RNText>
    </View>
  );
  const valueBlock = (
    <View style={s.value}>
      {isWords ? (
        <RNText style={s.valueWords} {...textRamp('body')}>
          {String(children)}
        </RNText>
      ) : (
        <SurroundingText
          color={s.valueWords.color ?? a.tokens.color.textPrimary}
          textStyle={s.valueWords}>
          {children}
        </SurroundingText>
      )}
    </View>
  );
  return (
    <View
      {...baseProps}
      {...(isWords
        ? {
            ...screenReaderElementProps(),
            accessibilityLabel: composeLabel(strings, [
              label,
              String(children),
            ]),
          }
        : {accessible: false})}
      style={[position === 'start' ? s.start : s.top, baseProps.style]}>
      {labelBlock}
      {valueBlock}
    </View>
  );
}
MetadataListItem.astryxPart = 'MetadataListItem';
