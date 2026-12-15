// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useState} from 'react';
import {Button, Text} from '@astryxdesign/react-native';
import {
  NavigationRoot,
  createTabs,
  tabIcon,
} from '@astryxdesign/react-native/navigation';
import {ScreenScroll} from '@astryxdesign/react-native/unstable/navigation';
import {createStyles} from '@astryxdesign/react-native/styles';

// Two drawn tabs and no stack: the library draws the tab bar itself, so this template runs on iOS and Android alike.
type HomeTabs = {Home: undefined; Settings: undefined};

const Tabs = createTabs<HomeTabs>();

// The screens' content gutter and row gap, from the theme's spacing tokens (ScreenScroll pads the chrome's insets only).
const useStyles = createStyles(a => ({
  content: {
    paddingHorizontal: a.tokens.space.s4,
    paddingVertical: a.tokens.space.s4,
    gap: a.tokens.space.s4,
  },
}));

function HomeScreen(): React.JSX.Element {
  const s = useStyles();
  const [count, setCount] = useState(0);
  return (
    <ScreenScroll contentContainerStyle={s.content}>
      <Text>Welcome to {{displayName}}.</Text>
      <Text>{`Tapped ${count} ${count === 1 ? 'time' : 'times'}.`}</Text>
      <Button label="Tap" onClick={() => setCount(value => value + 1)} />
    </ScreenScroll>
  );
}

function SettingsScreen(): React.JSX.Element {
  const s = useStyles();
  return (
    <ScreenScroll contentContainerStyle={s.content}>
      <Text>{{displayName}} settings</Text>
    </ScreenScroll>
  );
}

function Navigator(): React.JSX.Element {
  // The library's drawn tab bar (no `render`): it styles itself from the theme, so it takes no screen options; each
  // screen's `options` name its tab.
  return (
    <Tabs.Navigator>
      <Tabs.Screen
        name="Home"
        component={HomeScreen}
        options={{title: 'Home', tabBarIcon: tabIcon('home')}}
      />
      <Tabs.Screen
        name="Settings"
        component={SettingsScreen}
        options={{title: 'Settings', tabBarIcon: tabIcon('person')}}
      />
    </Tabs.Navigator>
  );
}

export default function App(): React.JSX.Element {
  return (
    <NavigationRoot>
      <Navigator />
    </NavigationRoot>
  );
}
