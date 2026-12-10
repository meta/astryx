// Copyright (c) Meta Platforms, Inc. and affiliates.

// BarTitleCapsule styles. iOS: a capsule as tall as a compact bar button's drawing (36 pt) inside
// the bar's 44 pt target, `space.s1` around a leading picture and `space.s3` after the words; the words are the bar
// title's (heading 4: 17 pt semibold in Neutral), kept at the default text size by the component. Android: Material 3's
// top app bar title row (no glass), 48 dp target.
import type {TextStyle, ViewStyle} from 'react-native';
import {
  BAR_COMPACT,
  BAR_TARGET,
  M3_STATE_LAYER,
  M3_TARGET,
} from '../BarButton/BarButton.styles';
import {isIOS} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

/** iOS: the capsule's height (a compact bar button's drawing) and the target around it. */
export const BAR_TITLE_CAPSULE_HEIGHT = BAR_COMPACT;
export const BAR_TITLE_CAPSULE_TARGET = BAR_TARGET;

export const useBarTitleCapsuleStyles = createStyles(a => {
  const {space, color: c} = a.tokens;
  const ios = isIOS();
  const height = ios ? BAR_COMPACT : M3_STATE_LAYER;
  return {
    /** The whole target: centres the capsule, never narrower than a touch target, shrinks with the title's room. */
    target: {
      minHeight: ios ? BAR_TARGET : M3_TARGET,
      minWidth: ios ? BAR_TARGET : M3_TARGET,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 1,
      maxWidth: '100%',
    } satisfies ViewStyle,
    capsule: {
      height,
      borderRadius: height / 2,
      overflow: 'hidden',
      flexShrink: 1,
      maxWidth: '100%',
      justifyContent: 'center',
    } satisfies ViewStyle,
    /** The capsule's content: leading picture, then the words. */
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      paddingStart: space.s1,
      paddingEnd: space.s3,
      flexShrink: 1,
      minWidth: 0,
    } satisfies ViewStyle,
    /** No leading picture: the words get the capsule's own end padding at both ends. */
    rowWords: {paddingStart: space.s3} satisfies ViewStyle,
    leading: {flexShrink: 0} satisfies ViewStyle,
    title: {
      ...textStyle(a, {heading: 4}),
      color: c.textPrimary,
      flexShrink: 1,
    } satisfies TextStyle,
  };
});
