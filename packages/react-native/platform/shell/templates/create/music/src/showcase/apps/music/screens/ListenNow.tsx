// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Listen Now (tab root): Top Picks (large cards), Recently Played and Made for You rails.
 */
import React from 'react';
import {useWindowDimensions, View} from 'react-native';
import {Carousel, useAstryx} from '@astryxdesign/react-native';
import {AlbumTile, PlaylistTile, SectionHeader} from '../components';
import {CATALOG, RECENTLY_PLAYED, TOP_PICKS} from '../data';
import {useMusicChrome} from '../PlayerContext';
import {STRINGS} from '../strings';
import {railCardWidth, useMusicStyles} from '../styles';
import {ScreenScroll} from '../../../../nav';

export function Rail({
  ids,
  kind,
  render,
}: {
  ids: readonly string[];
  kind: 'large' | 'small';
  render: (id: string) => React.ReactNode;
}): React.JSX.Element {
  const a = useAstryx();
  const {width} = useWindowDimensions();
  const cardWidth = railCardWidth(a, width, kind);
  return (
    <Carousel gap={3} padding={4} hasSnap hasButtons={false}>
      {ids.map(id => (
        <View key={id} style={{width: cardWidth}}>
          {render(id)}
        </View>
      ))}
    </Carousel>
  );
}

export function useScrollClearance(): {paddingBottom: number} {
  const a = useAstryx();
  const {miniPlayerClearance} = useMusicChrome();
  return {paddingBottom: miniPlayerClearance + a.tokens.space.s6};
}

export function ListenNowScreen(): React.JSX.Element {
  const s = useMusicStyles();
  const clearance = useScrollClearance();
  return (
    <View style={s.screen} testID="music-listen-now" collapsable={false}>
      <ScreenScroll contentContainerStyle={[s.content, clearance]}>
        <View style={s.section}>
          <SectionHeader title={STRINGS.topPicks} />
          <Rail
            ids={TOP_PICKS}
            kind="large"
            render={id => (
              <AlbumTile albumId={id} testID={`music-top-pick-${id}`} />
            )}
          />
        </View>
        <View style={s.section}>
          <SectionHeader title={STRINGS.recentlyPlayed} />
          <Rail
            ids={RECENTLY_PLAYED}
            kind="small"
            render={id => (
              <AlbumTile albumId={id} testID={`music-recent-${id}`} />
            )}
          />
        </View>
        <View style={s.section}>
          <SectionHeader title={STRINGS.madeForYou} />
          <Rail
            ids={CATALOG.playlists.map(p => p.id)}
            kind="small"
            render={id => <PlaylistTile playlistId={id} />}
          />
        </View>
      </ScreenScroll>
    </View>
  );
}
