// Copyright (c) Meta Platforms, Inc. and affiliates.

// styles; the inline more/less control is `color.textSecondary` in the semibold body weight. The measuring copy is an
// invisible layer (opacity 0, not a disabled state) laid over the frame, so its lines break at the frame's width.
import type {TextStyle} from 'react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {fontWeights} from '../internal/copies';

export const useExpandableTextStyles = createStyles(a => ({
  root: {alignSelf: 'stretch'},
  control: {
    color: a.tokens.color.textSecondary,
    ...fontWeights(a).body.semibold,
  } satisfies TextStyle,
  measure: {position: 'absolute', top: 0, start: 0, end: 0, opacity: 0},
}));
