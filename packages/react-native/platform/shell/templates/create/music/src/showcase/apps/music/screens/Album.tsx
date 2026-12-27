// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Album and playlist detail (pushed): the hero art, title, artist, genre and year, a Play / Shuffle pair, the track
 * list (tap plays from that track; the playing one shows the bars) and the footer ("12 songs, 48 minutes"). Also the
 * Albums grid (pushed, large title): the library's albums, new releases, a genre's or an artist's.
 */
import React, {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {useWindowDimensions, View} from 'react-native';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import {
  Button,
  EmptyState,
  Heading,
  List,
  MoreMenu,
  Text,
  useAstryx,
  VStack,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import type {DropdownMenuOption} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {
  AlbumGrid,
  artSeed,
  TrackRow,
  useAlbumMenu,
  useMusicNavigation,
} from '../components';
import {
  albumById,
  artistById,
  CATALOG,
  genreById,
  LIBRARY_ALBUMS,
  NEW_RELEASES,
  playlistById,
  totalDurationMs,
} from '../data';
import type {MusicTone} from '../data';
import type {MusicStackParams} from '../navigation-types';
import {totalMinutes} from '../player';
import {usePlayer, usePlayerStore} from '../PlayerContext';
import {STRINGS} from '../strings';
import {heroSide, useMusicStyles} from '../styles';
import {useScrollClearance} from './ListenNow';
import {ScreenScroll, inlineTitleOptions} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

interface CollectionView {
  source: string;
  title: string;
  subtitle: string;
  meta: string;
  tone: MusicTone;
  artSeed: number;
  trackIds: readonly string[];
  leading: 'number' | 'art';
  /** The album's verbs (the same as its tile's long-press menu, so they are in the main UI too). */
  menu?: DropdownMenuOption[];
}

function CollectionScreen({
  view,
  testID,
  onSubtitle,
}: {
  view: CollectionView;
  testID: string;
  onSubtitle?: () => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useMusicStyles();
  const store = usePlayerStore();
  const clearance = useScrollClearance();
  const {width} = useWindowDimensions();
  const side = heroSide(a, width);
  const minutes = totalMinutes(totalDurationMs(view.trackIds));
  const title = useCompactTitle(view.title);
  return (
    <View style={s.screen} testID={testID} collapsable={false}>
      <ScreenScroll
        contentContainerStyle={[s.content, clearance]}
        onScroll={title.onScroll}
        scrollEventThrottle={16}>
        <View style={s.hero} onLayout={title.onHeroLayout}>
          <View style={[{width: side}, s.npArtShadow]}>
            <PlaceholderArt
              seed={artSeed(view.artSeed)}
              tone={view.tone}
              ratio={1}
              radius="container"
              alt={formatMessage(STRINGS.artworkLabel, {
                title: view.title,
              })}
            />
          </View>
          {/* A library stack, so the artist Button centres too: outside one, a content-width Button sits at the start. */}
          <VStack gap={1} hAlign="center">
            <Heading level={1} justify="center">
              {view.title}
            </Heading>
            {onSubtitle ? (
              <Button
                label={view.subtitle}
                variant="ghost"
                onClick={onSubtitle}
                id={`${testID}-artist`}
              />
            ) : (
              <Text type="large" color="accent" justify="center">
                {view.subtitle}
              </Text>
            )}
            <Text type="supporting" color="secondary" justify="center">
              {view.meta}
            </Text>
          </VStack>
        </View>
        <View style={s.heroActions}>
          <View style={s.heroAction}>
            <Button
              label={STRINGS.play}
              variant="secondary"
              width="fill"
              onClick={() =>
                store.playTracks(view.trackIds, view.source, undefined, {
                  shuffle: false,
                })
              }
              id={`${testID}-play`}
            />
          </View>
          <View style={s.heroAction}>
            <Button
              label={STRINGS.shuffle}
              variant="secondary"
              width="fill"
              onClick={() =>
                store.playTracks(view.trackIds, view.source, undefined, {
                  shuffle: true,
                })
              }
              id={`${testID}-shuffle`}
            />
          </View>
          {view.menu ? (
            <MoreMenu
              items={view.menu}
              label={formatMessage(STRINGS.albumActions, {title: view.title})}
              variant="secondary"
              id={`${testID}-more`}
            />
          ) : null}
        </View>
        <View style={s.gutter}>
          <List hasDividers separatorInset="text">
            {view.trackIds.map(id => (
              <TrackRow
                key={id}
                trackId={id}
                leading={view.leading}
                showArtist={view.leading === 'art'}
                onPlay={() => store.playTracks(view.trackIds, view.source, id)}
              />
            ))}
          </List>
        </View>
        <View style={s.footer}>
          <Text type="supporting" color="secondary">
            {formatMessage(STRINGS.albumFooter, {
              count: view.trackIds.length,
              minutes,
            })}
          </Text>
        </View>
      </ScreenScroll>
    </View>
  );
}

/**
 * Pushed detail screens have a compact navigation bar whose title appears once the hero's title scrolls under it (as
 * the platform music apps do), so the name is never shown twice at the top.
 */
function useCompactTitle(title: string): {
  onHeroLayout: (event: LayoutChangeEvent) => void;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
} {
  const navigation = useMusicNavigation();
  const [passed, setPassed] = useState(false);
  const heroBottom = useRef(0);
  const restY = useRef<number | null>(null);
  useLayoutEffect(() => {
    navigation.setOptions(inlineTitleOptions(passed ? title : ''));
  }, [navigation, title, passed]);
  const onHeroLayout = useCallback((event: LayoutChangeEvent) => {
    heroBottom.current =
      event.nativeEvent.layout.y + event.nativeEvent.layout.height * 0.75;
  }, []);
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      // iOS starts below the bar at a negative offset (automatic content insets); the first event marks the rest.
      if (restY.current === null) {
        restY.current = Math.min(0, y);
      }
      setPassed(y - restY.current > heroBottom.current);
    },
    [],
  );
  return {onHeroLayout, onScroll};
}

export function AlbumScreen({
  route: {params},
}: StackScreenProps<MusicStackParams, 'Album'>): React.JSX.Element {
  const navigation = useMusicNavigation();
  const album = albumById(params.id);
  const artist = artistById(album.artistId);
  const menu = useAlbumMenu(album.id);
  const view = useMemo<CollectionView>(
    () => ({
      source: `album:${album.id}`,
      title: album.title,
      subtitle: artist.name,
      meta: formatMessage(STRINGS.albumMeta, {
        genre: genreById(album.genreId).name,
        year: album.year,
      }),
      tone: album.tone,
      artSeed: album.artSeed,
      trackIds: album.trackIds,
      leading: 'number',
      menu,
    }),
    [album, artist, menu],
  );
  return (
    <CollectionScreen
      view={view}
      testID={`music-album-page-${album.id}`}
      onSubtitle={() =>
        navigation.push('Albums', {
          title: artist.name,
          filter: {artistId: artist.id},
        })
      }
    />
  );
}

export function PlaylistScreen({
  route: {params},
}: StackScreenProps<MusicStackParams, 'Playlist'>): React.JSX.Element {
  const playlist = playlistById(params.id);
  const view = useMemo<CollectionView>(
    () => ({
      source: `playlist:${playlist.id}`,
      title: playlist.title,
      subtitle: playlist.description,
      meta: formatMessage(STRINGS.playlistBy, {
        count: playlist.trackIds.length,
      }),
      tone: playlist.tone,
      artSeed: playlist.artSeed,
      trackIds: playlist.trackIds,
      leading: 'art',
    }),
    [playlist],
  );
  return (
    <CollectionScreen
      view={view}
      testID={`music-playlist-page-${playlist.id}`}
    />
  );
}

export function albumsFor(
  filter: MusicStackParams['Albums']['filter'],
  library: readonly string[] = LIBRARY_ALBUMS,
): readonly string[] {
  if (filter === 'library') {
    return library;
  }
  if (filter === 'new') {
    return NEW_RELEASES;
  }
  if ('genreId' in filter) {
    return CATALOG.albums
      .filter(album => album.genreId === filter.genreId)
      .map(album => album.id);
  }
  return CATALOG.albums
    .filter(album => album.artistId === filter.artistId)
    .map(album => album.id);
}

export function AlbumsScreen({
  route: {params},
}: StackScreenProps<MusicStackParams, 'Albums'>): React.JSX.Element {
  const s = useMusicStyles();
  const navigation = useMusicNavigation();
  const clearance = useScrollClearance();
  const library = usePlayer(state => state.libraryAlbums);
  const ids = albumsFor(params.filter, library);
  useLayoutEffect(() => {
    navigation.setOptions({title: params.title});
  }, [navigation, params.title]);
  return (
    <View style={s.screen} testID="music-albums" collapsable={false}>
      <ScreenScroll contentContainerStyle={[s.content, clearance]}>
        {ids.length === 0 ? (
          <EmptyState title={STRINGS.noSongsTitle} />
        ) : (
          <AlbumGrid albumIds={ids} testID="music-albums-grid" />
        )}
      </ScreenScroll>
    </View>
  );
}
