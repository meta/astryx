// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * One photo's picture at a square `side`: a photo from the person's library through the native thumbnail
 * (`PhotoThumbnail`: decoded off the main thread at the cell's size, cached, cancelled when the cell leaves), a
 * generated one through the library's PlaceholderArt. A thumbnail that cannot draw leaves the cell's muted fill.
 */
import React from 'react';
import {View} from 'react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {PhotoThumbnail} from '@astryxdesign/react-native/photos';
import type {Photo} from '../data';

export const PhotoArt = React.memo(function PhotoArtView({
  photo,
  side,
}: {
  photo: Photo;
  side: number;
}): React.JSX.Element {
  if (photo.assetId !== undefined) {
    return (
      <PhotoThumbnail
        assetId={photo.assetId}
        style={{width: side, height: side}}
      />
    );
  }
  return (
    <View style={{width: side}}>
      <PlaceholderArt seed={photo.seed} ratio={1} />
    </View>
  );
});
