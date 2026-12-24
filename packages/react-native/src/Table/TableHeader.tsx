// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableHeader — the column-heading section of a children-mode Table (core TableHeader).
 * @input children (TableRow rows); id/isHidden
 * @output a View (role rowgroup) that tells its rows they are header rows and gives each its position; the section is painted on the surface colour
 * @position inside Table, beside TableHeader / TableBody / TableFooter; data-mode Tables draw it themselves
 * RN/system control: none fits (React Native has no table elements); a View.
 * Composition: TableSectionContext ('header') and PositionContext (withPositions) reach the rows.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren, withPositions} from '../internal/composition';
import {TableSectionContext} from './internal/context';
import type {TableHeaderCoreProps} from './TableHeader.contract';
import {useTableHeaderStyles} from './TableHeader.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type TableHeaderProps = TableHeaderCoreProps & RNBaseProps;

export function TableHeader({
  children,
  ...base
}: TableHeaderProps): React.JSX.Element {
  useInspectable('TableHeader', base);
  const s = useTableHeaderStyles();
  const baseProps = baseTargetProps(base);
  checkSlotChildren('TableHeader', 'children', children, ['TableRow']);
  return (
    <TableSectionContext.Provider value="header">
      <View
        {...baseProps}
        role="rowgroup"
        style={[s.section, s.headerSection, baseProps.style]}>
        {withPositions(children)}
      </View>
    </TableSectionContext.Provider>
  );
}
TableHeader.astryxPart = 'TableHeader';
