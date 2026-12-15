// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Photo grids: `GridCell` (a square of art that opens its post; an album shows the stacked-squares mark top-trailing),
 * `ExploreBlock` (the explore grid's repeating block of nine: a 2×2 cell beside two stacked cells, then two rows of
 * three; the large cell alternates sides) and `chunk`. Hairline gutters (the border width token). Virtualized by the
 * FlatList that holds the rows or blocks (G25: no virtualized library Grid, and the library Grid has no spans).
 * A tap opens the post; a touch-and-hold opens the post's menu instead (the library's ContextMenu with describable rows:
 * the system preview on iOS; `components/PostMenu`), never both from one touch (rulebook R1, R2). The art is the
 * library's PlaceholderArt.
 */
import React from 'react';
import {View} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import type {ContextMenuOption} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import type {Post} from '../data';
import {gridGutter} from '../tokens';
import {Glyph} from '../_standins/Glyph';
import {ArtImage} from './ArtImage';
import {PressableArea} from '../_standins/PressableArea';
import {PostContextMenu, usePostMenuItems} from './PostMenu';

const useGridStyles = createStyles(a => {
  const g = gridGutter(a);
  return {
    row: {flexDirection: 'row', gap: g},
    rowReverse: {flexDirection: 'row-reverse'},
    column: {gap: g},
    block: {gap: g},
    cell: {overflow: 'hidden'},
    album: {
      position: 'absolute',
      top: a.tokens.space.s2,
      end: a.tokens.space.s2,
    },
  };
});

/** The side of one of three columns across `width` with hairline gutters. */
export function cellSide(width: number, gutter: number): number {
  return Math.max(0, (width - gutter * 2) / 3);
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

export interface GridCellProps {
  post: Post;
  seed: number;
  side: number;
  label: string;
  onPress: () => void;
  /** The post's menu rows for a touch-and-hold (`usePostMenuItems(post, 'grid')`). */
  menuItems: ContextMenuOption[];
  testID?: string;
}

export function GridCell({
  post,
  seed,
  side,
  label,
  onPress,
  menuItems,
  testID,
}: GridCellProps): React.JSX.Element {
  const a = useAstryx();
  const s = useGridStyles();
  return (
    <PostContextMenu
      items={menuItems}
      {...(testID !== undefined ? {id: `${testID}-menu-area`} : null)}>
      <PressableArea
        style={[s.cell, {width: side, height: side}]}
        radius={a.tokens.radius.none}
        onPress={onPress}
        accessibilityLabel={label}
        testID={testID}>
        <View style={{width: side}}>
          {post.media[0]?.file !== undefined ? (
            <ArtImage art={post.media[0]} ratio={1} />
          ) : (
            <PlaceholderArt seed={String(seed)} ratio={1} />
          )}
        </View>
        {post.media.length > 1 ? (
          <View style={s.album} pointerEvents="none">
            <Glyph
              icon="copy"
              size={a.scaled(a.tokens.space.s4)}
              color={a.tokens.color.onDark}
            />
          </View>
        ) : null}
      </PressableArea>
    </PostContextMenu>
  );
}

export interface ExploreItem {
  id: string;
  post: Post;
  seed: number;
  label: string;
}

/** One block of up to nine cells; `flip` puts the large cell on the trailing side. */
export function ExploreBlock({
  items,
  width,
  flip,
  onOpen,
}: {
  items: readonly ExploreItem[];
  width: number;
  flip: boolean;
  onOpen: (item: ExploreItem) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useGridStyles();
  const menuFor = usePostMenuItems();
  const g = gridGutter(a);
  const side = cellSide(width, g);
  const big = side * 2 + g;
  const cell = (item: ExploreItem, size: number) => (
    <GridCell
      key={item.id}
      post={item.post}
      seed={item.seed}
      side={size}
      label={item.label}
      onPress={() => onOpen(item)}
      menuItems={menuFor(item.post, 'grid')}
      testID={`photo-explore-${item.id}`}
    />
  );
  const [first, second, third, ...rest] = items;
  const rows = chunk(rest, 3);
  return (
    <View style={s.block}>
      {first ? (
        <View style={[s.row, flip && s.rowReverse]}>
          {cell(first, big)}
          <View style={s.column}>
            {second ? cell(second, side) : null}
            {third ? cell(third, side) : null}
          </View>
        </View>
      ) : null}
      {rows.map((row, index) => (
        <View key={index} style={s.row}>
          {row.map(item => cell(item, side))}
        </View>
      ))}
    </View>
  );
}

/** A plain row of up to three square cells. */
export function GridRow({
  items,
  width,
  onOpen,
}: {
  items: readonly ExploreItem[];
  width: number;
  onOpen: (item: ExploreItem) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useGridStyles();
  const menuFor = usePostMenuItems();
  const side = cellSide(width, gridGutter(a));
  return (
    <View style={s.row}>
      {items.map(item => (
        <GridCell
          key={item.id}
          post={item.post}
          seed={item.seed}
          side={side}
          label={item.label}
          onPress={() => onOpen(item)}
          menuItems={menuFor(item.post, 'grid')}
          testID={`photo-grid-${item.id}`}
        />
      ))}
    </View>
  );
}
