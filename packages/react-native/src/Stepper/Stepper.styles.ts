// Copyright (c) Meta Platforms, Inc. and affiliates.

// Stepper styles (rn-library.md section 4; proposal B §2.2). The frame and the compact summary row; every step visual
// lives in Step.styles.ts. Steps sit `space.s1` apart in either orientation (core `horizontal`/`vertical`); on-track
// layouts join them edge to edge so the connectors meet. The
// summary row (a collapsed horizontal Stepper) sits `space.s2` under the track: the active step's label (body,
// medium, `textPrimary`) between Previous/Next IconButtons (B03, `sm`, ghost).
import type {TextStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

/** core horizontalOptions default: `{minimumStepWidth: 112, collapsedVariant: 'withLabelAndControls'}`. */
export const STEPPER_MINIMUM_STEP_WIDTH = 112;

export const useStepperStyles = createStyles(a => ({
  root: {alignSelf: 'stretch'},
  list: {gap: a.tokens.space.s1},
  horizontal: {flexDirection: 'row'},
  vertical: {flexDirection: 'column'},
  onTrack: {gap: 0},
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: a.tokens.space.s2,
    paddingTop: a.tokens.space.s2,
  },
  summaryLabel: {
    ...textStyle(a, 'body'),
    ...a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.medium),
    color: a.tokens.color.textPrimary,
    flexGrow: 1,
    flexShrink: 1,
    textAlign: 'center',
  } satisfies TextStyle,
}));
