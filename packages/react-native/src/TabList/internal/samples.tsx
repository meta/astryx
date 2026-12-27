// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TabList/internal/samples.tsx
 * @input A sample's controlled value and its tabs
 * @output Doc-site frames for the Tab family's examples: a padded column (so isFullBleed has padding to cancel) and a
 *   screen-bottom tab-bar frame
 * @position Examples only (Tab, TabList, TabMenu). Not exported.
 */
import React from 'react';
import {View} from 'react-native';
import {useFullWidth} from '../../Layout/internal/fullWidth';
import {VStack} from '../../VStack/VStack';
import {TabList} from '../TabList';
import {useTabSampleStyles} from './samples.styles';

export function SampleColumn({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <VStack gap={3} padding={4}>
      {children}
    </VStack>
  );
}

/**
 * A phone screen's bottom edge: the tab bar sits on a surface with a hairline above it, as wide as the room it is
 * offered (the Layout family's width floor), so `layout="fill"` spreads the tabs across it as a tab bar does.
 */
export function TabBarFrame({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useTabSampleStyles();
  const fullWidth = useFullWidth();
  return <View style={[s.bar, fullWidth]}>{children}</View>;
}

/** A TabList holding its own selection, for the part examples (Tab, TabMenu), whose props are the part's. */
export function SampleTabs({
  initial,
  hasDivider = false,
  children,
}: {
  initial: string;
  hasDivider?: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  const [value, setValue] = React.useState(initial);
  return (
    <SampleColumn>
      <TabList value={value} onChange={setValue} hasDivider={hasDivider}>
        {children}
      </TabList>
    </SampleColumn>
  );
}
