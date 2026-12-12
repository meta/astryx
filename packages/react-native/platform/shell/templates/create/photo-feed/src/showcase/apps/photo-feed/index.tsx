// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {AstryxProvider, useAstryx} from '@astryxdesign/react-native';
import {createTabs, tabIcon} from '@astryxdesign/react-native/navigation';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import {INLINE_ROOT_HEADER, PUSHED_HEADER} from '../../headers';
import {reportingTab} from '../../shared/tabBarChrome';
import {PhotoChrome} from './chrome';
import {ME, person} from './data';
import {PHOTO_ICON_MASKS} from './_standins/icons/icons';
import type {PhotoRootParams, PhotoStackParams, PhotoTabParams} from './routes';
import {ActivityScreen} from './screens/ActivityScreen';
import {CommentsSheet} from './screens/CommentsSheet';
import {CreateSheet} from './screens/CreateSheet';
import {HomeScreen} from './screens/HomeScreen';
import {MessagesScreen, PostScreen} from './screens/PostScreen';
import {PersonScreen, ProfileScreen} from './screens/ProfileScreen';
import {SearchScreen, TagScreen} from './screens/SearchScreen';
import {StoryViewer} from './screens/StoryViewer';
import {PhotoStoreProvider, usePhotoStore} from './store';
import {STRINGS} from './strings';
import {
  sheetOptions,
  useNavigationOptions,
  APP_CHROME_RENDER,
} from '../../../nav';

const Root = createStack<PhotoRootParams>();
const Tabs = createTabs<PhotoTabParams>();
const Stack = createStack<PhotoStackParams>();

export const COMMENT_DETENTS: number[] = [0.6, 1];

type TabRoot = 'Home' | 'Search' | 'Activity' | 'Profile';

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
          options={{headerShown: false, title: STRINGS.homeTitle}}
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
        name="Post"
        component={PostScreen}
        options={{...PUSHED_HEADER, title: STRINGS.postsTitle}}
      />
      <Stack.Screen
        name="Person"
        component={PersonScreen}
        options={({route}) => ({
          ...PUSHED_HEADER,
          title: person((route.params as PhotoStackParams['Person']).personId)
            .handle,
        })}
      />
      <Stack.Screen
        name="Tag"
        component={TagScreen}
        options={({route}) => ({
          ...PUSHED_HEADER,
          title: `#${(route.params as PhotoStackParams['Tag']).tag}`,
        })}
      />
      <Stack.Screen
        name="Messages"
        component={MessagesScreen}
        options={{...PUSHED_HEADER, title: STRINGS.messages}}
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
/** Never shown: the Create tab button presents the Create sheet instead of selecting a tab. */
function CreateTab(): React.JSX.Element {
  return <View />;
}

function PhotoTabs(): React.JSX.Element {
  const nav = useNavigationOptions();
  const {state} = usePhotoStore();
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
          tabBarButtonTestID: 'photo-tab-home',
        }}
      />
      <Tabs.Screen
        name="SearchTab"
        component={reportingTab(SearchTab)}
        options={{
          title: STRINGS.tabSearch,
          tabBarIcon: tabIcon('search'),
          tabBarButtonTestID: 'photo-tab-search',
        }}
      />
      <Tabs.Screen
        name="CreateTab"
        component={reportingTab(CreateTab)}
        options={{
          title: STRINGS.tabCreate,
          tabBarIcon: {sf: 'plus.app', glyph: 'photo:create'},
          tabBarButtonTestID: 'photo-tab-create',
          tabBarSelectionEnabled: false,
        }}
        listeners={({navigation}) => ({
          tabPress: () =>
            (
              navigation as unknown as {navigate: (name: 'Create') => void}
            ).navigate('Create'),
        })}
      />
      <Tabs.Screen
        name="ActivityTab"
        component={reportingTab(ActivityTab)}
        options={{
          title: STRINGS.tabActivity,
          tabBarIcon: tabIcon('heart'),
          tabBarButtonTestID: 'photo-tab-activity',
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
          tabBarButtonTestID: 'photo-tab-profile',
        }}
      />
    </Tabs.Navigator>
  );
}

function PhotoRoot(): React.JSX.Element {
  const a = useAstryx();
  const nav = useNavigationOptions();
  return (
    <Root.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
      <Root.Screen
        name="Tabs"
        component={PhotoTabs}
        options={{headerShown: false}}
      />
      <Root.Screen
        name="Story"
        component={StoryViewer}
        options={{
          presentation: 'fullScreenModal',
          headerShown: false,
          statusBarStyle: 'light',
        }}
      />
      <Root.Screen
        name="Comments"
        component={CommentsSheet}
        options={sheetOptions(a, {
          sheetAllowedDetents: COMMENT_DETENTS,
          sheetInitialDetentIndex: 0,
        })}
      />
      <Root.Screen
        name="Create"
        component={CreateSheet}
        options={sheetOptions(a, {sheetAllowedDetents: [1]})}
      />
    </Root.Navigator>
  );
}

export function PhotoFeedApp(): React.JSX.Element {
  return (
    <AstryxProvider icons={PHOTO_ICON_MASKS}>
      <PhotoStoreProvider>
        <PhotoChrome>
          <PhotoRoot />
        </PhotoChrome>
      </PhotoStoreProvider>
    </AstryxProvider>
  );
}
