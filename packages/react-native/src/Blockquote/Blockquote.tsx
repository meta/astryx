// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Blockquote — a quotation with a rule on its inline-start edge and an optional attribution (core Blockquote).
 * @input children (the quotation), cite (the attribution); id/isHidden
 * @output a View: start-edge rule, the quotation in secondary body text, the attribution below in supporting text
 * @position in reading content: testimonials, excerpts, quoted passages (Banner is for callouts)
 * RN/system control: none fits — React Native has no quotation view or role; a View with a logical start border and
 *   RN `Text` for words.
 * Composition: string children and cite are drawn as Text; element children (Text, Code …) are placed as given and
 *   receive the quote's colour and type through SurroundingText (read by `color`/`type="inherit"`).
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {TextStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {SurroundingText} from '../internal/surroundingText';
import type {ColorValue} from '../theme/generated/Tokens';
import {textRamp} from '../theme/typography';
import type {BlockquoteCoreProps} from './Blockquote.contract';
import {useBlockquoteStyles} from './Blockquote.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type BlockquoteProps = BlockquoteCoreProps & RNBaseProps;

function Words({
  children,
  style,
  color,
  ramp,
}: {
  children: React.ReactNode;
  style: TextStyle;
  color: ColorValue;
  ramp: 'body' | 'supporting';
}): React.JSX.Element {
  if (typeof children === 'string' || typeof children === 'number') {
    return (
      <RNText style={style} {...textRamp(ramp)}>
        {children}
      </RNText>
    );
  }
  return (
    <SurroundingText color={color} textStyle={style}>
      {children}
    </SurroundingText>
  );
}

export function Blockquote({
  children,
  cite,
  ...base
}: BlockquoteProps): React.JSX.Element {
  useInspectable('Blockquote', base);
  const s = useBlockquoteStyles();
  const baseProps = baseTargetProps(base);
  const hasCite =
    cite !== undefined && cite !== null && cite !== false && cite !== '';
  return (
    <View {...baseProps} style={[s.root, baseProps.style]}>
      <Words style={s.quotation} color={s.quotation.color} ramp="body">
        {children}
      </Words>
      {hasCite ? (
        <Words style={s.cite} color={s.cite.color} ramp="supporting">
          {cite}
        </Words>
      ) : null}
    </View>
  );
}
