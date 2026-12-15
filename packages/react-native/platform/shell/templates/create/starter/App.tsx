// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button, Text} from '@astryxdesign/react-native';
import {
  NavigationRoot,
  useNavigationOptions,
} from '@astryxdesign/react-native/navigation';
import {
  ScreenScroll,
  StackHeader,
  StackHeaderLargeTitle,
  createStack,
} from '@astryxdesign/react-native/unstable/navigation';
import {createStyles} from '@astryxdesign/react-native/styles';
import type {StackScreenProps} from '@astryxdesign/react-native/unstable/navigation';

// The routes of the stack and the params each one takes.
type RootStack = {Home: undefined; Details: {from: string}};

const Stack = createStack<RootStack>();

// The screens' content gutter and row gap, from the theme's spacing tokens (ScreenScroll pads the chrome's insets only).
const useStyles = createStyles(a => ({
  content: {
    paddingHorizontal: a.tokens.space.s4,
    paddingVertical: a.tokens.space.s4,
    gap: a.tokens.space.s4,
  },
}));

function HomeScreen({
  navigation,
}: StackScreenProps<RootStack, 'Home'>): React.JSX.Element {
  const s = useStyles();
  return (
    <ScreenScroll contentContainerStyle={s.content}>
      {/* The screen's large title under the bar, collapsing on scroll. */}
      <StackHeader title={<StackHeaderLargeTitle title="{{displayName}}" />} />
      <Text>Welcome to {{displayName}}.</Text>
      <Button
        label="Open details"
        onClick={() => navigation.navigate('Details', {from: 'Home'})}
      />
    </ScreenScroll>
  );
}

function DetailsScreen({
  route,
}: StackScreenProps<RootStack, 'Details'>): React.JSX.Element {
  const s = useStyles();
  return (
    <ScreenScroll contentContainerStyle={s.content}>
      <Text>{`Opened from ${route.params?.from ?? 'nowhere'}.`}</Text>
    </ScreenScroll>
  );
}

function Navigator(): React.JSX.Element {
  // The native navigation bar (render="system"; the app lists the navigation capability), styled from the theme's tokens;
  // each screen's `options` merge over them.
  const nav = useNavigationOptions();
  return (
    <Stack.Navigator render="system" screenOptions={nav.stack}>
      <Stack.Screen
        name="Home"
        component={HomeScreen}
        options={{title: '{{displayName}}'}}
      />
      <Stack.Screen
        name="Details"
        component={DetailsScreen}
        options={{title: 'Details'}}
      />
    </Stack.Navigator>
  );
}

export default function App(): React.JSX.Element {
  return (
    <NavigationRoot>
      <Navigator />
    </NavigationRoot>
  );
}
