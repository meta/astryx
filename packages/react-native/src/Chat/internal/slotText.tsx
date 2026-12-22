// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Chat/internal/slotText.tsx
 * @input A Chat content slot's node and the text style it should take when it is plain words
 * @output `SlotText`: strings and numbers wrapped in a themed RN Text (RN views cannot hold bare strings); elements
 *   are returned as given, inside a SurroundingText so Text/Icon children with `inherit` take the slot's colour
 * @position Shared by the Chat parts' name, metadata, timestamp, footer and notice slots.
 */
import React from 'react';
import {Text, type TextStyle} from 'react-native';
import {
  SurroundingText,
  type SurroundingTextValue,
} from '../../internal/surroundingText';
import {textRamp} from '../../theme/typography';
import type {TextStyleType} from '../../theme/typography';

export function SlotText({
  node,
  style,
  ramp,
  numberOfLines,
}: {
  node: React.ReactNode;
  style: TextStyle;
  ramp: TextStyleType;
  numberOfLines?: number;
}): React.JSX.Element {
  const color = style.color as SurroundingTextValue['color'];
  return (
    <SurroundingText
      {...(color !== undefined ? {color} : null)}
      textStyle={style}>
      {React.Children.map(node, child =>
        typeof child === 'string' || typeof child === 'number' ? (
          <Text
            style={style}
            {...textRamp(ramp)}
            {...(numberOfLines !== undefined ? {numberOfLines} : null)}>
            {child}
          </Text>
        ) : (
          child
        ),
      )}
    </SurroundingText>
  );
}
