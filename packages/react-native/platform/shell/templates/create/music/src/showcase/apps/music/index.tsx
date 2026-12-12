// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback, useRef} from 'react';
import {View} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';
import {createTabs, tabIcon} from '@astryxdesign/react-native/navigation';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import type {
  MusicRootParams,
  MusicStackParams,
  MusicTabParams,
} from './navigation-types';
import {MusicChromeProvider, PlayerProvider} from './PlayerContext';
import {MiniPlayer} from './player/MiniPlayer';
import {NowPlaying} from './player/NowPlaying';
import {QueueSheet} from './player/QueueSheet';
import {AlbumScreen, AlbumsScreen, PlaylistScreen} from './screens/Album';
import {BrowseScreen} from './screens/Browse';
import {
  ArtistsScreen,
  LibraryScreen,
  PlaylistsScreen,
  SongsScreen,
} from './screens/Library';
import {ListenNowScreen} from './screens/ListenNow';
import {SearchScreen} from './screens/Search';
import {
  accessoryChromeHidden,
  ExpansionProvider,
  useExpansion,
} from './_standins/ExpandingPlayer';
import {STRINGS} from './strings';
import {useMusicStyles} from './styles';
import {
  CommonActions,
  sheetOptions,
  useNavigationOptions,
  APP_CHROME_RENDER,
} from '../../../nav';
import type {StackScreenProps} from '../../../nav';

const RootStack = createStack<MusicRootParams>();
const Tabs = createTabs<MusicTabParams>();
const Stack = createStack<MusicStackParams>();

type TabRoot = 'ListenNow' | 'Browse' | 'Library' | 'Search';

const ROOT_SCREENS: Record<TabRoot, React.ComponentType> = {
  ListenNow: ListenNowScreen,
  Browse: BrowseScreen,
  Library: LibraryScreen,
  Search: SearchScreen,
};
const ROOT_TITLES: Record<TabRoot, string> = {
  ListenNow: STRINGS.tabListenNow,
  Browse: STRINGS.tabBrowse,
  Library: STRINGS.tabLibrary,
  Search: STRINGS.tabSearch,
};

/**
 * The tab icons, from the theme's own icon set. It has no play-circle, music-note or library glyph (gap), so these are
 * the nearest built-ins: a clock for Listen Now (what you have been playing), columns for Browse, a list for Library.
 */
export const MUSIC_TAB_ICONS: Record<TabRoot, IconName> = {
  ListenNow: 'clock',
  Browse: 'viewColumns',
  Library: 'menu',
  Search: 'search',
};

/** A tab's native stack: its root page (large title) and the pages every tab can push. */
function TabStack({root}: {root: TabRoot}): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Stack.Navigator
      render={APP_CHROME_RENDER}
      screenOptions={nav.stack}
      initialRouteName={root}>
      <Stack.Screen
        name={root}
        component={ROOT_SCREENS[root]}
        options={{title: ROOT_TITLES[root]}}
      />
      <Stack.Screen
        name="Album"
        component={AlbumScreen}
        options={{title: '', headerLargeTitleEnabled: false}}
      />
      <Stack.Screen
        name="Playlist"
        component={PlaylistScreen}
        options={{title: '', headerLargeTitleEnabled: false}}
      />
      <Stack.Screen name="Albums" component={AlbumsScreen} />
      <Stack.Screen
        name="Songs"
        component={SongsScreen}
        options={{title: STRINGS.songs}}
      />
      <Stack.Screen
        name="Playlists"
        component={PlaylistsScreen}
        options={{title: STRINGS.playlists}}
      />
      <Stack.Screen
        name="Artists"
        component={ArtistsScreen}
        options={{title: STRINGS.artists}}
      />
    </Stack.Navigator>
  );
}

const ListenNowStack = () => <TabStack root="ListenNow" />;
const BrowseStack = () => <TabStack root="Browse" />;
const LibraryStack = () => <TabStack root="Library" />;
const SearchStack = () => <TabStack root="Search" />;

