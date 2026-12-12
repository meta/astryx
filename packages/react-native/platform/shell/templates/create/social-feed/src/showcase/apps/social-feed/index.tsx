// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback} from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import type {ColorValue} from 'react-native';
import {AstryxProvider, useAstryx} from '@astryxdesign/react-native';
import {createTabs, tabIcon} from '@astryxdesign/react-native/navigation';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import {PUSHED_HEADER} from '../../headers';
import {reportingTab} from '../../shared/tabBarChrome';
import {SocialChrome} from './chrome';
import {group, listing, person} from './data';
import type {
  SocialRootParams,
  SocialStackParams,
  SocialTabParams,
} from './routes';
import {notificationBadge, SocialStoreProvider, useSocialStore} from './store';
import {STRINGS} from './strings';
import {usePostingBar} from './components/PostingBar';
import {ShareSheet} from './components/ShareSheet';
import {CommentsSheet} from './screens/CommentsSheet';
import {ComposerSheet} from './screens/ComposerSheet';
import {FeedScreen} from './screens/FeedScreen';
import {GroupScreen, GroupsScreen} from './screens/GroupsScreen';
import {ListingScreen, MarketplaceScreen} from './screens/MarketplaceScreen';
import {FriendsScreen, MenuScreen, SavedScreen} from './screens/MenuScreen';
import {
  NotificationsMenu,
  NotificationsScreen,
} from './screens/NotificationsScreen';
import {ProfileScreen} from './screens/ProfileScreen';
import {SearchScreen} from './screens/SearchScreen';
import {StoryViewer} from './screens/StoryViewer';
import {SOCIAL_ICON_MASKS} from './_standins/icons/icons';
import {
  sheetOptions,
  useNavigationOptions,
  APP_CHROME_RENDER,
} from '../../../nav';
import type {StackOptions, StackScreenProps} from '../../../nav';

/** Token hex is `#rrggbbaa`; a fully opaque alpha is dropped (the router's own `stackOptions` does the same). */
function hex(value: ColorValue): ColorValue {
  return typeof value === 'string' &&
    /^#[0-9a-f]{8}$/i.test(value) &&
    value.slice(7).toLowerCase() === 'ff'
    ? value.slice(0, 7)
    : value;
}

const Root = createStack<SocialRootParams>();
const Tabs = createTabs<SocialTabParams>();
const Stack = createStack<SocialStackParams>();

/** The comments sheet's one stop: large (the comments open near full height over the post). */
export const COMMENT_DETENTS: number[] = [1];

type TabRoot = 'Feed' | 'Groups' | 'Marketplace' | 'Notifications' | 'Menu';

const styles = StyleSheet.create({fill: {flex: 1}});

const renderNotificationsRight = () => <NotificationsMenu />;

const ROOTS: Record<
  TabRoot,
  {component: React.ComponentType; options: StackOptions}
> = {
  Feed: {
    component: FeedScreen,
    options: {headerShown: false, title: STRINGS.homeTitle},
  },
  Groups: {component: GroupsScreen, options: {title: STRINGS.groupsTitle}},
  Marketplace: {
    component: MarketplaceScreen,
    options: {title: STRINGS.marketplaceTitle},
  },
  // iOS: the More menu in the system bar's slot; Android sets it as a bar item from the screen (useNotificationsHeaderItems).
  Notifications: {
    component: NotificationsScreen,
    options: {
      title: STRINGS.notificationsTitle,
      ...(Platform.OS === 'ios'
        ? {headerRight: renderNotificationsRight}
        : null),
    },
  },
  Menu: {component: MenuScreen, options: {title: STRINGS.menuTitle}},
};

