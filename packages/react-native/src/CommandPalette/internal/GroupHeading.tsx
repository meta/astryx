// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CommandPalette/internal/GroupHeading.tsx
 * @input A group heading's words
 * @output The visible heading of a result group: an RN Text with the header role
 * @position Drawn by CommandPaletteGroup (compound form) and by CommandPalette for each `auxiliaryData.group` run in
 *   its flattened results, where headings are rows of the windowed list beside the item rows. Never exported.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import {textRamp} from '../../theme/typography';
import {useCommandPaletteGroupStyles} from '../CommandPaletteGroup.styles';

export function GroupHeading({
  heading,
  testID,
}: {
  heading: string;
  testID?: string | undefined;
}): React.JSX.Element {
  const s = useCommandPaletteGroupStyles();
  return (
    <RNText
      accessibilityRole="header"
      style={s.heading}
      {...textRamp('supporting')}
      {...(testID !== undefined ? {testID} : null)}>
      {heading}
    </RNText>
  );
}
