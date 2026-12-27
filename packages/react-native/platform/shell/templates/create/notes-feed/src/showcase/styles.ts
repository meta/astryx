// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {ColorValue} from 'react-native';
import type {Astryx} from '@astryxdesign/react-native';
import type {ShowcaseTone} from './registry';

/** The tile colours of a tone: the fill and the mark. */
export function toneColors(
  a: Astryx,
  tone: ShowcaseTone,
): {fill: ColorValue; mark: ColorValue} {
  const c = a.tokens.color;
  const fills: Record<ShowcaseTone, ColorValue> = {
    blue: c.backgroundBlue,
    cyan: c.backgroundCyan,
    gray: c.backgroundGray,
    green: c.backgroundGreen,
    orange: c.backgroundOrange,
    pink: c.backgroundPink,
    purple: c.backgroundPurple,
    red: c.backgroundRed,
    teal: c.backgroundTeal,
    yellow: c.backgroundYellow,
  };
  const marks: Record<ShowcaseTone, ColorValue> = {
    blue: c.textBlue,
    cyan: c.textCyan,
    gray: c.textGray,
    green: c.textGreen,
    orange: c.textOrange,
    pink: c.textPink,
    purple: c.textPurple,
    red: c.textRed,
    teal: c.textTeal,
    yellow: c.textYellow,
  };
  return {fill: fills[tone], mark: marks[tone]};
}
