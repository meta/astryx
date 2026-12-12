// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback, useRef, useState} from 'react';
import {View} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import {INLINE_ROOT_HEADER, PUSHED_HEADER} from '../../headers';
import {VideoChrome} from './chrome';
import {channel} from './data';
import {PlaybackProvider, usePlayback} from './playback';
import type {VideoRootParams} from './routes';
import {ChannelScreen} from './screens/ChannelScreen';
import {CommentsSheet} from './screens/CommentsSheet';
import {FullscreenScreen} from './screens/FullscreenScreen';
import {HomeScreen} from './screens/HomeScreen';
import {WatchScreen} from './screens/WatchScreen';
import {MiniPlayer} from './components/MiniPlayer';
import {VideoStoreProvider} from './store';
import {STRINGS} from './strings';
import {
  sheetOptions,
  useNavigationOptions,
  APP_CHROME_RENDER,
} from '../../../nav';
import type {NavigationProp} from '../../../nav';

const Root = createStack<VideoRootParams>();

/** Comments open at 60% and drag to full. */
export const COMMENT_DETENTS: number[] = [0.6, 1];

/** The routes the playing video already fills: the mini player stays away from them. */
const PLAYER_ROUTES: ReadonlySet<keyof VideoRootParams> = new Set([
  'Watch',
  'Fullscreen',
  'Comments',
]);

const useAppStyles = createStyles(() => ({fill: {flex: 1}}));

/** The mini player over the stack: shown on any page but the watch page (and its sheet and full screen). */
function DockedMini({
  focused,
  onOpen,
}: {
  focused: keyof VideoRootParams;
  onOpen: (videoId: string) => void;
}): React.JSX.Element {
  const playback = usePlayback();
  return (
    <MiniPlayer
      isVisible={!PLAYER_ROUTES.has(focused)}
      onOpen={() => {
        if (playback.videoId) onOpen(playback.videoId);
      }}
    />
  );
}

type VideoListeners = NonNullable<
  React.ComponentProps<typeof Root.Navigator>['screenListeners']
>;

/**
 * The stack and, over it, the mini player, which follows the focused route. The Astryx router's navigators take no
 * `layout`, so the overlay is the stack's sibling and the navigator-level listeners (which hear every screen's events)
 * report the focused route and keep a navigation to open the watch page from.
 */
function VideoRoot(): React.JSX.Element {
  const a = useAstryx();
  const s = useAppStyles();
  const nav = useNavigationOptions();
  const [focused, setFocused] = useState<keyof VideoRootParams>('Home');
  const navigation = useRef<NavigationProp<VideoRootParams> | null>(null);
  const listeners = useCallback<
    Extract<VideoListeners, (...args: never[]) => unknown>
  >(args => {
    navigation.current = args.navigation;
    return {focus: () => setFocused(args.route.name as keyof VideoRootParams)};
  }, []);
  return (
    <View style={s.fill} testID="video-app">
      <Root.Navigator
        render={APP_CHROME_RENDER}
        screenOptions={nav.stack}
        screenListeners={listeners}>
        <Root.Screen
          name="Home"
          component={HomeScreen}
          options={{...INLINE_ROOT_HEADER, title: STRINGS.homeTitle}}
        />
        <Root.Screen
          name="Watch"
          component={WatchScreen}
          options={{headerShown: false, statusBarStyle: 'light'}}
        />
        <Root.Screen
          name="Channel"
          component={ChannelScreen}
          options={({route}) => ({
            ...PUSHED_HEADER,
            title: channel(
              (route.params as VideoRootParams['Channel']).channelId,
            ).name,
          })}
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
          name="Fullscreen"
          component={FullscreenScreen}
          options={{
            presentation: 'fullScreenModal',
            headerShown: false,
            statusBarHidden: true,
            animation: 'fade',
          }}
        />
      </Root.Navigator>
      <DockedMini
        focused={focused}
        onOpen={videoId => navigation.current?.navigate('Watch', {videoId})}
      />
    </View>
  );
}

export function VideoApp(): React.JSX.Element {
  return (
    <VideoStoreProvider>
      <PlaybackProvider>
        <VideoChrome>
          <VideoRoot />
        </VideoChrome>
      </PlaybackProvider>
    </VideoStoreProvider>
  );
}
