// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Anchored Badge — Badge's anchored mode: a count, dot or glyph anchored on a corner of an icon, avatar or tab glyph.
 * @input children (the anchor), count, max, isDot, glyph, variant, placement, label, badgeLabel, onClick; id/isHidden
 * @output the anchor with a ringed badge on one corner: "3", "99+" above `max`, a dot or a glyph; nothing for a zero
 *   count; with `label` one element "{label}, {badge words}" (a button with onClick); without it the anchor keeps its
 *   own semantics and the badge words follow as their own text element
 * @position tab and navigation icons, IconButton-like anchors, avatars, library download states
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: none fits — React Native has no badge; Views (UITabBarItem badges and Compose BadgedBox are
 *   bound to their own bars). A `Pressable` frame with onClick.
 * Composition: the badge is absolutely placed on a logical corner; its glyph and words take the variant's on-colour
 *   through SurroundingText. The spoken count is exact; only the drawn count is capped at "{max}+".
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {Icon} from '../../Icon/Icon';
import {composeLabel, useTargetAudit} from '../../internal/a11y';
import {screenReaderElementProps} from '../../internal/screenReaderElement';
import {baseTargetProps} from '../../internal/base';
import {useContentAlignSelf} from '../../Stack/internal/selfAlign';
import {SlotSizeContext} from '../../internal/size';
import {SurroundingText} from '../../internal/surroundingText';
import {
  formatCountMessage,
  formatMessage,
  useStrings,
} from '../../i18n/strings';
import {formatNumber} from '../../i18n/numbers';
import {useHitSlop} from '../../platform/hitTarget';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import type {BadgeAnchoredCoreProps} from '../Badge';
import {useAnchoredBadgeStyles} from './anchored.styles';
import {pressHandler} from '../../internal/pressProps';
import {withInspectRef} from '../../platform/inspect/registry';

/** The anchored badge's props, plus the component name its press-target audit uses. */
/**
 * Components other than Badge whose element is an anchored badge (a component adds itself when its module loads), so
 * code that reads a badge around an element (Header's bar buttons) recognises them without importing them.
 */
export const anchoredBadgeTypes: Set<unknown> = new Set();

export type AnchoredBadgeProps = BadgeAnchoredCoreProps &
  RNBaseProps & {inspectName: 'Badge' | 'IconBadge'};

const NO_TARGET: React.RefObject<HostInstance | null> = {current: null};
const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants' as const,
};

export function AnchoredBadge({
  inspectName,
  children,
  count,
  max = 99,
  isDot = false,
  glyph,
  variant = 'error',
  placement = 'top-end',
  label,
  badgeLabel,
  onClick: onClickProp,
  onPress,
  ...base
}: AnchoredBadgeProps): React.JSX.Element {
  const selfAlign = useContentAlignSelf();
  const onClick = pressHandler(onPress, onClickProp);
  const s = useAnchoredBadgeStyles();
  const strings = useStrings();
  const feedback = usePressFeedback(useAstryx().tokens.radius.full);
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  const isButton = onClick !== undefined;
  useTargetAudit(isButton ? ref : NO_TARGET, {component: inspectName, hitSlop});
  const [isFocused, setFocused] = React.useState(false);

  const shape: 'glyph' | 'dot' | 'count' | null =
    glyph !== undefined
      ? 'glyph'
      : isDot
        ? 'dot'
        : count !== undefined && count > 0
          ? 'count'
          : null;
  const exact = count !== undefined && count > 0 ? Math.round(count) : 0;
  const cap = Math.max(1, Math.round(max));
  const shown =
    exact > cap
      ? formatMessage(strings.badgeOverflow, {
          count: formatNumber(strings, cap),
        })
      : formatNumber(strings, exact);
  const words =
    shape === 'count'
      ? formatCountMessage(
          strings,
          strings.badgeCount,
          exact,
          strings.badgeCountOne,
        )
      : shape === 'dot'
        ? (badgeLabel ?? strings.badgeNew)
        : shape === 'glyph'
          ? badgeLabel
          : undefined;

  const colour = s.words[variant];
  const badge =
    shape === null ? null : (
      <View
        style={[
          s.badge,
          s[shape],
          shape === 'dot' ? s.dotCorner[placement] : s.corner[placement],
          s.fill[variant],
        ]}
        {...(label === undefined && !isButton && words
          ? {
              ...screenReaderElementProps(),
              accessibilityRole: 'text' as const,
              accessibilityLabel: words,
            }
          : HIDDEN)}>
        {shape === 'count' ? (
          <RNText
            style={[s.countWords, colour]}
            numberOfLines={1}
            {...textRamp('label')}>
            {shown}
          </RNText>
        ) : null}
        {shape === 'glyph' && glyph !== undefined ? (
          <SlotSizeContext.Provider value="sm">
            <SurroundingText color={colour.color}>
              <Icon icon={glyph} size="xsm" />
            </SurroundingText>
          </SlotSizeContext.Provider>
        ) : null}
      </View>
    );

  const baseProps = baseTargetProps(base);
  const name =
    label !== undefined ? composeLabel(strings, [label, words]) : words;
  if (isButton) {
    return (
      <Pressable
        hitSlop={hitSlop}
        onPress={() => onClick?.()}
        android_ripple={feedback.androidRipple}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityRole="button"
        accessibilityLabel={name}
        {...baseProps}
        ref={withInspectRef(baseProps, ref)}
        style={[
          s.root,
          selfAlign,
          s.pressable,
          isFocused && s.focusRing,
          baseProps.style,
        ]}>
        {state => (
          <>
            <View {...HIDDEN}>{children}</View>
            {badge}
            {feedback.overlay(state)}
          </>
        )}
      </Pressable>
    );
  }
  if (label !== undefined) {
    return (
      <View
        {...screenReaderElementProps()}
        accessibilityRole="text"
        accessibilityLabel={name}
        {...baseProps}
        style={[s.root, selfAlign, baseProps.style]}>
        <View {...HIDDEN}>{children}</View>
        {badge}
      </View>
    );
  }
  return (
    <View
      accessible={false}
      {...baseProps}
      style={[s.root, selfAlign, baseProps.style]}>
      {children}
      {badge}
    </View>
  );
}
