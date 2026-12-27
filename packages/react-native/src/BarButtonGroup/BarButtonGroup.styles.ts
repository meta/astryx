// Copyright (c) Meta Platforms, Inc. and affiliates.

// BarButtonGroup styles (LIBRARY ADDITION). iOS: the runs side by side `space.s2` apart (the
// glass group's spacing, so neighbouring capsules blend when they touch); a shared capsule is 44 pt tall with its
// buttons edge to edge inside it. The gap equals the group's spacing, so at rest neighbouring capsules stay separate
// (the reference rule: shapes separate when gap ≥ spacing) and blend only as they move closer. No clipping on the glass
// (it would cut the glass's own edge highlight). Android: Material 3's top app bar actions in a row, no gap (each a
// 48 dp target).
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {BAR_TARGET} from '../BarButton/BarButton.styles';

export const useBarButtonGroupStyles = createStyles(a => ({
  row: {flexDirection: 'row', alignItems: 'center'} satisfies ViewStyle,
  gap: {gap: a.tokens.space.s2} satisfies ViewStyle,
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    height: BAR_TARGET,
  } satisfies ViewStyle,
  flexible: {flexGrow: 1} satisfies ViewStyle,
}));
