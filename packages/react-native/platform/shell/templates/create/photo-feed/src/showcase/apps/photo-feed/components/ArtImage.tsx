// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A post's picture at its ratio: the exported copy of a photo the person shared from their library, or the library's
 * PlaceholderArt for generated art.
 */
import React from 'react';
import {Image} from 'react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import type {Art} from '../data';

export function ArtImage({
  art,
  ratio = art.ratio,
}: {
  art: Art;
  ratio?: number;
}): React.JSX.Element {
  if (art.file !== undefined) {
    return (
      <Image
        source={{uri: art.file}}
        style={{width: '100%', aspectRatio: ratio}}
        resizeMode="cover"
      />
    );
  }
  return <PlaceholderArt seed={String(art.seed)} ratio={ratio} />;
}
