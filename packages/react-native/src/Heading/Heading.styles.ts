// Copyright (c) Meta Platforms, Inc. and affiliates.

// Heading styles (rn-library.md section 4; proposal B §3). Levels read the theme's heading type styles; `type`
// swaps in a display style. Colour and weight tables come from Text's styles so both read the same tokens.
import type {TextStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {fontWeights, textColors} from '../Text/Text.styles';
import {textStyle, type HeadingLevel} from '../theme/typography';
import type {HeadingCoreProps} from './Heading.contract';

export const HEADING_LEVELS: readonly HeadingLevel[] = [1, 2, 3, 4, 5, 6];
type DisplayType = NonNullable<HeadingCoreProps['type']>;

export const useHeadingStyles = createStyles(a => ({
  root: {flexShrink: 1},
  level: Object.fromEntries(
    HEADING_LEVELS.map(level => [`h${level}`, textStyle(a, {heading: level})]),
  ) as Record<`h${HeadingLevel}`, TextStyle>,
  display: {
    'display-1': textStyle(a, 'display-1'),
    'display-2': textStyle(a, 'display-2'),
    'display-3': textStyle(a, 'display-3'),
  } satisfies Record<DisplayType, TextStyle>,
  color: textColors(a),
  weight: fontWeights(a).heading,
  justify: {
    start: {},
    center: {textAlign: 'center'},
    end: {alignSelf: 'flex-end'},
  },
  strikethrough: {textDecorationLine: 'line-through'},
}));
