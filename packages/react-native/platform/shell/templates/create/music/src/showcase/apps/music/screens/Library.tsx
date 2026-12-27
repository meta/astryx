// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Library (tab root) and its lists: the category list (Playlists, Artists, Albums, Songs) then Recently Added; Songs
 * and Playlists carry swipe actions (Play Next / Play Last and Remove on songs; Pin and Delete on playlists), which
 * are also each row's accessibility actions. Removing is immediate and the row leaves the list (the platforms' swipe
 * to delete); it lasts for the session.
 */
import React, {useMemo} from 'react';
import {FlatList, View} from 'react-native';
import {
  Avatar,
  Button,
  EmptyState,
  Icon,
  IconButton,
  List,
  ListItem,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {
  AlbumGrid,
  asListRow,
  RowArt,
  SectionHeader,
  TrackRow,
  useEditMode,
  useMusicNavigation,
} from '../components';
import {albumById, CATALOG, playlistById, trackById} from '../data';
import {usePlayer, usePlayerStore} from '../PlayerContext';
import {STRINGS} from '../strings';
import {useMusicStyles} from '../styles';
import {useScrollClearance} from './ListenNow';
import {
  ScreenScroll,
  useScreenContentStyle,
  useScreenScrollProps,
} from '../../../../nav';

const chevron = <Icon icon="chevronRight" size="sm" color="secondary" />;

/** A list row that navigates. */
const NavRow = asListRow(function NavRowView({
  label,
  description,
  startContent,
  onOpen,
  id,
}: {
  label: string;
  description?: string;
  startContent?: React.ReactNode;
  onOpen: () => void;
  id: string;
}): React.JSX.Element {
  return (
    <ListItem
      id={id}
      label={label}
      description={description}
      startContent={startContent}
      endContent={chevron}
      onClick={onOpen}
    />
  );
});

/** The library's songs: every track of the library's albums, minus the removed ones, by title. */
export function useLibrarySongs(): string[] {
  const albums = usePlayer(state => state.libraryAlbums);
  const removed = usePlayer(state => state.removedTracks);
  return useMemo(() => {
    const gone = new Set(removed);
    return albums
      .flatMap(id => albumById(id).trackIds)
      .filter(id => !gone.has(id))
      .sort(
        (x, y) =>
          trackById(x).title.localeCompare(trackById(y).title) ||
          x.localeCompare(y),
      );
  }, [albums, removed]);
}

export function useLibraryPlaylists(): string[] {
  const removed = usePlayer(state => state.removedPlaylists);
  const pinned = usePlayer(state => state.pinnedPlaylists);
  return useMemo(() => {
    const ids = CATALOG.playlists
      .map(p => p.id)
      .filter(id => !removed.includes(id));
    return [
      ...pinned.filter(id => ids.includes(id)),
      ...ids.filter(id => !pinned.includes(id)),
    ];
  }, [removed, pinned]);
}

export function LibraryScreen(): React.JSX.Element {
  const s = useMusicStyles();
  const navigation = useMusicNavigation();
  const clearance = useScrollClearance();
  const albums = usePlayer(state => state.libraryAlbums);
  const songs = useLibrarySongs();
  const playlists = useLibraryPlaylists();
  return (
    <View style={s.screen} testID="music-library" collapsable={false}>
      <ScreenScroll contentContainerStyle={[s.content, clearance]}>
        <View style={s.gutter}>
          <List hasDividers separatorInset="text">
            <NavRow
              id="music-library-playlists"
              label={STRINGS.playlists}
              description={formatMessage(STRINGS.playlistCount, {
                count: playlists.length,
              })}
              onOpen={() => navigation.push('Playlists')}
            />
            {/* Every category row carries its count, so the rows share one height (Artists had no second line: 40 vs 60 dp). */}
            <NavRow
              id="music-library-artists"
              label={STRINGS.artists}
              description={formatMessage(STRINGS.artistCount, {
                count: CATALOG.artists.length,
              })}
              onOpen={() => navigation.push('Artists')}
            />
            <NavRow
              id="music-library-albums"
              label={STRINGS.albums}
              description={formatMessage(STRINGS.albumCount, {
                count: albums.length,
              })}
              onOpen={() =>
                navigation.push('Albums', {
                  title: STRINGS.albums,
                  filter: 'library',
                })
              }
            />
            <NavRow
              id="music-library-songs"
              label={STRINGS.songs}
              description={formatMessage(STRINGS.songCount, {
                count: songs.length,
              })}
              onOpen={() => navigation.push('Songs')}
            />
          </List>
        </View>
        <View style={s.section}>
          <SectionHeader title={STRINGS.recentlyAdded} />
          <AlbumGrid
            albumIds={albums.slice(0, 6)}
            testID="music-recently-added"
          />
        </View>
      </ScreenScroll>
    </View>
  );
}

export function SongsScreen(): React.JSX.Element {
  const s = useMusicStyles();
  const store = usePlayerStore();
  const songs = useLibrarySongs();
  const isEditing = useEditMode(songs.length > 0);
  const scroll = useScreenScrollProps();
  const clearance = useScrollClearance();
  const listStyle = useScreenContentStyle(
    useMemo(() => [s.gutter, clearance], [s.gutter, clearance]),
  );
  return (
    <View style={s.screen} testID="music-songs" collapsable={false}>
      <View style={s.fill}>
        <FlatList
          {...scroll}
          data={songs}
          extraData={isEditing}
          keyExtractor={id => id}
          contentContainerStyle={listStyle}
          initialNumToRender={14}
          ListEmptyComponent={
            <EmptyState
              title={STRINGS.noSongsTitle}
              description={STRINGS.noSongsBody}
            />
          }
          renderItem={({item}) => (
            <TrackRow
              trackId={item}
              leading="art"
              showArtist
              onPlay={() => store.playTracks(songs, 'songs', item)}
              isEditing={isEditing}
              onRemove={() => store.removeTrackFromLibrary(item)}
              trailingActions={[
                {
                  id: 'remove',
                  label: STRINGS.remove,
                  variant: 'destructive',
                  hasRemoval: true,
                  onActivate: () => store.removeTrackFromLibrary(item),
                },
              ]}
            />
          )}
        />
      </View>
    </View>
  );
}

export function PlaylistsScreen(): React.JSX.Element {
  const s = useMusicStyles();
  const navigation = useMusicNavigation();
  const store = usePlayerStore();
  const ids = useLibraryPlaylists();
  const pinned = usePlayer(state => state.pinnedPlaylists);
  const clearance = useScrollClearance();
  const isEditing = useEditMode(ids.length > 0);
  return (
    <View style={s.screen} testID="music-playlists" collapsable={false}>
      <ScreenScroll contentContainerStyle={[s.content, clearance]}>
        <View style={s.gutter}>
          {ids.length === 0 ? (
            <EmptyState
              title={STRINGS.noPlaylistsTitle}
              description={STRINGS.noPlaylistsBody}
            />
          ) : (
            <List hasDividers separatorInset="text">
              {ids.map(id => {
                const playlist = playlistById(id);
                const isPinned = pinned.includes(id);
                return (
                  <PlaylistRow
                    key={id}
                    id={id}
                    label={playlist.title}
                    description={[
                      isPinned ? STRINGS.pinned : null,
                      formatMessage(STRINGS.playlistBy, {
                        count: playlist.trackIds.length,
                      }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    art={
                      <RowArt seed={playlist.artSeed} tone={playlist.tone} />
                    }
                    isPinned={isPinned}
                    isEditing={isEditing}
                    onOpen={() => navigation.push('Playlist', {id})}
                    onPin={() => store.togglePinPlaylist(id)}
                    onDelete={() => store.removePlaylist(id)}
                  />
                );
              })}
            </List>
          )}
        </View>
      </ScreenScroll>
    </View>
  );
}

const PlaylistRow = asListRow(function PlaylistRowView(props: {
  id: string;
  label: string;
  description: string;
  art: React.ReactNode;
  isPinned: boolean;
  isEditing: boolean;
  onOpen: () => void;
  onPin: () => void;
  onDelete: () => void;
}): React.JSX.Element {
  const s = useMusicStyles();
  const pinLabel = props.isPinned ? STRINGS.unpin : STRINGS.pin;
  if (props.isEditing) {
    // Edit mode: the swipe verbs as buttons (the main-UI path), no navigation.
    return (
      <ListItem
        id={`music-playlist-row-${props.id}`}
        label={props.label}
        description={props.description}
        startContent={props.art}
        endContent={
          <View style={s.reorder}>
            <Button
              label={pinLabel}
              variant="ghost"
              size="sm"
              onClick={props.onPin}
            />
            <IconButton
              icon="close"
              variant="destructive"
              size="sm"
              label={formatMessage(STRINGS.deleteNamed, {title: props.label})}
              onClick={props.onDelete}
            />
          </View>
        }
      />
    );
  }
  return (
    <ListItem
      id={`music-playlist-row-${props.id}`}
      label={props.label}
      description={props.description}
      startContent={props.art}
      endContent={chevron}
      onClick={props.onOpen}
      swipeActions={{
        leading: [
          {
            id: 'pin',
            label: pinLabel,
            variant: 'accent',
            onActivate: props.onPin,
          },
        ],
        trailing: [
          {
            id: 'delete',
            label: STRINGS.deletePlaylist,
            variant: 'destructive',
            hasRemoval: true,
            onActivate: props.onDelete,
          },
        ],
      }}
    />
  );
});

export function ArtistsScreen(): React.JSX.Element {
  const s = useMusicStyles();
  const navigation = useMusicNavigation();
  const clearance = useScrollClearance();
  const artists = [...CATALOG.artists].sort((x, y) =>
    x.name.localeCompare(y.name),
  );
  return (
    <View style={s.screen} testID="music-artists" collapsable={false}>
      <ScreenScroll contentContainerStyle={[s.content, clearance]}>
        <View style={s.gutter}>
          <List hasDividers separatorInset="text">
            {artists.map(artist => (
              <NavRow
                key={artist.id}
                id={`music-artist-${artist.id}`}
                label={artist.name}
                description={formatMessage(STRINGS.albumCount, {
                  count: CATALOG.albums.filter(
                    album => album.artistId === artist.id,
                  ).length,
                })}
                startContent={<Avatar name={artist.name} size="md" />}
                onOpen={() =>
                  navigation.push('Albums', {
                    title: artist.name,
                    filter: {artistId: artist.id},
                  })
                }
              />
            ))}
          </List>
        </View>
      </ScreenScroll>
    </View>
  );
}
