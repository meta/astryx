// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Layout/internal/samples.tsx
 * @input Words for a tile; a frame height
 * @output Example-only stand-ins: a muted tile, a filling block, and a bordered preview frame of a fixed height
 * @position Used by the B05 examples (Center, AspectRatio, Grid, Section, ScrollableArea, Layout parts, FormLayout,
 *   AppShell); not exported. The frame marks the safe area as owned: the doc site's preview is not a screen root,
 *   so a Layout or AppShell inside it does not add the app's insets or keyboard space again.
 */
import React from 'react';
import {View} from 'react-native';
import {Text} from '../../Text/Text';
import {useLayoutStyles} from '../Layout.styles';
import {useFullWidth} from './fullWidth';
import {SafeAreaOwnerContext} from './safeArea';

export function SampleTile({
  label,
  isTall = false,
}: {
  label: string;
  isTall?: boolean;
}): React.JSX.Element {
  const s = useLayoutStyles();
  return (
    <View style={[s.sample.tile, isTall && s.sample.tileTall]}>
      <Text type="label">{label}</Text>
    </View>
  );
}

/** A block that fills its slot (flex 1) and centres its words: a stand-in for media or a chart. */
export function SampleBlock({label}: {label: string}): React.JSX.Element {
  const s = useLayoutStyles();
  return (
    <View style={s.sample.block}>
      <Text type="supporting" color="secondary">
        {label}
      </Text>
    </View>
  );
}

export function SampleFrame({
  height,
  children,
}: {
  height?: 'short' | 'tall';
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useLayoutStyles();
  const fullWidth = useFullWidth();
  return (
    <SafeAreaOwnerContext.Provider value>
      <View
        style={[
          s.sample.frame,
          fullWidth,
          height !== undefined && s.sample.frameHeight[height],
        ]}>
        {children}
      </View>
    </SafeAreaOwnerContext.Provider>
  );
}
