// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Shared pieces of the Music app's screens: section headers, album tiles (grid and rail), and track rows.
 */
import React, {useLayoutEffect, useState} from 'react';
import {View} from 'react-native';
import {
  Badge,
  Button,
  ClickableCard,
  ContextMenu,
  Grid,
  Heading,
  IconButton,
  ListItem,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../local-components/PlaceholderArt';
import type {
  DropdownMenuOption,
  ItemSwipeAction,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {albumById, artistOf, playlistById, trackById} from './data';
import type {MusicTone} from './data';
import type {MusicStackParams} from './navigation-types';
import {formatClock} from './player';
import {usePlayer, usePlayerStore} from './PlayerContext';
import {NowPlayingBars} from './_standins/NowPlayingBars';
import {STRINGS} from './strings';
import {useAlbumColumns, useMusicStyles} from './styles';
import {
  StackHeaderButton,
  stackHeaderOptions,
  useNavigation,
} from '../../../nav';
import type {StackNavigationProp} from '../../../nav';

/** Marks a row component that renders exactly one ListItem, for List's development slot check. */
export function asListRow<T extends object>(component: T): T {
  (component as T & {astryxPart: string}).astryxPart = 'ListItem';
  return component;
}

export type MusicNavigation = StackNavigationProp<MusicStackParams>;
export const useMusicNavigation = (): MusicNavigation =>
  useNavigation() as unknown as MusicNavigation;

/**
 * An Edit / Done header button that puts a list into edit mode (the platforms' list editing: the main-UI path to the
 * verbs its rows' swipes offer): a bar button item (the system bar's on iOS, the drawn header's on Android).
 */
export function useEditMode(isAvailable = true): boolean {
  const navigation = useMusicNavigation();
  const [isEditing, setEditing] = useState(false);
  const editing = isEditing && isAvailable;
  useLayoutEffect(() => {
    const label = editing ? STRINGS.done : STRINGS.edit;
    const toggle = () => setEditing(on => !on);
    if (!isAvailable) {
      navigation.setOptions({
        ...stackHeaderOptions({endContent: []}),
        headerRight: undefined,
      });
    } else {
      navigation.setOptions(
        stackHeaderOptions({
          endContent: (
            <StackHeaderButton id="music-edit" label={label} onClick={toggle} />
          ),
        }),
      );
    }
  }, [navigation, editing, isAvailable]);
  return editing;
}

export function SectionHeader({
  title,
  onSeeAll,
  testID,
}: {
  title: string;
  onSeeAll?: () => void;
  testID?: string;
}): React.JSX.Element {
  const s = useMusicStyles();
  return (
    <View style={s.sectionHeader}>
      <Heading level={2} maxLines={2}>
        {title}
      </Heading>
      {onSeeAll ? (
        <Button
          label={STRINGS.seeAll}
          variant="ghost"
          size="sm"
          onClick={onSeeAll}
          id={testID ? `${testID}-see-all` : undefined}
        />
      ) : null}
    </View>
  );
}

export function useAlbumMenu(albumId: string): DropdownMenuOption[] {
  const store = usePlayerStore();
  const inLibrary = usePlayer(state => state.libraryAlbums.includes(albumId));
  const album = albumById(albumId);
  return [
    {
      label: STRINGS.playNext,
      onClick: () => store.playNext(album.trackIds[0]!),
    },
    {
      label: STRINGS.playLast,
      onClick: () => store.playLast(album.trackIds[0]!),
    },
    {type: 'divider'},
    inLibrary
      ? {
          label: STRINGS.removeFromLibrary,
          icon: 'trash',
          variant: 'destructive',
          onClick: () => store.toggleAlbumInLibrary(albumId),
        }
      : {
          label: STRINGS.addToLibrary,
          icon: 'plus',
          onClick: () => store.toggleAlbumInLibrary(albumId),
        },
  ];
}

/** The art seed the library's PlaceholderArt takes (a string; the catalogue keeps a number per album). */
export const artSeed = (seed: number, variant = ''): string =>
  `${seed}${variant}`;

/**
 * An album tile: square art over the title and artist. Tap opens the album; a long press opens the album's context
 * menu. The hold belongs to ContextMenu alone (R1, R2): with the system host the interaction cancels the card's touch
 * once the hold is recognised; with the drawn menu ContextMenu's hold consumes the card's press through the library's
 * press controller, so the release after the menu opened never also opens the album. The card takes no `onLongPress`
 * of its own: a second hold handler on the same touch would race the menu.
 */
export function AlbumTile({
  albumId,
  testID,
}: {
  albumId: string;
  testID?: string;
}): React.JSX.Element {
  const s = useMusicStyles();
  const navigation = useMusicNavigation();
  const album = albumById(albumId);
  const artist = artistOf(album);
  const menu = useAlbumMenu(albumId);
  const id = testID ?? `music-album-${albumId}`;
  return (
    <ContextMenu
      items={menu}
      label={formatMessage(STRINGS.albumActions, {title: album.title})}
      id={`${id}-context`}>
      <ClickableCard
        label={`${album.title}, ${artist.name}`}
        onClick={() => navigation.push('Album', {id: albumId})}
        variant="transparent"
        padding={0}
        id={id}>
        <View style={s.railCard}>
          <PlaceholderArt
            seed={artSeed(album.artSeed)}
            tone={album.tone}
            ratio={1}
            radius="element"
          />
          <View style={s.tileWords}>
            <Text type="label" maxLines={1}>
              {album.title}
            </Text>
            <Text type="supporting" color="secondary" maxLines={1}>
              {artist.name}
            </Text>
          </View>
        </View>
      </ClickableCard>
    </ContextMenu>
  );
}

/** A playlist tile (same shape as an album tile). */
export function PlaylistTile({
  playlistId,
}: {
  playlistId: string;
}): React.JSX.Element {
  const s = useMusicStyles();
  const navigation = useMusicNavigation();
  const playlist = playlistById(playlistId);
  return (
    <>
      <ClickableCard
        label={`${playlist.title}, ${playlist.description}`}
        onClick={() => navigation.push('Playlist', {id: playlistId})}
        variant="transparent"
        padding={0}
        id={`music-playlist-${playlistId}`}>
        <View style={s.railCard}>
          <PlaceholderArt
            seed={artSeed(playlist.artSeed)}
            tone={playlist.tone}
            ratio={1}
            radius="element"
          />
          <View style={s.tileWords}>
            <Text type="label" maxLines={1}>
              {playlist.title}
            </Text>
            <Text type="supporting" color="secondary" maxLines={2}>
              {playlist.description}
            </Text>
          </View>
        </View>
      </ClickableCard>
    </>
  );
}

/** A grid of album tiles (two columns on a phone, one at the largest text sizes). */
export function AlbumGrid({
  albumIds,
  testID,
}: {
  albumIds: readonly string[];
  testID?: string;
}): React.JSX.Element {
  const s = useMusicStyles();
  const columns = useAlbumColumns();
  return (
    <View style={s.gutter} testID={testID}>
      <Grid columns={columns} columnGap={4} rowGap={5}>
        {albumIds.map(id => (
          <AlbumTile key={id} albumId={id} />
        ))}
      </Grid>
    </View>
  );
}

/** Small square art for a list row's leading slot. */
export function RowArt({
  seed,
  tone,
}: {
  seed: number;
  tone: MusicTone;
}): React.JSX.Element {
  const s = useMusicStyles();
  return (
    <View style={s.rowArt}>
      <PlaceholderArt seed={artSeed(seed)} tone={tone} radius="inner" />
    </View>
  );
}

export interface TrackRowProps {
  trackId: string;
  /** Leading slot: the album track number, or the track's artwork (lists that mix albums). */
  leading: 'number' | 'art';
  /** Plays this row (the screen decides the source). */
  onPlay: () => void;
  /** Extra swipe verbs (the screen's own; Play Next / Play Last are always there). */
  trailingActions?: readonly ItemSwipeAction[];
  /** Shows the artist and duration under the title. */
  showArtist?: boolean;
  /** Edit mode: the row stops playing and swiping and shows a Remove button instead (the main-UI path for Remove). */
  onRemove?: () => void;
  isEditing?: boolean;
  id?: string;
}

/**
 * A track row: the number (or art) leading — the playing track shows the bars glyph instead — the title, the explicit
 * badge and the duration. The states drawn only as glyphs are spoken through `stateLabel` (read after the title, never
 * drawn): "Now playing" on the playing row, "Explicit" for the badge (the row's name is its title, so the badge's "E"
 * is not read). Tap plays it; swipe right for Play Next (a full swipe) / Play Last, left for the screen's
 * verbs (all also the row's accessibility actions). In edit mode the row shows a Remove button instead.
 */
export function TrackRow({
  trackId,
  leading,
  onPlay,
  trailingActions = [],
  showArtist = false,
  onRemove,
  isEditing = false,
  id,
}: TrackRowProps): React.JSX.Element {
  const a = useAstryx();
  const s = useMusicStyles();
  const store = usePlayerStore();
  const isCurrent = usePlayer(state => state.queue[state.index] === trackId);
  const isPlaying = usePlayer(state => state.isPlaying);
  const track = trackById(trackId);
  const album = albumById(track.albumId);
  const artist = artistOf(track);
  const glyph = a.tokens.size.elementSm * 0.7;
  const start = isCurrent ? (
    <View style={leading === 'art' ? s.rowArt : s.trackLeading}>
      {leading === 'art' ? (
        <RowArt seed={album.artSeed} tone={album.tone} />
      ) : null}
      <View style={leading === 'art' ? [s.npWash, s.centerOver] : null}>
        <NowPlayingBars
          isPlaying={isPlaying}
          size={glyph}
          testID={`${id ?? `music-track-${trackId}`}-bars`}
        />
      </View>
    </View>
  ) : leading === 'art' ? (
    <RowArt seed={album.artSeed} tone={album.tone} />
  ) : (
    <View style={s.trackLeading}>
      <Text type="body" color="secondary" hasTabularNumbers>
        {String(track.number)}
      </Text>
    </View>
  );
  const end =
    isEditing && onRemove ? (
      <IconButton
        icon="close"
        variant="destructive"
        size="sm"
        label={formatMessage(STRINGS.removeNamed, {title: track.title})}
        onClick={onRemove}
      />
    ) : (
      <View style={s.trackEnd}>
        {track.isExplicit ? (
          <Badge label={STRINGS.explicit} variant="neutral" />
        ) : null}
        {showArtist ? null : (
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {formatClock(track.durationMs)}
          </Text>
        )}
      </View>
    );
  const description = showArtist
    ? formatMessage(STRINGS.trackDescription, {
        artist: artist.name,
        duration: formatClock(track.durationMs),
      })
    : undefined;
  const stateLabel = [
    isCurrent ? STRINGS.nowPlayingTrack : null,
    track.isExplicit ? STRINGS.explicitLabel : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <ListItem
      id={id ?? `music-track-${trackId}`}
      label={track.title}
      description={description}
      stateLabel={stateLabel === '' ? undefined : stateLabel}
      startContent={start}
      endContent={end}
      {...(isEditing
        ? null
        : {
            onClick: onPlay,
            swipeActions: {
              // Outermost last: a full swipe right is Play Next.
              leading: [
                {
                  id: 'play-last',
                  label: STRINGS.playLast,
                  variant: 'neutral',
                  onActivate: () => store.playLast(trackId),
                },
                {
                  id: 'play-next',
                  label: STRINGS.playNext,
                  variant: 'accent',
                  onActivate: () => store.playNext(trackId),
                },
              ],
              trailing: trailingActions,
            },
          })}
    />
  );
}
asListRow(TrackRow);