function MainContent({
  navigation,
}: StackScreenProps<MusicRootParams, 'Main'>): React.JSX.Element {
  const s = useMusicStyles();
  const nav = useNavigationOptions();
  const expansion = useExpansion();
  const focusedTab = useRef<keyof MusicTabParams>('ListenNowTab');
  const miniOpener = useRef<React.ComponentRef<typeof View>>(null);
  // The mini player docks above the native tab bar as the tabs host's bottom accessory (iOS 26 `UITabAccessory`, a
  // docked view below 26); its height reaches every tab screen's insets. While Now Playing is open it stays mounted,
  // hidden and inert (DockedBar), so focus can return to it when Now Playing closes.
  const miniPlayerAccessory = useCallback(
    () => <MiniPlayer openerRef={miniOpener} />,
    [],
  );
  const showInTab = useCallback(
    (
      screen: keyof MusicStackParams,
      params: MusicStackParams[keyof MusicStackParams],
    ) => {
      expansion.close();
      navigation.dispatch(
        CommonActions.navigate('Main', {
          screen: focusedTab.current,
          params: {screen, params, initial: false},
        }),
      );
    },
    [expansion, navigation],
  );
  return (
    <View style={s.fill} testID="music-main" collapsable={false}>
      {/* While Now Playing is open it is the screen: everything under it leaves the accessibility tree. */}
      <View
        style={s.fill}
        accessibilityElementsHidden={expansion.isOpen}
        importantForAccessibility={
          expansion.isOpen ? 'no-hide-descendants' : 'auto'
        }>
        <Tabs.Navigator
          render={APP_CHROME_RENDER}
          screenOptions={nav.tabs.with({
            lazy: false,
            bottomAccessory: miniPlayerAccessory,
            bottomAccessoryChromeHidden: accessoryChromeHidden(expansion),
          })}
          screenListeners={({route}) => ({
            focus: () => {
              focusedTab.current = route.name;
            },
          })}>
          <Tabs.Screen
            name="ListenNowTab"
            component={ListenNowStack}
            options={{
              title: STRINGS.tabListenNow,
              tabBarIcon: tabIcon(MUSIC_TAB_ICONS.ListenNow),
              tabBarButtonTestID: 'music-tab-listen-now',
            }}
          />
          <Tabs.Screen
            name="BrowseTab"
            component={BrowseStack}
            options={{
              title: STRINGS.tabBrowse,
              tabBarIcon: tabIcon(MUSIC_TAB_ICONS.Browse),
              tabBarButtonTestID: 'music-tab-browse',
            }}
          />
          <Tabs.Screen
            name="LibraryTab"
            component={LibraryStack}
            options={{
              title: STRINGS.tabLibrary,
              tabBarIcon: tabIcon(MUSIC_TAB_ICONS.Library),
              tabBarButtonTestID: 'music-tab-library',
            }}
          />
          <Tabs.Screen
            name="SearchTab"
            component={SearchStack}
            options={{
              title: STRINGS.tabSearch,
              tabBarIcon: tabIcon(MUSIC_TAB_ICONS.Search),
              tabBarButtonTestID: 'music-tab-search',
            }}
          />
        </Tabs.Navigator>
      </View>
      <NowPlaying
        onOpenQueue={() => navigation.navigate('Queue')}
        onGoToAlbum={id => showInTab('Album', {id})}
        onGoToArtist={(artistId, name) =>
          showInTab('Albums', {title: name, filter: {artistId}})
        }
        returnFocusTo={miniOpener}
      />
    </View>
  );
}

/** `Main`: the tabs (with the mini player as their bottom accessory) and Now Playing. */
function MainScreen(
  props: StackScreenProps<MusicRootParams, 'Main'>,
): React.JSX.Element {
  return (
    <ExpansionProvider>
      <MainContent {...props} />
    </ExpansionProvider>
  );
}

export function MusicApp(): React.JSX.Element {
  const a = useAstryx();
  const nav = useNavigationOptions();
  return (
    <PlayerProvider>
      <MusicChromeProvider>
        <RootStack.Navigator
          render={APP_CHROME_RENDER}
          screenOptions={nav.stack.with({headerShown: false})}>
          <RootStack.Screen name="Main" component={MainScreen} />
          <RootStack.Screen
            name="Queue"
            component={QueueSheet}
            options={sheetOptions(a, {
              sheetAllowedDetents: [0.5, 1],
              sheetInitialDetentIndex: 0,
            })}
          />
        </RootStack.Navigator>
      </MusicChromeProvider>
    </PlayerProvider>
  );
}
