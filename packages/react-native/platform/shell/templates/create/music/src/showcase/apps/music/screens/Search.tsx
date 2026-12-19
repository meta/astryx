// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Search (tab root): the native search bar in the header (integrated, tinted from tokens). With no query it shows
 * Browse Categories (tone tiles); with one, a result-type control (Top Results / Songs / Albums / Artists) over the
 * matching rows. A song plays from its album; an album, artist or playlist opens.
 */
import React, {useLayoutEffect, useMemo, useState} from 'react';
import {View} from 'react-native';
import {
  Avatar,
  EmptyState,
  Icon,
  List,
  ListItem,
  SegmentedControl,
  SegmentedControlItem,
  useAstryx,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {
  asListRow,
  RowArt,
  SectionHeader,
  TrackRow,
  useMusicNavigation,
} from '../components';
import {albumById, artistOf, searchCatalog} from '../data';
import type {Album, Artist, Playlist} from '../data';
import {usePlayerStore} from '../PlayerContext';
import {STRINGS} from '../strings';
import {useMusicStyles} from '../styles';
import {GenreGrid} from './Browse';
import {useScrollClearance} from './ListenNow';
import {
  ScreenScroll,
  StackHeaderSearch,
  searchBarOptions,
  stackHeaderOptions,
} from '../../../../nav';

export type SearchScope = 'top' | 'songs' | 'albums' | 'artists';

const chevron = <Icon icon="chevronRight" size="sm" color="secondary" />;

const ResultRow = asListRow(function ResultRowView({
  id,
  label,
  description,
  start,
  onOpen,
}: {
  id: string;
  label: string;
  description: string;
  start: React.ReactNode;
  onOpen: () => void;
}): React.JSX.Element {
  return (
    <ListItem
      id={id}
      label={label}
      description={description}
      startContent={start}
      endContent={chevron}
      onClick={onOpen}
    />
  );
});

export function SearchScreen(): React.JSX.Element {
  const a = useAstryx();
  const s = useMusicStyles();
  const navigation = useMusicNavigation();
  const store = usePlayerStore();
  const clearance = useScrollClearance();
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('top');
  useLayoutEffect(() => {
    navigation.setOptions(
      stackHeaderOptions({
        search: (
          <StackHeaderSearch
            {...searchBarOptions(a, {
              placeholder: STRINGS.searchPlaceholder,
              autoCapitalize: 'none',
              // M4: Cancel, close and an empty blur end search and restore the full list.
              onQueryChange: setQuery,
            })}
          />
        ),
      }),
    );
  }, [navigation, a]);
  const results = useMemo(() => searchCatalog(query), [query]);
  const hasQuery = query.trim().length > 0;

  const albumRow = (album: Album) => (
    <ResultRow
      key={album.id}
      id={`music-result-album-${album.id}`}
      label={album.title}
      description={formatMessage(STRINGS.albumKind, {
        artist: artistOf(album).name,
      })}
      start={<RowArt seed={album.artSeed} tone={album.tone} />}
      onOpen={() => navigation.push('Album', {id: album.id})}
    />
  );
  const artistRow = (artist: Artist) => (
    <ResultRow
      key={artist.id}
      id={`music-result-artist-${artist.id}`}
      label={artist.name}
      description={STRINGS.artistKind}
      start={<Avatar name={artist.name} size="md" />}
      onOpen={() =>
        navigation.push('Albums', {
          title: artist.name,
          filter: {artistId: artist.id},
        })
      }
    />
  );
  const playlistRow = (playlist: Playlist) => (
    <ResultRow
      key={playlist.id}
      id={`music-result-playlist-${playlist.id}`}
      label={playlist.title}
      description={STRINGS.playlistKind}
      start={<RowArt seed={playlist.artSeed} tone={playlist.tone} />}
      onOpen={() => navigation.push('Playlist', {id: playlist.id})}
    />
  );
  const songRow = (trackId: string, albumId: string) => (
    <TrackRow
      key={trackId}
      trackId={trackId}
      leading="art"
      showArtist
      onPlay={() => store.playSource(`album:${albumId}`, trackId)}
      id={`music-result-song-${trackId}`}
    />
  );

  let rows: React.ReactNode[] = [];
  if (scope === 'top') {
    rows = [
      ...results.artists.slice(0, 2).map(artistRow),
      ...results.albums.slice(0, 3).map(albumRow),
      ...results.playlists.slice(0, 2).map(playlistRow),
      ...results.tracks
        .slice(0, 6)
        .map(track => songRow(track.id, track.albumId)),
    ];
  } else if (scope === 'songs') {
    rows = results.tracks
      .slice(0, 60)
      .map(track => songRow(track.id, albumById(track.albumId).id));
  } else if (scope === 'albums') {
    rows = results.albums.map(albumRow);
  } else {
    rows = results.artists.map(artistRow);
  }

  return (
    <View style={s.screen} testID="music-search" collapsable={false}>
      <ScreenScroll
        contentContainerStyle={[s.content, clearance]}
        keyboardShouldPersistTaps="handled">
        {hasQuery ? (
          <>
            <View style={s.scopes}>
              <SegmentedControl
                label={STRINGS.resultsScope}
                value={scope}
                onChange={value => setScope(value as SearchScope)}
                layout="fill"
                size="sm">
                <SegmentedControlItem value="top" label={STRINGS.scopeTop} />
                <SegmentedControlItem
                  value="songs"
                  label={STRINGS.scopeSongs}
                />
                <SegmentedControlItem
                  value="albums"
                  label={STRINGS.scopeAlbums}
                />
                <SegmentedControlItem
                  value="artists"
                  label={STRINGS.scopeArtists}
                />
              </SegmentedControl>
            </View>
            <View style={s.gutter} testID="music-search-results">
              {rows.length === 0 ? (
                <EmptyState
                  title={STRINGS.noResultsTitle}
                  description={formatMessage(STRINGS.noResultsBody, {
                    query: query.trim(),
                  })}
                />
              ) : (
                <View>
                  <List hasDividers separatorInset="text">
                    {rows}
                  </List>
                </View>
              )}
            </View>
          </>
        ) : (
          <View style={s.section}>
            <SectionHeader title={STRINGS.browseCategories} />
            <GenreGrid />
          </View>
        )}
      </ScreenScroll>
    </View>
  );
}
