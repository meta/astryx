// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Full screen (`Fullscreen`, a `fullScreenModal` with the status bar hidden): the player turned a quarter to landscape,
 * filling the screen on black (a quarter turn clockwise in either layout direction). The app is portrait-only (the doc-site build supports one orientation and React Native
 * has no orientation control without a native module), so the landscape is drawn: the player is laid out at the
 * window's height × width and rotated 90° (an approximation; gap ledger). Exit full screen, Android back and the
 * escape gesture return to the watch page; the video keeps playing throughout (one playback).
 */
import React from 'react';
import {useWindowDimensions, View} from 'react-native';
import {MediaTheme} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import type {VideoRootParams} from '../routes';
import {Player} from '../components/Player';
import type {StackScreenProps} from '../../../../nav';

const useFullscreenStyles = createStyles(a => ({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: a.tokens.color.backgroundBody,
  },
}));

export function FullscreenScreen(
  props: StackScreenProps<VideoRootParams, 'Fullscreen'>,
): React.JSX.Element {
  return (
    <MediaTheme mode="dark">
      <Landscape {...props} />
    </MediaTheme>
  );
}

function Landscape({
  navigation,
}: StackScreenProps<VideoRootParams, 'Fullscreen'>): React.JSX.Element {
  const s = useFullscreenStyles();
  const {width, height} = useWindowDimensions();
  // A quarter turn clockwise (the device turned with its top to the left), in either layout direction.
  const turn = '90deg';
  return (
    <View
      style={s.root}
      testID="video-fullscreen"
      onAccessibilityEscape={() => navigation.goBack()}>
      <View
        style={{width: height, height: width, transform: [{rotate: turn}]}}
        testID="video-fullscreen-landscape">
        <Player mode="fullscreen" onFullscreen={() => navigation.goBack()} />
      </View>
    </View>
  );
}
