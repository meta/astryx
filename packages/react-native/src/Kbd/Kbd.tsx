// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Kbd — a keyboard shortcut shown as key badges (core Kbd).
 * @input keys ("mod+shift+k"); id/isHidden
 * @output one badge per key, read as one text element named by the spoken keys ("Command, Shift, K")
 * @position in tooltips, menu rows and help text, beside the visible action it supplements
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * Touch form: display-only. Kbd registers no key handler and is never a press target; on a phone it is information
 * for a hardware keyboard (iPad, Chromebook, a paired keyboard). `mod` draws ⌘ on iOS and Ctrl on Android.
 * RN/system control: none fits — React Native has no key-cap view (UIKeyCommand shows shortcuts only in the
 * system's own menus). Views and Text drawn from tokens.
 * Composition: none; the badges are hidden from screen readers inside the one named element.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useContentAlignSelf} from '../Stack/internal/selfAlign';
import {useStrings} from '../i18n/strings';
import {textRamp} from '../theme/typography';
import type {KbdCoreProps} from './Kbd.contract';
import {useKbdStyles} from './Kbd.styles';
import {parseKeys} from './internal/keys';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type KbdProps = KbdCoreProps & RNBaseProps;

export function Kbd({keys, ...base}: KbdProps): React.JSX.Element {
  useInspectable('Kbd', base);
  const selfAlign = useContentAlignSelf();
  const s = useKbdStyles();
  const strings = useStrings();
  const parsed = parseKeys(keys, undefined, strings);
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...screenReaderElementProps()}
      accessibilityRole="text"
      accessibilityLabel={composeLabel(
        strings,
        parsed.map(key => key.spoken),
      )}
      {...baseProps}
      style={[s.root, selfAlign, baseProps.style]}>
      {parsed.map((key, index) => (
        <View key={`${index}-${key.drawn}`} style={s.key}>
          <RNText style={s.words} {...textRamp('supporting')}>
            {key.drawn}
          </RNText>
        </View>
      ))}
    </View>
  );
}
