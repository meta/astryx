// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/examples/internal/StageFill.tsx
 * @input The example's content
 * @output A plain layout column that takes the width it is offered, as a screen's row does
 * @position Examples only; not exported. A doc-site stage shrink-wraps an example that is not on its inner-width list,
 *   so a field or a row that fills its parent in an app (a range field, a stack's distributed items, a toolbar's fill
 *   item) collapses to its content there. The column asks for the window's width (a zero-height strut capped at
 *   `100%`): measured unbounded that is wider than the stage, so the stage lays it out bounded at its inner width
 *   (`stageState`'s "wraps"), where the cap resolves and the content fills the stage. It carries only layout props, so
 *   the example's printed source leaves it out.
 */
import React from 'react';
import {StyleSheet, View, useWindowDimensions} from 'react-native';

const styles = StyleSheet.create({
  fill: {alignSelf: 'stretch'},
  strut: {height: 0, maxWidth: '100%'},
});

export function StageFill({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const {width} = useWindowDimensions();
  return (
    <View style={styles.fill}>
      {children}
      <View style={[styles.strut, {width}]} />
    </View>
  );
}
