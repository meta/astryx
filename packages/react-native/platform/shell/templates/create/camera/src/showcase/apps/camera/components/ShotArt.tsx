// Copyright (c) Meta Platforms, Inc. and affiliates.

// Draws one shot: the captured file through the library Image, or — a simulated shot (no camera) — the library's
// PlaceholderArt with the scenery seed the viewfinder showed when it was taken (Image's fallback, drawn at once for
// an empty source). Mirrored like the viewfinder for the front camera's simulated scenery.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Image} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import type {Shot} from '../store';

export interface ShotArtProps {
  shot: Shot;
  alt: string;
  ratio?: number;
  radius?: 'none' | 'inner' | 'element' | 'container' | 'full';
  fit?: 'cover' | 'contain';
  id?: string;
}

export function ShotArt({
  shot,
  alt,
  ratio,
  radius = 'none',
  fit = 'cover',
  id,
}: ShotArtProps): React.JSX.Element {
  const {photo} = shot;
  // The frame (Image) carries the words; the art inside it is decorative.
  const art = (
    <PlaceholderArt
      seed={photo.isSimulated ? photo.simulated.seed : photo.uri}
      radius={radius}
    />
  );
  const mirrored = photo.isSimulated && shot.facing === 'front';
  return (
    <View
      style={[
        ratio === undefined ? styles.fill : null,
        mirrored ? styles.mirrored : null,
      ]}>
      <Image
        src={photo.uri ?? ''}
        alt={alt}
        fit={fit}
        radius={radius}
        fallback={art}
        {...(ratio !== undefined ? {ratio} : null)}
        {...(id !== undefined ? {id} : null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {flex: 1},
  mirrored: {transform: [{scaleX: -1}]},
});
