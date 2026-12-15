// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * GridSpan — makes one Grid item span several columns or rows (core GridSpan).
 * @input columns, rows, children; id/isHidden
 * @output a View; the Grid cell it sits in widens to `columns` tracks (and, with a Grid `rowHeight`, grows to
 *   `rows` tracks)
 * @position a direct item of Grid, or inside a component that is one; outside a Grid it is a plain View
 * RN/system control: none fits (no grid view in React Native); see Grid.
 * Composition: registers its span with the enclosing Grid cell through GridCellContext; never clones.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {textContent} from '../Layout/internal/content';
import {useGridSpanStyles} from './GridSpan.styles';
import type {GridSpanCoreProps} from './GridSpan.contract';
import {GridCellContext} from './internal/cell';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type GridSpanProps = GridSpanCoreProps & RNBaseProps;

export function GridSpan({
  columns,
  rows,
  children,
  ...base
}: GridSpanProps): React.JSX.Element {
  useInspectable('GridSpan', base);
  const s = useGridSpanStyles();
  const cell = React.useContext(GridCellContext);
  const setSpan = cell?.setSpan;
  React.useLayoutEffect(() => {
    if (!setSpan) {
      return undefined;
    }
    setSpan({columns: columns ?? 1, rows: rows ?? 1});
    return () => setSpan(null);
  }, [setSpan, columns, rows]);
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      style={[cell?.stretch === true && s.stretch, baseProps.style]}>
      {textContent(children)}
    </View>
  );
}
GridSpan.astryxPart = 'GridSpan';
