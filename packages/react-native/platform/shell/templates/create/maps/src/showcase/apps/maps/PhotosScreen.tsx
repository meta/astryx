// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * All photos of a place: pushed on the Maps stack (native header with the back button and its swipe), a large title,
 * the photos in a two-column grid of the library's PlaceholderArt, each named for screen readers.
 */
import React from 'react';
import {View} from 'react-native';
import {Grid, Text} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {mulberry32, placeById} from './data';
import type {MapsStackParams} from './MapScreen';
import {STRINGS} from './strings';
import {useMapsStyles} from './styles';
import {ScreenScroll} from '../../../nav';
import type {StackScreenProps} from '../../../nav';

/** A place's photos for the grid: its three card photos and nine more, all from its seeds. */
export function allPhotos(seeds: readonly number[]): number[] {
  const random = mulberry32(seeds.reduce((sum, seed) => sum + seed, 0));
  return [
    ...seeds,
    ...Array.from({length: 9}, () => 1 + Math.floor(random() * 9999)),
  ];
}

export function PhotosScreen({
  route,
}: StackScreenProps<MapsStackParams, 'MapsPhotos'>): React.JSX.Element {
  const s = useMapsStyles();
  const place = placeById(route.params.placeId);
  const photos = place ? allPhotos(place.photos) : [];
  return (
    <View style={s.screen} testID="maps-photos" collapsable={false}>
      <ScreenScroll contentContainerStyle={s.photosContent}>
        {place ? (
          <Text type="supporting" color="secondary">
            {formatMessage(STRINGS.photosOf, {
              count: photos.length,
              name: place.name,
            })}
          </Text>
        ) : null}
        <Grid columns={2} gap={2}>
          {photos.map((seed, index) => (
            <PlaceholderArt
              key={`${seed}-${index}`}
              seed={String(seed)}
              ratio={1}
              alt={formatMessage(STRINGS.photoLabel, {
                index: index + 1,
                count: photos.length,
                name: place?.name ?? '',
              })}
            />
          ))}
        </Grid>
      </ScreenScroll>
    </View>
  );
}
