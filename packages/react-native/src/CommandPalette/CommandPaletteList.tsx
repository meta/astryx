// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteList — the scrollable results container (core CommandPaletteList).
 * @input children (items, groups, an empty state), label; id/isHidden
 * @output React Native `FlatList` over the children, one windowed row per child, when the list is its own vertical
 *   scroller; a View with the children in flow inside an owner's vertical ScrollView (B14 RowList's rule: a nested
 *   same-orientation FlatList cannot window and React Native warns against it). Role list, named by `label`
 * @position inside CommandPalette (the palette renders one with its results) or standalone. Inside a palette it is a
 *   list only while selectable results exist; otherwise it holds the empty state as plain content (core)
 * RN/system control: React Native `FlatList` (virtualized); no system list view is in RN core. Taps on rows are kept
 *   while the on-screen keyboard is up (`keyboardShouldPersistTaps="handled"`), so the first tap selects instead of
 *   only closing the keyboard. React Native has no listbox/option roles: the container is a list, rows are buttons.
 */
import React from 'react';
import {FlatList, type ListRenderItemInfo, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useIsInVerticalScroller} from '../List/internal/RowList';
import {
  COMMAND_PALETTE_LIST_CONTRACT,
  type CommandPaletteListCoreProps,
} from './CommandPaletteList.contract';
import {useCommandPaletteListStyles} from './CommandPaletteList.styles';
import {useCommandPalette} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CommandPaletteListProps = CommandPaletteListCoreProps & RNBaseProps;

const DEFAULT_LABEL = String(
  COMMAND_PALETTE_LIST_CONTRACT.core.label?.default ?? '',
);

function keyOf(row: React.ReactNode, index: number): string {
  return React.isValidElement(row) && row.key !== null
    ? String(row.key)
    : String(index);
}

export function CommandPaletteList({
  children,
  label = DEFAULT_LABEL,
  id,
  isHidden,
}: CommandPaletteListProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('CommandPaletteList', inspectBase);
  const s = useCommandPaletteListStyles();
  const palette = useCommandPalette();
  const inFlow = useIsInVerticalScroller();
  const rows = React.Children.toArray(children);
  const isList = palette === null || palette.hasResults;
  const base = baseTargetProps(inspectBase);
  const a11y = isList
    ? {role: 'list' as const, accessibilityLabel: label}
    : null;

  if (inFlow) {
    return (
      <View {...base} {...a11y} style={[s.root, s.content, base.style]}>
        {rows}
      </View>
    );
  }
  return (
    <FlatList
      {...base}
      {...a11y}
      data={rows}
      keyExtractor={keyOf}
      renderItem={({item}: ListRenderItemInfo<React.ReactNode>) => <>{item}</>}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.content}
      style={[s.root, base.style]}
    />
  );
}
CommandPaletteList.astryxPart = 'CommandPaletteList';
