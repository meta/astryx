// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Browse (tab root): a Featured rail of wide cards, New Releases (a two-column album grid with See All) and Genres
 * (tone tiles, each opening that genre's albums).
 */
import React from 'react';
import {View} from 'react-native';
import {ClickableCard, Grid, Text} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {
  AlbumGrid,
  artSeed,
  SectionHeader,
  useMusicNavigation,
} from '../components';
import {albumById, artistOf, CATALOG, NEW_RELEASES, TOP_PICKS} from '../data';
import type {Genre} from '../data';
import {STRINGS} from '../strings';
import {useMusicStyles} from '../styles';
import {Rail, useScrollClearance} from './ListenNow';
import {ScreenScroll} from '../../../../nav';

function FeaturedCard({albumId}: {albumId: string}): React.JSX.Element {
  const s = useMusicStyles();
  const navigation = useMusicNavigation();
  const album = albumById(albumId);
  const artist = artistOf(album);
  return (
    <>
      <ClickableCard
        label={`${STRINGS.featured}, ${album.title}, ${artist.name}`}
        onClick={() => navigation.push('Album', {id: albumId})}
        variant="transparent"
        padding={0}
        id={`music-featured-${albumId}`}>
        <View style={s.railCard}>
          <View style={s.tileWords}>
            <Text type="supporting" color="secondary" weight="semibold">
              {STRINGS.featured.toUpperCase()}
            </Text>
            <Text type="large" weight="semibold" maxLines={1}>
              {album.title}
            </Text>
            <Text type="body" color="secondary" maxLines={1}>
              {artist.name}
            </Text>
          </View>
          <PlaceholderArt
            seed={artSeed(album.artSeed, '-featured')}
            tone={album.tone}
            ratio={16 / 10}
            radius="container"
          />
        </View>
      </ClickableCard>
    </>
  );
}

export function GenreTile({genre}: {genre: Genre}): React.JSX.Element {
  const s = useMusicStyles();
  const navigation = useMusicNavigation();
  return (
    <>
      <ClickableCard
        label={genre.name}
        variant={genre.tone}
        padding={3}
        onClick={() =>
          navigation.push('Albums', {
            title: genre.name,
            filter: {genreId: genre.id},
          })
        }
        id={`music-genre-${genre.id}`}>
        <View style={s.categoryTile}>
          <Text type="large" weight="semibold">
            {genre.name}
          </Text>
        </View>
      </ClickableCard>
    </>
  );
}

export function GenreGrid(): React.JSX.Element {
  const s = useMusicStyles();
  return (
    <View style={s.gutter}>
      <Grid columns={2} gap={3}>
        {CATALOG.genres.map(genre => (
          <GenreTile key={genre.id} genre={genre} />
        ))}
      </Grid>
    </View>
  );
}

export function BrowseScreen(): React.JSX.Element {
  const s = useMusicStyles();
  const navigation = useMusicNavigation();
  const clearance = useScrollClearance();
  return (
    <View style={s.screen} testID="music-browse" collapsable={false}>
      <ScreenScroll contentContainerStyle={[s.content, clearance]}>
        <Rail
          ids={TOP_PICKS.slice(2, 6)}
          kind="large"
          render={id => <FeaturedCard albumId={id} />}
        />
        <View style={s.section}>
          <SectionHeader
            title={STRINGS.newReleases}
            onSeeAll={() =>
              navigation.push('Albums', {
                title: STRINGS.newReleases,
                filter: 'new',
              })
            }
            testID="music-new-releases"
          />
          <AlbumGrid albumIds={NEW_RELEASES.slice(0, 4)} />
        </View>
        <View style={s.section}>
          <SectionHeader title={STRINGS.genres} />
          <GenreGrid />
        </View>
      </ScreenScroll>
    </View>
  );
}
