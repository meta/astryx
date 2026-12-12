// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/List/List.doc.mjs) with this library's additions (./List.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   animatedLayout (type "AnimatedLayout" has no portable definition yet)
//   reorderable (type "Reorderable" has no portable definition yet)
//   listStyle (web styling input)
//   start (applies only with listStyle='decimal', which upstream's contract reader leaves web-only)
//   xstyle (web styling input)
// diverges from upstream:
//   density (Core 0.7.17 has compact, balanced and spacious; 'table' gives every row Item's table density (iOS cell inset and scaled minimum height))
//   itemHeight (Core has no data mode; exact row heights (one number, or one per item) let the recycling engine place rows with no measuring)
//   itemType (Core has no data mode; row kinds keep each kind of row in its own recycled views)
// library additions (core does not document them; offered on iOS and Android): itemHeight, itemType
// type overrides:
//   density (doc type replaced by `'compact' | 'balanced' | 'spacious' | 'table'`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   ListItemHeight (src/List/internal/itemSizing)
//   ListItemType (src/List/internal/itemSizing)
// forwarded handle: ListHandle (the List's own scroller in data mode: scrollToOffset, scrollToIndex, scrollToEnd)
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {ListItemHeight, ListItemType} from '../List/internal/itemSizing';

/** List core contract: shared by iOS and Android. */
export interface ListCoreProps extends AstryxSharedBaseProps {
  /** List items (ListItem components). */
  children?: React.ReactNode;
  /** Spacing density for items. Under a finger, an interactive row's hit target reaches 44px where its neighbors leave room, with no change to how rows look or lay out. */
  density?: 'compact' | 'balanced' | 'spacious' | 'table';
  /** Show dividers between items. */
  hasDividers?: boolean;
  /** Where each row's text, dividers, and hover and selection backgrounds sit, relative to the list's edges and the container around it. 'padded' keeps text inside each row's padding, so it starts a little in from a heading above the list and backgrounds have room around it. 'flush' drops the rows' side padding: text starts on the heading's line, and dividers and backgrounds stop at the row's content, with no room beyond it on either side. It works anywhere and suits static rows. 'outset' puts text on the heading's line and reaches dividers and backgrounds a little past it into the container's padding; it suits interactive rows in a container. 'bleed' puts text on the heading's line and reaches dividers and backgrounds to the container's edges, like Table rows in a Card. Rows are square, except that when the list is the first or last child of a rounded Card or Dialog that holds no other Table or bleeding List deeper inside, its first row (when it has no header) or last row takes the container's corner, less the container padding above or below it. A row's first content is what lines up with the heading: its marker, icon, or avatar when it has one, otherwise its label. 'outset' and 'bleed' reach into the padding of the nearest container that shares its padding: a Card, Section, Dialog, or BottomSheet, or a transparent container such as a Layout region with explicit padding or a padded ScrollableArea. Place the List directly in that container's padding: padding that Stack, Center, or your own styles add in between is not counted. Drawers and the automatic padding of LayoutContent and LayoutPanel aren't supported yet. With no such container, including in a Popover, they look like 'padded'. In a container with less padding than the rows' own, text starts a little after the heading's line. A theme's inline padding on `item` replaces the row padding of every value, including the zero padding of flush. */
  edge?: 'padded' | 'flush' | 'outset' | 'bleed';
  /** Deprecated: use edge="outset", which this sets. Still works; edge wins when both are set. `astryx upgrade` rewrites existing usage. */
  edgeCompensation?: 'inline';
  /** Header content, associated with the list via aria-labelledby. */
  header?: React.ReactNode;
  /** Row heights with no measuring: one number for every row, or a function that gives each item's row its exact height. A result that is not a finite number of at least 0 measures that row instead. Unset: rows are measured. Applies while the List is its own scroller. */
  itemHeight?: ListItemHeight;
  /** The kind of row an item draws: a row reuses views only from rows of the same kind (a header row never becomes a photo row). Unset: one kind. Applies while the List is its own scroller. */
  itemType?: ListItemType;
}

export const LIST_CONTRACT: ContractData = {
  name: 'List',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: false},
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious', 'table'],
      default: 'balanced',
    },
    hasDividers: {kind: 'boolean', required: false, default: false},
    edge: {
      kind: 'enum',
      required: false,
      values: ['padded', 'flush', 'outset', 'bleed'],
      default: 'padded',
    },
    edgeCompensation: {kind: 'enum', required: false, values: ['inline']},
    header: {kind: 'content', required: false},
    itemHeight: {kind: 'named', required: false},
    itemType: {kind: 'named', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['animatedLayout', 'reorderable', 'listStyle', 'start', 'xstyle'],
  divergesFromUpstream: ['density', 'itemHeight', 'itemType'],
  typeOverrides: ['density'],
};
