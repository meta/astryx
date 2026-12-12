// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Platform} from 'react-native';
import {createTabs, tabIcon} from '@astryxdesign/react-native/navigation';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import {PUSHED_HEADER} from '../../headers';
import {reportingTab} from '../../shared/tabBarChrome';
import {NotesChrome} from './chrome';
import {person} from './data';
import type {NotesRootParams, NotesStackParams, NotesTabParams} from './routes';
import {HomeScreen} from './screens/HomeScreen';
import {
  NoteAuthorTitle,
  NoteFollowButton,
  NoteScreen,
} from './screens/NoteScreen';
import {MeScreen, PersonScreen} from './screens/ProfileScreen';
import {NotesStoreProvider} from './store';
import {STRINGS} from './strings';
import {useNavigationOptions, APP_CHROME_RENDER} from '../../../nav';
import type {StackOptions} from '../../../nav';

const Root = createStack<NotesRootParams>();
const Tabs = createTabs<NotesTabParams>();
const Stack = createStack<NotesStackParams>();

function HomeTab(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Stack.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
      <Stack.Screen
        name="Home"
        component={HomeScreen}
        options={{headerShown: false, title: STRINGS.homeTitle}}
      />
    </Stack.Navigator>
  );
}

function MeTab(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Stack.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
      <Stack.Screen
        name="Me"
        component={MeScreen}
        options={{headerShown: false, title: STRINGS.tabMe}}
      />
    </Stack.Navigator>
  );
}

function NotesTabs(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Tabs.Navigator
      render={APP_CHROME_RENDER}
      screenOptions={nav.tabs.with({lazy: false})}>
      <Tabs.Screen
        name="HomeTab"
        component={reportingTab(HomeTab)}
        options={{
          title: STRINGS.tabHome,
          tabBarIcon: tabIcon('home'),
          tabBarButtonTestID: 'notes-tab-home',
        }}
      />
      <Tabs.Screen
        name="MeTab"
        component={reportingTab(MeTab)}
        options={{
          title: STRINGS.tabMe,
          tabBarIcon: tabIcon('person'),
          tabBarButtonTestID: 'notes-tab-me',
        }}
      />
    </Tabs.Navigator>
  );
}

/** The note page's header: the author (avatar and name) as its title, Follow trailing. */
function noteOptions({route}: {route: {params?: object}}): StackOptions {
  const {noteId} = route.params as NotesRootParams['Note'];
  return {
    ...PUSHED_HEADER,
    title: STRINGS.noteTitle,
    // iOS: the author (avatar and name) and Follow in the system bar's slots; Android: the drawn header's title and bar
    // item, which the note page sets from the store (useNoteHeaderItems).
    ...(Platform.OS === 'ios'
      ? {
          headerTitle: () => <NoteAuthorTitle noteId={noteId} />,
          headerRight: () => <NoteFollowButton noteId={noteId} />,
        }
      : null),
  };
}

function NotesRoot(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Root.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
      <Root.Screen
        name="Tabs"
        component={NotesTabs}
        options={{headerShown: false}}
      />
      <Root.Screen name="Note" component={NoteScreen} options={noteOptions} />
      <Root.Screen
        name="Person"
        component={PersonScreen}
        options={({route}) => ({
          ...PUSHED_HEADER,
          title: person((route.params as NotesRootParams['Person']).personId)
            .name,
        })}
      />
    </Root.Navigator>
  );
}

export function NotesFeedApp(): React.JSX.Element {
  return (
    <NotesStoreProvider>
      <NotesChrome>
        <NotesRoot />
      </NotesChrome>
    </NotesStoreProvider>
  );
}
