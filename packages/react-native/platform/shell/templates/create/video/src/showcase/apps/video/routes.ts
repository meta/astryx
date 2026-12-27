// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Video app's routes and the navigation actions its pieces share.
 *
 * One native stack (inside the Showcase's full-screen route):
 * - `Home`: the feed, its category chips and the video cards.
 * - `Watch`: the player and everything under it (pushed, no header: the player sits at the top).
 * - `Channel`: a channel's header and its Home / Videos / About tabs (pushed).
 * - `Comments`: a `formSheet` with detents 60% and full.
 * - `Fullscreen`: a `fullScreenModal` with the player turned to landscape (the app is portrait-only: see the gaps doc).
 * Leaving `Watch` keeps the video playing in the mini player docked at the bottom.
 */
import {useMemo} from 'react';
import {StackActions, useNavigation} from '../../../nav';

export type VideoRootParams = {
  Home: undefined;
  Watch: {videoId: string};
  Channel: {channelId: string};
  Comments: {videoId: string};
  Fullscreen: undefined;
};

export interface VideoNav {
  openVideo: (videoId: string) => void;
  openChannel: (channelId: string) => void;
  openComments: (videoId: string) => void;
  openFullscreen: () => void;
  back: () => void;
}

interface AnyNavigation {
  navigate: (name: string, params?: object) => void;
  dispatch: (action: ReturnType<typeof StackActions.push>) => void;
  goBack: () => void;
  canGoBack: () => boolean;
}

/** The app's navigation actions from any screen inside it. */
export function useVideoNav(): VideoNav {
  const navigation = useNavigation() as unknown as AnyNavigation;
  return useMemo(
    () => ({
      // One watch page: opening a video from anywhere returns to it with the new video.
      openVideo: videoId => navigation.navigate('Watch', {videoId}),
      openChannel: channelId =>
        navigation.dispatch(StackActions.push('Channel', {channelId})),
      openComments: videoId => navigation.navigate('Comments', {videoId}),
      openFullscreen: () => navigation.navigate('Fullscreen'),
      back: () => {
        if (navigation.canGoBack()) {
          navigation.goBack();
        }
      },
    }),
    [navigation],
  );
}
