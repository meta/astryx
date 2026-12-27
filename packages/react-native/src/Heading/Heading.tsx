// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Heading — a section title (core Heading).
 * @input children (the words), level 1–6, type (display override), weight, color, maxLines, justify, hasStrikethrough,
 *   accessibilityLevel; id/isHidden
 * @output one React Native `Text` with the header role, styled from the theme's heading (or display) type
 * @position above the content it titles; `color="inherit"` takes the surrounding owner's colour
 * RN/system control: React Native `Text` with `accessibilityRole="header"` (the platform heading trait). RN 0.88
 * has no heading-level property, so the level is visual only (examples.gaps).
 * Composition: none (a text slot).
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useSurroundingText} from '../internal/surroundingText';
import {useComponentOverrides} from '../theme/componentOverrides';
import {textRamp, typeStyleKey} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {HeadingCoreProps} from './Heading.contract';
import {resolveHeadingLevel} from './internal/level';
import {useHeadingStyles} from './Heading.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type HeadingProps = HeadingCoreProps & RNBaseProps;

export function Heading({
  level: requestedLevel,
  type,
  weight,
  children,
  accessibilityLevel,
  color = 'primary',
  maxLines = 0,
  justify = 'start',
  hasStrikethrough = false,
  ...base
}: HeadingProps): React.JSX.Element {
  useInspectable('Heading', base);
  const level = resolveHeadingLevel(requestedLevel);
  const s = useHeadingStyles();
  const surrounding = useSurroundingText();
  // React Native 0.88 exposes no heading level to VoiceOver or TalkBack (no aria-level): the outline level
  // (`accessibilityLevel`, else `level`) cannot be conveyed and the header role is all that is set (examples.gaps).
  // eslint-disable-next-line no-void -- read on purpose: the prop is accepted, and its omission is listed, not hidden
  void accessibilityLevel;
  const a = useAstryx();
  // Theme component overrides (DECISIONS I13). Every published theme's heading rules restate the type ramp textStyle()
  // already draws (listed in componentReport.equivalent), so this layer carries only what a provider adds.
  const typeWeight =
    a.tokens.font[typeStyleKey(type ?? {heading: level})].weight;
  const o = useComponentOverrides(
    'Heading',
    {level, type, weight},
    {
      family: 'heading',
      fontWeight:
        weight !== undefined ? a.tokens.font.weight[weight] : typeWeight,
    },
  );
  const colorStyle =
    color === 'inherit'
      ? surrounding.color !== undefined
        ? {color: surrounding.color}
        : s.color.primary
      : s.color[color];
  const baseProps = baseTargetProps(base);
  return (
    <RNText
      {...baseProps}
      accessibilityRole="header"
      {...textRamp(type ?? {heading: level})}
      {...(maxLines > 0
        ? {numberOfLines: maxLines, ellipsizeMode: 'tail' as const}
        : null)}
      style={[
        s.root,
        type ? s.display[type] : s.level[`h${level}`],
        weight !== undefined && s.weight[weight],
        o.text,
        colorStyle,
        s.justify[justify],
        hasStrikethrough && s.strikethrough,
        baseProps.style,
      ]}>
      {children}
    </RNText>
  );
}
