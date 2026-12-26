// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Code — a short inline code reference (core Code).
 * @input children (the code words), color, size; id/isHidden
 * @output one RN Text in the theme's code type on a muted fill with rounded corners
 * @position beside or inside prose: function names, props, paths, flags (CodeBlock for snippets)
 * RN/system control: React Native `Text` (no platform code view); it keeps the platform's text scaling and
 *   selection. Placed inside a caller's RN Text it becomes a span of that text.
 * Composition: `color="inherit"` and `size="inherit"` read the surrounding owner's colour and type through
 *   SurroundingText; with no owner they fall back to the primary colour and the code size.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import type {TextStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useSurroundingText} from '../internal/surroundingText';
import {textRamp} from '../theme/typography';
import type {CodeCoreProps} from './Code.contract';
import {useCodeStyles} from './Code.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CodeProps = CodeCoreProps & RNBaseProps;

export function Code({
  children,
  color = 'primary',
  size,
  ...base
}: CodeProps): React.JSX.Element {
  useInspectable('Code', base, undefined, size);
  const s = useCodeStyles();
  const surrounding = useSurroundingText();
  const colorStyle: TextStyle =
    color === 'inherit'
      ? surrounding.color !== undefined
        ? {color: surrounding.color}
        : s.color.primary
      : s.color[color];
  const inherited =
    size === 'inherit' && surrounding.textStyle
      ? {
          fontSize: surrounding.textStyle.fontSize,
          lineHeight: surrounding.textStyle.lineHeight,
        }
      : undefined;
  const baseProps = baseTargetProps(base);
  return (
    <RNText
      {...baseProps}
      {...(size === 'inherit' ? null : textRamp('code'))}
      style={[
        s.root,
        inherited,
        inherited && s.family,
        colorStyle,
        baseProps.style,
      ]}>
      {children}
    </RNText>
  );
}
