// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ViewSwitch: in-page view switching the way each platform does it (rulebook R30) — iOS the library SegmentedControl
 * (≤ 5 noun segments, the `select` haptic the library plays), Android the library TabList (Material 3's top tab strip).
 * Both expose one role with `selected` on the current member and the group's name (R46). Used for Home's For you /
 * Following and the Profile's Posts / Replies / Reposts.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import {
  SegmentedControl,
  SegmentedControlItem,
  Tab,
  TabList,
} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';

export interface ViewOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface ViewSwitchProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly ViewOption<T>[];
  /** iOS: hug the segments (a header title) or fill the width (in content). */
  layout?: 'hug' | 'fill';
  id: string;
}

const useSwitchStyles = createStyles(a => ({
  android: {paddingTop: a.tokens.space.s1},
}));

export function ViewSwitch<T extends string>({
  label,
  value,
  onChange,
  options,
  layout = 'fill',
  id,
}: ViewSwitchProps<T>): React.JSX.Element {
  const s = useSwitchStyles();
  const change = (next: string) => onChange(next as T);
  if (Platform.OS === 'android') {
    return (
      <View style={s.android} accessibilityLabel={label}>
        <TabList
          value={value}
          onChange={change}
          layout="fill"
          hasDivider
          id={id}>
          {options.map(option => (
            <Tab
              key={option.value}
              value={option.value}
              label={option.label}
              id={`${id}-${option.value}`}
            />
          ))}
        </TabList>
      </View>
    );
  }
  return (
    <SegmentedControl
      label={label}
      value={value}
      onChange={change}
      layout={layout}
      id={id}>
      {options.map(option => (
        <SegmentedControlItem
          key={option.value}
          value={option.value}
          label={option.label}
          id={`${id}-${option.value}`}
        />
      ))}
    </SegmentedControl>
  );
}
