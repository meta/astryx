// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CommandPalette/internal/slotContent.tsx
 * @input A content slot's value and the text style to draw words in
 * @output `wordsOf(node)` (the slot's words when it is a string or a number) and `SlotContent`, which draws words in
 *   an RN Text with the given style and passes any other node through under SurroundingText
 * @position React Native draws words only inside Text, while core's slots (Empty children, Footer children,
 *   emptySearchText, endContent) take a string or a node. Shared by the palette parts; never exported.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import type {StyleProp, TextStyle} from 'react-native';
import {
  SurroundingText,
  type SurroundingTextValue,
} from '../../internal/surroundingText';
import {textRamp, type TextType} from '../../theme/typography';

export function wordsOf(node: React.ReactNode): string | undefined {
  return typeof node === 'string' || typeof node === 'number'
    ? String(node)
    : undefined;
}

export function isRenderable(node: React.ReactNode): boolean {
  return node !== undefined && node !== null && node !== false && node !== '';
}

export function SlotContent({
  children,
  style,
  type,
}: {
  children: React.ReactNode;
  style: TextStyle;
  type: TextType;
}): React.JSX.Element {
  const words = wordsOf(children);
  if (words !== undefined) {
    return (
      <RNText style={style as StyleProp<TextStyle>} {...textRamp(type)}>
        {words}
      </RNText>
    );
  }
  return (
    // The style's colour is a theme colour (every caller passes a token from its styles table).
    <SurroundingText
      {...(style.color !== undefined && style.color !== null
        ? {color: style.color as NonNullable<SurroundingTextValue['color']>}
        : null)}
      textStyle={style}>
      {children}
    </SurroundingText>
  );
}
