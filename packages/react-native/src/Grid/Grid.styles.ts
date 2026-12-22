// Copyright (c) Meta Platforms, Inc. and affiliates.

// Grid styles (rn-library.md section 4; proposal B §2.2). Gaps are the core spacing steps (space.s<n>, read through
// B03's `spaceValue`); the column gap is drawn as half a gap of padding on each side of every cell inside a row
// that is pulled out by half a gap, so equal percentage widths stay exact with no measurement.
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';

type Align = 'start' | 'center' | 'end' | 'stretch';

// Inside a cell (a column): the vertical `align` is the main axis, the horizontal `justify` the cross axis.
const VERTICAL: Readonly<Record<Align, ViewStyle>> = {
  start: {justifyContent: 'flex-start'},
  center: {justifyContent: 'center'},
  end: {justifyContent: 'flex-end'},
  stretch: {justifyContent: 'flex-start'},
};
const HORIZONTAL: Readonly<Record<Align, ViewStyle>> = {
  start: {alignItems: 'flex-start'},
  center: {alignItems: 'center'},
  end: {alignItems: 'flex-end'},
  stretch: {alignItems: 'stretch'},
};

export const useGridStyles = createStyles(() => ({
  // Cells wrap in logical inline order (the row flips under RTL); a line is as tall as its tallest cell.
  tracks: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch'},
  cell: {flexDirection: 'column'},
  align: VERTICAL,
  justify: HORIZONTAL,
}));
