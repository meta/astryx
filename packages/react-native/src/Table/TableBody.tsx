// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableBody — the data section of a children-mode Table (core TableBody).
 * @input children (TableRow rows); id/isHidden
 * @output a View (role rowgroup) that tells its rows they are body rows and gives each its position; body rows stripe and hover
 * @position inside Table, beside TableHeader / TableBody / TableFooter; data-mode Tables draw it themselves
 * RN/system control: none fits (React Native has no table elements); a View.
 * Composition: TableSectionContext ('body') and PositionContext (withPositions) reach the rows.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren, withPositions} from '../internal/composition';
import {TableSectionContext} from './internal/context';
import type {TableBodyCoreProps} from './TableBody.contract';
import {useTableBodyStyles} from './TableBody.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type TableBodyProps = TableBodyCoreProps & RNBaseProps;

export function TableBody({
  children,
  ...base
}: TableBodyProps): React.JSX.Element {
  useInspectable('TableBody', base);
  const s = useTableBodyStyles();
  const baseProps = baseTargetProps(base);
  checkSlotChildren('TableBody', 'children', children, ['TableRow']);
  return (
    <TableSectionContext.Provider value="body">
      <View {...baseProps} role="rowgroup" style={[s.section, baseProps.style]}>
        {withPositions(children)}
      </View>
    </TableSectionContext.Provider>
  );
}
TableBody.astryxPart = 'TableBody';
