// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ListRowFrame — one row's frame with the hairline above it, inset as UIKit's `separatorInset` (library addition;
 * core List draws full-width dividers only). List's rows use it; a virtualized list that draws its own rows
 * (SectionList/FlatList frames) wraps each Item in it to get the same separator.
 * @input hasSeparator (draw the hairline above this row: every row but a run's first), separatorInset, density (the
 *   row's Item density: its inline padding places a `content` hairline; default `balanced`, Item's own default), children
 * @output a View: the hairline (theme border colour, `size.borderWidth`), then the row; a static Item row inside reads
 *   as one screen-reader stop, as a ListItem's (RowElementContext). `full` runs it across the row;
 *   `text` starts it at the row's text — after the Item's inline padding and any start slot or ItemGlyph, as the Item
 *   reports through ItemTextInsetContext — and runs it to the trailing edge, with a logical `marginStart` so it
 *   mirrors in RTL; `content` runs it between the row's content edges, inset by the density's inline padding token at
 *   both ends (from a leading glyph's edge to a trailing chevron's), symmetric so it is the same in RTL, and known
 *   without a report, so a row that is not an Item gets it too; `none` draws no hairline.
 * @position inside a List (ListItem) or a grouped container of the app's own; around exactly one Item row.
 * RN/system control: none — React Native has no table separator outside a native list view; a View from tokens.
 */
import React from 'react';
import {View} from 'react-native';
import type {ItemDensity} from '../Item/Item.styles';
import {RowElementContext} from '../Item/internal/rowElement';
import {useRowSeparator, type ListSeparatorInset} from './internal/separator';

export type {ListSeparatorInset};

export interface ListRowFrameProps {
  /** Draw the hairline above this row (false for the first row of a run). */
  hasSeparator: boolean;
  /** Where the hairline starts; default `full`. */
  separatorInset?: ListSeparatorInset;
  /** The row's Item density; its inline padding is a `content` hairline's inset at both ends. Default `balanced`. */
  density?: ItemDensity;
  children: React.ReactNode;
}

export function ListRowFrame({
  hasSeparator,
  separatorInset = 'full',
  density = 'balanced',
  children,
}: ListRowFrameProps): React.JSX.Element {
  const row = useRowSeparator(hasSeparator, separatorInset, density);
  return (
    <View>
      {row.separator}
      {row.wrap(
        <RowElementContext.Provider value>
          {children}
        </RowElementContext.Provider>,
      )}
    </View>
  );
}
