// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableFooter — the summary section of a children-mode Table (core TableFooter).
 * @input children (TableRow rows); id/isHidden
 * @output a View (role rowgroup) that tells its rows they are footer rows and gives each its position (core draws no rule above
 *   the footer, so `footerDivider` is empty)
 * @position inside Table, beside TableHeader / TableBody / TableFooter; data-mode Tables draw it themselves
 * RN/system control: none fits (React Native has no table elements); a View.
 * Composition: TableSectionContext ('footer') and PositionContext (withPositions) reach the rows.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren, withPositions} from '../internal/composition';
import {TableSectionContext, useTableContext} from './internal/context';
import type {TableFooterCoreProps} from './TableFooter.contract';
import {useTableFooterStyles} from './TableFooter.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type TableFooterProps = TableFooterCoreProps & RNBaseProps;

export function TableFooter({
  children,
  ...base
}: TableFooterProps): React.JSX.Element {
  useInspectable('TableFooter', base);
  const s = useTableFooterStyles();
  const table = useTableContext();
  const baseProps = baseTargetProps(base);
  checkSlotChildren('TableFooter', 'children', children, ['TableRow']);
  return (
    <TableSectionContext.Provider value="footer">
      <View
        {...baseProps}
        role="rowgroup"
        style={[
          s.section,
          table.dividers === 'none' ? null : s.footerDivider,
          baseProps.style,
        ]}>
        {withPositions(children)}
      </View>
    </TableSectionContext.Provider>
  );
}
TableFooter.astryxPart = 'TableFooter';
