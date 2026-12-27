// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {ColorValue} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';

/** The library Icon's `md` side in dp (the package does not export its icon sizes). */
const GLYPH_DP = 20;

const styles = StyleSheet.create({
  // Physical corners: laid out left to right whatever the layout direction (the glyph is symmetric).
  box: {position: 'relative', direction: 'ltr'},
  corner: {position: 'absolute'},
});

type Corner = 'tl' | 'tr' | 'bl' | 'br';
const CORNERS: readonly Corner[] = ['tl', 'tr', 'bl', 'br'];

export function FullscreenGlyph({
  color,
  isExit = false,
}: {
  color: ColorValue;
  isExit?: boolean;
}): React.JSX.Element {
  const a = useAstryx();
  const side = a.scaled(GLYPH_DP);
  const stroke = a.tokens.size.borderWidth * 2;
  const arm = side * 0.36;
  const inset = side * 0.08;
  return (
    <View
      style={[styles.box, {width: side, height: side}]}
      accessible={false}
      importantForAccessibility="no-hide-descendants">
      {CORNERS.map(corner => {
        const top = corner[0] === 't';
        const left = corner[1] === 'l';
        // Out (enter): the bracket's corner sits at the box's corner. In (exit): it sits toward the centre, opening out.
        const openTop = isExit ? top : !top;
        const openLeft = isExit ? left : !left;
        // The bracket's two arms: the borders on the sides it does not open to.
        const arms = {
          borderTopWidth: openTop ? 0 : stroke,
          borderBottomWidth: openTop ? stroke : 0,
          borderLeftWidth: openLeft ? 0 : stroke,
          borderRightWidth: openLeft ? stroke : 0,
        };
        return (
          <View
            key={corner}
            style={[
              styles.corner,
              {
                width: arm,
                height: arm,
                borderColor: color,
                [top ? 'top' : 'bottom']: isExit
                  ? side / 2 - arm - inset / 2
                  : inset,
                [left ? 'left' : 'right']: isExit
                  ? side / 2 - arm - inset / 2
                  : inset,
              },
              arms,
            ]}
          />
        );
      })}
    </View>
  );
}
