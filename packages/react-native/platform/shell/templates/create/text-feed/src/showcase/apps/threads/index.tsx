// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Platform, View} from 'react-native';
import {createTabs, tabIcon} from '@astryxdesign/react-native/navigation';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import {INLINE_ROOT_HEADER, PUSHED_HEADER} from '../../headers';
import {reportingTab} from '../../shared/tabBarChrome';
import {TextFeedChrome} from './chrome';
import {ComposerProvider, useComposer} from './compose';
import {ME, person} from './data';
import type {
  TextFeedRootParams,
  TextFeedStackParams,
  TextFeedTabParams,
} from './routes';
import {ActivityScreen} from './screens/ActivityScreen';
import {ComposeSheet} from './screens/ComposeSheet';
import {HomeScreen} from './screens/HomeScreen';
import {MediaViewer} from './screens/MediaViewer';
import {PersonMenu, PersonScreen, ProfileScreen} from './screens/ProfileScreen';
import {SearchScreen, TagScreen} from './screens/SearchScreen';
import {ThreadScreen} from './screens/ThreadScreen';
import {TextFeedStoreProvider, useTextFeedStore} from './store';
import {STRINGS} from './strings';
import {useNavigationOptions, APP_CHROME_RENDER} from '../../../nav';

const Root = createStack<TextFeedRootParams>();
const Tabs = createTabs<TextFeedTabParams>();
const Stack = createStack<TextFeedStackParams>();

type TabRoot = 'Home' | 'Search' | 'Activity' | 'Profile';

const renderPersonMenu = () => <PersonMenu />;
/** iOS: the More menu in the system bar's slot; Android sets it as a bar item from the screen (usePersonHeaderItems). */
const PERSON_MENU =
  Platform.OS === 'ios' ? {headerRight: renderPersonMenu} : null;

/** One tab's native stack: its root page plus the pages any tab can push. */
function TabStack({root}: {root: TabRoot}): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Stack.Navigator
      render={APP_CHROME_RENDER}
      screenOptions={nav.stack}
      initialRouteName={root}>
      {root === 'Home' ? (
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{...INLINE_ROOT_HEADER, title: STRINGS.homeTitle}}
        />
      ) : null}
      {root === 'Search' ? (
        <Stack.Screen
          name="Search"
          component={SearchScreen}
          options={{title: STRINGS.searchTitle}}
        />
      ) : null}
      {root === 'Activity' ? (
        <Stack.Screen
          name="Activity"
          component={ActivityScreen}
          options={{title: STRINGS.activityTitle}}
        />
      ) : null}
      {root === 'Profile' ? (
        <Stack.Screen
          name="Profile"
          component={ProfileScreen}
          options={{...INLINE_ROOT_HEADER, title: ME.handle}}
        />
      ) : null}
      <Stack.Screen
        name="Thread"
        component={ThreadScreen}
        options={{...PUSHED_HEADER, title: STRINGS.threadTitle}}
      />
      <Stack.Screen
        name="Person"
        component={PersonScreen}
        options={({route}) => ({
          ...PUSHED_HEADER,
          title: person(
            (route.params as TextFeedStackParams['Person']).personId,
          ).handle,
          ...PERSON_MENU,
        })}
      />
      <Stack.Screen
        name="Tag"
        component={TagScreen}
        options={({route}) => ({
          ...PUSHED_HEADER,
          title: `#${(route.params as TextFeedStackParams['Tag']).tag}`,
        })}
      />
    </Stack.Navigator>
  );
}

function HomeTab(): React.JSX.Element {
  return <TabStack root="Home" />;
}
function SearchTab(): React.JSX.Element {
  return <TabStack root="Search" />;
}
function ActivityTab(): React.JSX.Element {
  return <TabStack root="Activity" />;
}
function ProfileTab(): React.JSX.Element {
  return <TabStack root="Profile" />;
}
/** Never shown: the Compose tab button opens the compose sheet instead of selecting a tab. */
function ComposeTab(): React.JSX.Element {
  return <View />;
}

function TextFeedTabs(): React.JSX.Element {
  const nav = useNavigationOptions();
  const composer = useComposer();
  const {state} = useTextFeedStore();
  return (
    <>
      <Tabs.Navigator
        render={APP_CHROME_RENDER}
        screenOptions={nav.tabs.with({lazy: false})}>
        <Tabs.Screen
          name="HomeTab"
          component={reportingTab(HomeTab)}
          options={{
            title: STRINGS.tabHome,
            tabBarIcon: tabIcon('home'),
            tabBarButtonTestID: 'threads-tab-home',
          }}
        />
        <Tabs.Screen
          name="SearchTab"
          component={reportingTab(SearchTab)}
          options={{
            title: STRINGS.tabSearch,
            tabBarIcon: tabIcon('search'),
            tabBarButtonTestID: 'threads-tab-search',
          }}
        />
        <Tabs.Screen
          name="ComposeTab"
          component={reportingTab(ComposeTab)}
          options={{
            title: STRINGS.tabCompose,
            tabBarIcon: tabIcon('compose'),
            tabBarButtonTestID: 'threads-tab-compose',
            tabBarSelectionEnabled: false,
          }}
          listeners={{tabPress: () => composer.open({kind: 'new'})}}
        />
        <Tabs.Screen
          name="ActivityTab"
          component={reportingTab(ActivityTab)}
          options={{
            title: STRINGS.tabActivity,
            tabBarIcon: tabIcon('heart'),
            tabBarButtonTestID: 'threads-tab-activity',
            ...(state.activityUnread > 0
              ? {tabBarBadge: state.activityUnread}
              : null),
          }}
        />
        <Tabs.Screen
          name="ProfileTab"
          component={reportingTab(ProfileTab)}
          options={{
            title: STRINGS.tabProfile,
            tabBarIcon: tabIcon('person'),
            tabBarButtonTestID: 'threads-tab-profile',
          }}
        />
      </Tabs.Navigator>
      <ComposeSheet />
    </>
  );
}

function TextFeedRoot(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Root.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
      <Root.Screen
        name="Tabs"
        component={TextFeedTabs}
        options={{headerShown: false}}
      />
      <Root.Screen
        name="Media"
        component={MediaViewer}
        options={{
          presentation: 'fullScreenModal',
          headerShown: false,
          statusBarStyle: 'light',
        }}
      />
    </Root.Navigator>
  );
}

export function TextFeedApp(): React.JSX.Element {
  return (
    <TextFeedStoreProvider>
      <ComposerProvider>
        <TextFeedChrome>
          <TextFeedRoot />
        </TextFeedChrome>
      </ComposerProvider>
    </TextFeedStoreProvider>
  );
}
