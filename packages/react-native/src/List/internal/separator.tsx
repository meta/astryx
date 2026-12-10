// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/List/internal/separator.tsx
 * @input Whether a row has a separator above it, where it starts (`full`, `text`, `content`, `none`) and the row's
 *   density (its inline padding places a `content` separator)
 * @output useRowSeparator: the hairline View and the ItemTextInsetContext provider the row's Item reports to
 * @position Private to the List group: ListItem (inside a List) and ListRowFrame (public, for virtualized rows).
 */
import React from 'react';
import {View} from 'react-native';
import {ItemTextInsetContext} from '../../internal/itemTextInset';
import {useItemStyles, type ItemDensity} from '../../Item/Item.styles';
import {useListStyles} from '../List.styles';

/**
 * Where a row's separator runs: across the row (`full`), from the row's text to its trailing content margin (`text`: the
 * density's inline padding before the trailing edge, iOS's layout margin, as Settings' rows stop short of the card), between the
 * row's content edges — its inline padding at both ends (`content`) —, per row (`auto`), or no separator (`none`).
 * `auto` — rows with a leading icon/glyph use iOS's text→trailing-margin separator; rows without
 * one get a symmetric inset at the text margin (a deliberate departure from iOS for icon-less rows). Under `auto` a
 * ListItem draws the line at its own bottom, as UIKit (the upper row of a boundary decides); ListRowFrame keeps its line
 * above its row.
 */
export type ListSeparatorInset = 'full' | 'text' | 'content' | 'auto' | 'none';

/**
 * The separator above a row and the provider its Item reports its text inset to (ListItem and ListRowFrame).
 * `text`: until the Item reports (its layout effect, before paint; a measured start slot after its first layout), the
 * separator starts at the row's edge. `auto`: per row, `text` when the reported inset is past the padding (a leading slot
 * or glyph), else `content`'s symmetric inset (also until the report). `content`: inset by the density's inline padding token at both ends, known
 * without a report, so it holds for any row content (an Item or an app's own row view) from the first frame; a
 * symmetric `marginHorizontal`, so it is the same in LTR and RTL.
 */
export function useRowSeparator(
  hasSeparator: boolean,
  separatorInset: ListSeparatorInset,
  density: ItemDensity = 'balanced',
  separatorColor: 'auto' | 'border' = 'auto',
): {
  separator: React.ReactNode;
  wrap: (row: React.ReactNode) => React.ReactNode;
} {
  const s = useListStyles();
  const item = useItemStyles();
  const [inset, setInset] = React.useState(0);
  const followsText =
    hasSeparator && (separatorInset === 'text' || separatorInset === 'auto');
  const report = React.useCallback(
    (value: number) =>
      setInset(current => (current === value ? current : value)),
    [],
  );
  const padding = Number(item.density[density].paddingHorizontal ?? 0);
  // `auto`: the row's reported text inset past its padding means a leading slot or glyph (text → trailing, as `text`);
  // none (or no report yet) is the symmetric text-margin inset (as `content`).
  const autoLeading = separatorInset === 'auto' && inset > padding + 0.5;
  const symmetric =
    separatorInset === 'content' || (separatorInset === 'auto' && !autoLeading);
  const startsAtText = separatorInset === 'text' || autoLeading;
  const separator =
    hasSeparator && separatorInset !== 'none' ? (
      <View
        style={[
          s.divider,
          separatorColor === 'border' && s.dividerBorder,
          startsAtText && {marginStart: inset, marginEnd: padding},
          symmetric && {marginHorizontal: padding},
        ]}
      />
    ) : null;
  const wrap = (row: React.ReactNode) =>
    followsText ? (
      <ItemTextInsetContext.Provider value={report}>
        {row}
      </ItemTextInsetContext.Provider>
    ) : (
      row
    );
  return {separator, wrap};
}
