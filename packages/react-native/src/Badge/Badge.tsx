// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Badge — a read-only status or category label (core Badge), or, with children, a count, dot or glyph anchored on a
 *   corner of an icon, avatar or tab glyph (the anchored mode).
 * @input label, variant, appearance, icon, accessibilityLabel; id/isHidden. Anchored mode (children set): children (the
 *   anchor), count, max, isDot, glyph, variant (semantic only), placement, label (the anchor's name), badgeLabel, onClick
 * @output anchored mode: the anchor with a ringed badge on one corner ("3", "99+" above `max`, a dot or a glyph; nothing
 *   for a zero count), read as "{label}, {badge words}" when `label` is set (a button with onClick). Otherwise a one-line pill: optional leading icon and the label, cut with an ellipsis when the row is too narrow; filled,
 *   or with appearance="outline" no fill and a 1-point stroke in the variant's colours (applied after theme overrides)
 * @position beside a title or in a row; never pressable (use Button for actions)
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: none fits — React Native has no chip or badge view (UIKit/Compose badges are count dots on
 * tab and bar items). A View and Text drawn from tokens.
 * In an Item's slot it stays centred on the label's first line at every text size.
 * Composition: reads as one element (A §4.2); the icon slot gets the word colour through SurroundingText.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {AstryxSharedBaseProps, RNBaseProps} from '../contract/base';
import type {IconName} from '../icons/registry';
import {Icon} from '../Icon/Icon';
import {composeLabel} from '../internal/a11y';
import {screenReaderElementProps} from '../internal/screenReaderElement';
import {baseTargetProps} from '../internal/base';
import {useContentAlignSelf} from '../Stack/internal/selfAlign';
import {useItemLineMark} from '../internal/itemLineMark';
import {useStrings} from '../i18n/strings';
import {SurroundingText} from '../internal/surroundingText';
import {useComponentOverrides} from '../theme/componentOverrides';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {BadgeCoreProps} from './Badge.contract';
import {useBadgeStyles} from './Badge.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {markWordContent} from '../internal/slots/wordContent';
import {AnchoredBadge} from './internal/anchored';

/**
 * Badge's anchored mode: a count, dot or glyph pinned to a corner of its children (an Icon, an Avatar or a tab glyph),
 * the red bubble on an app icon or a tab. Set by passing `children`.
 */
export interface BadgeAnchoredCoreProps extends AstryxSharedBaseProps {
  /** The anchor the badge sits on: an Icon, an Avatar or a tab glyph. With `onClick`, pass a non-interactive anchor. */
  children: React.ReactNode;
  /** A count to show. Zero or less draws no badge (unless `isDot` or `glyph`). */
  count?: number;
  /** Above this the badge shows "{max}+". A display convention only: screen readers hear the exact count. Default 99. */
  max?: number;
  /** A small dot instead of a count. */
  isDot?: boolean;
  /** A small icon instead of a count. Name its meaning with `badgeLabel`. */
  glyph?: IconName;
  /** The badge colour: the semantic variants. Default 'error'. */
  variant?: 'neutral' | 'info' | 'success' | 'warning' | 'error';
  /** Which corner of the anchor the badge sits on (start/end follow the reading direction). Default 'top-end'. */
  placement?: 'top-end' | 'top-start' | 'bottom-end' | 'bottom-start';
  /** The anchor's accessible name. Set: anchor and badge are one element, read as "{label}, {badge words}". */
  label?: string;
  /** The badge's words for a dot or glyph (a dot defaults to the catalog word for new). */
  badgeLabel?: string;
  /** Makes the anchor and badge one button named by `label` and the badge words (give it a `label`). */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
}

/** A label badge (core Badge). */
export type BadgeLabelProps = BadgeCoreProps &
  RNBaseProps & {
    [
      K in Exclude<keyof BadgeAnchoredCoreProps, keyof BadgeCoreProps>
    ]?: undefined;
  };
/** An anchored badge: a count, dot or glyph on a corner of its children. */
export type BadgeAnchoredProps = BadgeAnchoredCoreProps & RNBaseProps;
export type BadgeProps = BadgeLabelProps | BadgeAnchoredProps;

function isAnchored(props: BadgeProps): props is BadgeAnchoredProps {
  return props.children !== undefined;
}

export function Badge(props: BadgeProps): React.JSX.Element {
  const {...base} = props;
  useInspectable('Badge', base, base.variant);
  if (isAnchored(base)) {
    return <AnchoredBadge inspectName="Badge" {...base} />;
  }
  return <LabelBadge {...base} />;
}

function LabelBadge({
  variant = 'neutral',
  appearance = 'filled',
  label,
  icon,
  accessibilityLabel,
  ...base
}: BadgeLabelProps): React.JSX.Element {
  const selfAlign = useContentAlignSelf();
  const s = useBadgeStyles();
  // In an Item slot the badge centres on the label's first line, as a StatusDot does (internal/itemLineMark).
  const {lift} = useItemLineMark();
  const strings = useStrings();
  const a = useAstryx();
  // Theme component overrides (DECISIONS I13), after the variant fill and words.
  const isOutline = appearance === 'outline';
  const o = useComponentOverrides(
    'Badge',
    {variant},
    {
      fontWeight: a.tokens.font.weight.semibold,
      currentColor: (isOutline ? s.outlineWords : s.words)[variant].color,
    },
  );
  // Outline: the theme's type settings stay, but the stroke and word colour are the outline's (a theme's fill colour
  // would not read on a badge with no fill).
  const words = isOutline
    ? {...o.text, ...s.outlineWords[variant]}
    : o.text === undefined
      ? s.words[variant]
      : {...s.words[variant], ...o.text};
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...screenReaderElementProps()}
      accessibilityRole="text"
      accessibilityLabel={
        accessibilityLabel !== undefined && accessibilityLabel !== ''
          ? accessibilityLabel
          : composeLabel(strings, [label])
      }
      {...baseProps}
      style={[
        s.root,
        selfAlign,
        lift !== 0 && {transform: [{translateY: lift}]},
        isOutline ? null : s.fill[variant],
        o.root,
        isOutline && s.outline[variant],
        baseProps.style,
      ]}>
      {icon !== undefined ? (
        <SurroundingText color={words.color}>
          <Icon icon={icon} size="xsm" />
        </SurroundingText>
      ) : null}
      <RNText
        style={[s.label, words]}
        numberOfLines={1}
        ellipsizeMode="tail"
        {...textRamp('supporting')}>
        {label}
      </RNText>
    </View>
  );
}
// Words in a row's end slot (Item stacks them under the label at large text).
markWordContent(Badge);
