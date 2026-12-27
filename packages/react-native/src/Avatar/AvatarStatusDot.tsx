// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AvatarStatusDot — an availability dot for an Avatar's corner (core AvatarStatusDot).
 * @input variant, label; id/isHidden
 * @output a dot whose shape and colour both carry the status: success filled, neutral a ring, error a minus bar
 * @position in an Avatar's `status` slot (sized from the avatar, label composed into the avatar's name), or alone
 * RN/system control: none fits — React Native has no presence indicator; token-drawn Views.
 * Composition: inside an Avatar it reads AvatarSlotContext for the size and reports `label` there (so it works
 *   inside a wrapper of the caller's too) and stays out of the accessibility tree; alone it is one image element
 *   named by `label`.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useStrings} from '../i18n/strings';
import type {AvatarStatusDotCoreProps} from './AvatarStatusDot.contract';
import {useAvatarStatusDotStyles} from './AvatarStatusDot.styles';
import {AvatarSlotContext} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type AvatarStatusDotProps = AvatarStatusDotCoreProps & RNBaseProps;

export function AvatarStatusDot({
  variant = 'success',
  label,
  ...base
}: AvatarStatusDotProps): React.JSX.Element {
  useInspectable('AvatarStatusDot', base, variant);
  const s = useAvatarStatusDotStyles();
  const strings = useStrings();
  const slot = React.useContext(AvatarSlotContext);
  const size = slot?.size ?? 'md';
  const report = slot?.report;
  React.useEffect(() => {
    if (!report) {
      return undefined;
    }
    report(label);
    return () => report(undefined);
  }, [report, label]);
  const baseProps = baseTargetProps(base);
  const name = composeLabel(strings, [label]);
  const a11y = slot
    ? {
        accessible: false,
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants' as const,
      }
    : name
      ? {
          ...screenReaderElementProps(),
          accessibilityRole: 'image' as const,
          accessibilityLabel: name,
        }
      : {accessible: false};
  return (
    <View
      {...a11y}
      {...baseProps}
      style={[s.root, s.size[size], s.variant[variant], baseProps.style]}>
      {variant === 'neutral' ? <View style={s.neutralRing} /> : null}
      {variant === 'error' ? <View style={[s.bar[size], s.barColor]} /> : null}
    </View>
  );
}

AvatarStatusDot.astryxPart = 'AvatarStatusDot';
