// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AvatarGroupOverflow — the "+N" chip that ends an AvatarGroup (core AvatarGroupOverflow).
 * @input count, children (custom count words), onClick; id/isHidden
 * @output a chip of the group's avatar size and shape showing `+N` (or the given words), a button with onClick
 * @position last child of an AvatarGroup; alone it draws at the md circle
 * RN/system control: none fits — no platform overflow chip; a View, or a `Pressable` when onClick is set.
 * Composition: reads AvatarGroupContext (size, shape) and PositionContext (overlap). The accessible name always
 *   comes from `count` (core), whatever words are drawn.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import {AVATAR_SIZE_DP} from '../Avatar/Avatar.styles';
import {useAvatarGroup} from '../Avatar/internal/context';
import type {RNBaseProps} from '../contract/base';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {usePosition} from '../internal/composition';
import {formatMessage, useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {textRamp} from '../theme/typography';
import type {AvatarGroupOverflowCoreProps} from './AvatarGroupOverflow.contract';
import {useAvatarGroupOverflowStyles} from './AvatarGroupOverflow.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {withInspectRef} from '../platform/inspect/registry';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type AvatarGroupOverflowProps = AvatarGroupOverflowCoreProps &
  RNBaseProps;

/** Handed to the audit when the chip is not pressable: it never holds a view, so the audit skips it. */
const NO_TARGET: React.RefObject<HostInstance | null> = {current: null};

export function AvatarGroupOverflow({
  count,
  children,
  onClick: onClickProp,
  onPress,
  ...base
}: AvatarGroupOverflowProps): React.JSX.Element {
  useInspectable('AvatarGroupOverflow', base);
  const onClick = pressHandler(onPress, onClickProp);
  const s = useAvatarGroupOverflowStyles();
  const strings = useStrings();
  const group = useAvatarGroup();
  const position = usePosition();
  const size = group?.size ?? 'md';
  const shape = group?.shape ?? 'circle';
  const localized = formatNumber(strings, count);
  const formatted = `+${localized}`;
  const label = composeLabel(strings, [
    formatMessage(strings.moreCount, {count: localized}),
  ]);
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(onClick !== undefined ? ref : NO_TARGET, {
    component: 'AvatarGroupOverflow',
    hitSlop,
  });
  const feedback = usePressFeedback(
    shape === 'circle' ? AVATAR_SIZE_DP[size] / 2 : 0,
  );
  const [isFocused, setFocused] = React.useState(false);
  const baseProps = baseTargetProps(base);
  const style = [
    s.root,
    s.size[size],
    s.radius[shape],
    group !== null && position !== null && s.grouped[size],
    isFocused && s.focusRing,
    baseProps.style,
  ];
  const words = (
    <RNText style={s.words[size]} numberOfLines={1} {...textRamp('label')}>
      {children ?? formatted}
    </RNText>
  );
  if (onClick === undefined) {
    return (
      <View
        {...screenReaderElementProps()}
        accessibilityRole="text"
        accessibilityLabel={label}
        {...baseProps}
        style={style}>
        {words}
      </View>
    );
  }
  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={() => onClick()}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      android_ripple={feedback.androidRipple}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={style}>
      {state => (
        <>
          {words}
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}

AvatarGroupOverflow.astryxPart = 'AvatarGroupOverflow';
