// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useLayoutEffect} from 'react';
import {createTabs, tabIcon} from '@astryxdesign/react-native/navigation';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import {pushedHeader} from '../../headers';
import {scopeTitle} from './data';
import type {
  GalleryRootParams,
  GalleryStackParams,
  GalleryTabParams,
} from './routes';
import {
  AlbumScreen,
  AlbumsScreen,
  LibraryScreen,
} from './screens/LibraryScreens';
import {ViewerScreen} from './screens/ViewerScreen';
import {GalleryChrome} from './chrome';
import {GalleryStoreProvider, useGalleryStore, useViewerBar} from './store';
import {STRINGS} from './strings';
import {reportingTab} from '../../shared/tabBarChrome';
import {
  useNavigation,
  useNavigationOptions,
  APP_CHROME_RENDER,
} from '../../../nav';

const Root = createStack<GalleryRootParams>();

/**
 * The viewer over the grid: no system animation (it draws its own grow and shrink) and a clear screen — the tier's
 * stack options paint every screen in the body colour, which hid the grid the photo grows out of and shrinks into.
 */
const VIEWER_OPTIONS = {
  presentation: 'transparentModal',
  animation: 'none',
  headerShown: false,
  gestureEnabled: false,
  statusBarStyle: 'light',
  contentStyle: {backgroundColor: 'transparent'},
} as const;
const Tabs = createTabs<GalleryTabParams>();
const Stack = createStack<GalleryStackParams>();

function LibraryTab(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Stack.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
      <Stack.Screen
        name="Library"
        component={LibraryScreen}
        options={{title: STRINGS.libraryTitle}}
      />
      <Stack.Screen
        name="Album"
        component={AlbumScreen}
        options={({route}) =>
          pushedHeader(
            scopeTitle((route.params as GalleryStackParams['Album']).scope),
          )
        }
      />
    </Stack.Navigator>
  );
}

function AlbumsTab(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Stack.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
      <Stack.Screen
        name="Albums"
        component={AlbumsScreen}
        options={{title: STRINGS.albumsTitle}}
      />
      <Stack.Screen
        name="Album"
        component={AlbumScreen}
        options={({route}) =>
          pushedHeader(
            scopeTitle((route.params as GalleryStackParams['Album']).scope),
          )
        }
      />
    </Stack.Navigator>
  );
}

function GalleryTabs(): React.JSX.Element {
  const nav = useNavigationOptions();
  // The viewer is a transparent modal. On iOS the native stack stops the status-bar search at the screen that
  // presents a non-full-screen modal and falls back to the screen above it: here the host's Showcase screen, so the
  // viewer's own `statusBarStyle` and any screen in this app are ignored (dark text over the dark viewer, iOS 27
  // simulator). While the viewer is open the host screen therefore takes the viewer's light status bar, hidden with
  // its chrome, and gets the stack's style back when it closes.
  const host = useNavigation().getParent();
  const viewerBar = useViewerBar(useGalleryStore().hero);
  useLayoutEffect(() => {
    if (!host) {
      return;
    }
    host.setOptions(
      viewerBar === 'none'
        ? {statusBarStyle: nav.stack.statusBarStyle, statusBarHidden: false}
        : {
            statusBarStyle: 'light',
            statusBarHidden: viewerBar === 'hidden',
            statusBarAnimation: 'fade',
          },
    );
  }, [host, viewerBar, nav.stack.statusBarStyle]);
  return (
    <Tabs.Navigator
      render={APP_CHROME_RENDER}
      screenOptions={nav.tabs.with({lazy: false})}>
      <Tabs.Screen
        name="LibraryTab"
        component={reportingTab(LibraryTab)}
        options={{
          title: STRINGS.tabLibrary,
          tabBarIcon: tabIcon('photo'),
          tabBarButtonTestID: 'gallery-tab-library',
        }}
      />
      <Tabs.Screen
        name="AlbumsTab"
        component={reportingTab(AlbumsTab)}
        options={{
          title: STRINGS.tabAlbums,
          tabBarIcon: tabIcon('folder'),
          tabBarButtonTestID: 'gallery-tab-albums',
        }}
      />
    </Tabs.Navigator>
  );
}

function GalleryRoot(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Root.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
      <Root.Screen
        name="Tabs"
        component={GalleryTabs}
        options={{headerShown: false}}
      />
      <Root.Screen
        name="Viewer"
        component={ViewerScreen}
        options={VIEWER_OPTIONS}
      />
    </Root.Navigator>
  );
}

/** The photo library and file calls the Gallery reads (the app's by default; a fake in tests). */
export type GalleryPhotoLibrary = React.ComponentProps<
  typeof GalleryStoreProvider
>['photoLibrary'];

export function GalleryApp({
  photoLibrary,
}: {
  photoLibrary?: GalleryPhotoLibrary;
}): React.JSX.Element {
  return (
    <GalleryStoreProvider {...(photoLibrary ? {photoLibrary} : null)}>
      <GalleryChrome>
        <GalleryRoot />
      </GalleryChrome>
    </GalleryStoreProvider>
  );
}