/** One tab's native stack: its root page plus the pages any tab can push. */
function TabStack({root}: {root: TabRoot}): React.JSX.Element {
  const a = useAstryx();
  const nav = useNavigationOptions();
  return (
    <Stack.Navigator
      render={APP_CHROME_RENDER}
      screenOptions={nav.stack}
      initialRouteName={root}>
      <Stack.Screen
        name={root}
        component={ROOTS[root].component}
        options={ROOTS[root].options}
      />
      <Stack.Screen
        name="Profile"
        component={ProfileScreen}
        options={({route}) => ({
          ...PUSHED_HEADER,
          title: person((route.params as SocialStackParams['Profile']).personId)
            .name,
        })}
      />
      <Stack.Screen
        name="Group"
        component={GroupScreen}
        options={({route}) => ({
          ...PUSHED_HEADER,
          title: group((route.params as SocialStackParams['Group']).groupId)
            .name,
        })}
      />
      <Stack.Screen
        name="Listing"
        component={ListingScreen}
        options={({route}) => ({
          ...PUSHED_HEADER,
          title:
            listing((route.params as SocialStackParams['Listing']).listingId)
              ?.title ?? '',
        })}
      />
      <Stack.Screen
        name="Search"
        component={SearchScreen}
        options={{
          ...PUSHED_HEADER,
          title: STRINGS.searchTitle,
          contentStyle: {
            backgroundColor: hex(a.tokens.color.backgroundSurface),
          },
        }}
      />
      <Stack.Screen
        name="Friends"
        component={FriendsScreen}
        options={{...PUSHED_HEADER, title: STRINGS.friendsTitle}}
      />
      <Stack.Screen
        name="Saved"
        component={SavedScreen}
        options={{...PUSHED_HEADER, title: STRINGS.savedTitle}}
      />
    </Stack.Navigator>
  );
}

const HomeTab = () => <TabStack root="Feed" />;
const GroupsTab = () => <TabStack root="Groups" />;
const MarketplaceTab = () => <TabStack root="Marketplace" />;
const NotificationsTab = () => <TabStack root="Notifications" />;
const MenuTab = () => <TabStack root="Menu" />;

function SocialTabs({
  navigation,
}: StackScreenProps<SocialRootParams, 'Tabs'>): React.JSX.Element {
  const nav = useNavigationOptions();
  const {state} = useSocialStore();
  const badge = notificationBadge(state);
  const onView = useCallback(
    () =>
      navigation.navigate('Tabs', {
        screen: 'HomeTab',
        params: {screen: 'Feed'},
      }),
    [navigation],
  );
  const bar = usePostingBar(onView);
  return (
    <View style={styles.fill} collapsable={false}>
      <Tabs.Navigator
        render={APP_CHROME_RENDER}
        screenOptions={nav.tabs.with({lazy: false, ...bar.tabOptions})}>
        <Tabs.Screen
          name="HomeTab"
          component={reportingTab(HomeTab)}
          options={{
            title: STRINGS.tabHome,
            tabBarIcon: tabIcon('home'),
            tabBarButtonTestID: 'social-tab-home',
          }}
        />
        <Tabs.Screen
          name="GroupsTab"
          component={reportingTab(GroupsTab)}
          options={{
            title: STRINGS.tabGroups,
            tabBarIcon: {sf: 'person.3', glyph: 'social:groups'},
            tabBarButtonTestID: 'social-tab-groups',
          }}
        />
        <Tabs.Screen
          name="MarketplaceTab"
          component={reportingTab(MarketplaceTab)}
          options={{
            title: STRINGS.tabMarketplace,
            tabBarIcon: {sf: 'bag', glyph: 'social:store'},
            tabBarButtonTestID: 'social-tab-marketplace',
          }}
        />
        <Tabs.Screen
          name="NotificationsTab"
          component={reportingTab(NotificationsTab)}
          options={{
            title: STRINGS.tabNotifications,
            tabBarIcon: tabIcon('bell'),
            tabBarButtonTestID: 'social-tab-notifications',
            ...(badge > 0 ? {tabBarBadge: badge} : null),
          }}
        />
        <Tabs.Screen
          name="MenuTab"
          component={reportingTab(MenuTab)}
          options={{
            title: STRINGS.tabMenu,
            tabBarIcon: tabIcon('menu'),
            tabBarButtonTestID: 'social-tab-menu',
          }}
        />
      </Tabs.Navigator>
    </View>
  );
}

function SocialRoot(): React.JSX.Element {
  const a = useAstryx();
  const nav = useNavigationOptions();
  return (
    <>
      <Root.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
        <Root.Screen
          name="Tabs"
          component={SocialTabs}
          options={{headerShown: false}}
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
          name="Composer"
          component={ComposerSheet}
          options={sheetOptions(a, {sheetAllowedDetents: [1]})}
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
      </Root.Navigator>
      <ShareSheet />
    </>
  );
}

export function SocialFeedApp(): React.JSX.Element {
  return (
    <AstryxProvider icons={SOCIAL_ICON_MASKS}>
      <SocialStoreProvider>
        <SocialChrome>
          <SocialRoot />
        </SocialChrome>
      </SocialStoreProvider>
    </AstryxProvider>
  );
}
