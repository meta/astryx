// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button, Markdown, Text} from '@astryxdesign/react-native';
import {
  NavigationRoot,
  createTabs,
  tabIcon,
  useNavigationOptions,
} from '@astryxdesign/react-native/navigation';
import {
  ScreenScroll,
  StackHeader,
  StackHeaderLargeTitle,
  createStack,
} from '@astryxdesign/react-native/unstable/navigation';
import {createStyles} from '@astryxdesign/react-native/styles';
import type {
  CompositeScreenProps,
  NavigatorScreenParams,
  TabScreenProps,
} from '@astryxdesign/react-native/navigation';
import type {StackScreenProps} from '@astryxdesign/react-native/unstable/navigation';

// A small artifacts app: tabs (the list and a settings screen) inside a stack that opens one artifact.
type HomeTabs = {Artifacts: undefined; Settings: undefined};
type RootStack = {
  Home: NavigatorScreenParams<HomeTabs> | undefined;
  Artifact: {id: string};
};

const Stack = createStack<RootStack>();
const Tabs = createTabs<HomeTabs>();

// The screens' content gutter and row gap, from the theme's spacing tokens (ScreenScroll pads the chrome's insets only).
const useStyles = createStyles(a => ({
  content: {
    paddingHorizontal: a.tokens.space.s4,
    paddingVertical: a.tokens.space.s4,
    gap: a.tokens.space.s4,
  },
}));

/** The sample artifacts: Markdown documents, keyed by id. A real app loads them from storage or the network. */
const ARTIFACTS: ReadonlyArray<{id: string; title: string; body: string}> = [
  {
    id: 'welcome',
    title: 'Welcome',
    body: '# Welcome\n\nThis artifact is **Markdown**, drawn by the `Markdown` component.\n\n- Lists\n- `code`\n- [Links](https://example.com)',
  },
  {
    id: 'notes',
    title: 'Notes',
    body: '# Notes\n\nEdit `ARTIFACTS` in App.tsx to change these documents.',
  },
];

type ArtifactsProps = CompositeScreenProps<
  TabScreenProps<HomeTabs, 'Artifacts'>,
  StackScreenProps<RootStack>
>;

function ArtifactsScreen({navigation}: ArtifactsProps): React.JSX.Element {
  const s = useStyles();
  return (
    <ScreenScroll contentContainerStyle={s.content}>
      {ARTIFACTS.map(artifact => (
        <Button
          key={artifact.id}
          label={artifact.title}
          onClick={() => navigation.navigate('Artifact', {id: artifact.id})}
        />
      ))}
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

function ArtifactScreen({
  route,
}: StackScreenProps<RootStack, 'Artifact'>): React.JSX.Element {
  const s = useStyles();
  const artifact = ARTIFACTS.find(item => item.id === route.params?.id);
  return (
    <ScreenScroll contentContainerStyle={s.content}>
      {artifact ? (
        <Markdown>{artifact.body}</Markdown>
      ) : (
        <Text>Not found.</Text>
      )}
    </ScreenScroll>
  );
}

function HomeScreen(): React.JSX.Element {
  // The library's drawn tab bar (no `render`): it styles itself from the theme, so it takes no screen options. The stack
  // screen's large title under the bar, collapsing on scroll, comes from its composed header.
  return (
    <>
      <StackHeader title={<StackHeaderLargeTitle title="{{displayName}}" />} />
      <Tabs.Navigator>
        <Tabs.Screen
          name="Artifacts"
          component={ArtifactsScreen}
          options={{title: 'Artifacts', tabBarIcon: tabIcon('home')}}
        />
        <Tabs.Screen
          name="Settings"
          component={SettingsScreen}
          options={{title: 'Settings', tabBarIcon: tabIcon('person')}}
        />
      </Tabs.Navigator>
    </>
  );
}

function Navigator(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Stack.Navigator render="system" screenOptions={nav.stack}>
      <Stack.Screen
        name="Home"
        component={HomeScreen}
        options={{title: '{{displayName}}'}}
      />
      <Stack.Screen
        name="Artifact"
        component={ArtifactScreen}
        options={{title: 'Artifact'}}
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
