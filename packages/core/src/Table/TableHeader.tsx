// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';
import {TableStickyHeaderContext} from './TableStickyHeaderContext';
import {colorVars} from '../theme/tokens.stylex';
import {stickyEdgeStyles} from '../privateAttributes/scrollHost.stylex';
import type React from 'react';
import type {ReactNode} from 'react';
import {use} from 'react';
import * as stylex from '@stylexjs/stylex';
import {TableStickySectionsContext} from './TableStickySectionsContext';
import type {BaseProps} from '../BaseProps';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';

export interface TableHeaderProps extends BaseProps<HTMLTableSectionElement> {
  ref?: React.Ref<HTMLTableSectionElement>;
  children: ReactNode;
}

// With useTableStickySections every header row sticks as one Header section,
// on top of the body rows and pinned body cells, on a solid surface: the
// sticky background pinned columns use, else the card color. A theme
// restyles it with `backgroundColor` on `table-header`; the header row and
// its cells, pinned ones included, take the same color (TableRow,
// TableHeaderCell).
const stickyHeaderStyles = stylex.create({
  section: {
    position: 'sticky',
    zIndex: 3,
    backgroundColor: {
      default: `var(--table-sticky-background, ${colorVars['--color-background-card']})`,
      '@media (forced-colors: active)': 'Canvas',
    },
  },
});

export function TableHeader({
  ref,
  children,
  xstyle,
  className,
  style,
  ...rest
}: TableHeaderProps) {
  const sticky = use(TableStickySectionsContext);
  return (
    <thead
      ref={ref}
      {...mergeProps(
        themeProps('table-header'),
        stylex.props(
          sticky?.isHeaderSticky === true && stickyHeaderStyles.section,
          sticky?.isHeaderSticky === true &&
            stickyEdgeStyles.top(
              `${sticky.headerOffset}px`,
              `calc(${sticky.headerOffset}px - var(--container-padding-block-start, 0px))`,
            ),
          xstyle,
        ),
        className,
        style,
      )}
      {...rest}>
      <TableStickyHeaderContext value={sticky?.isHeaderSticky === true}>
        {children}
      </TableStickyHeaderContext>
    </thead>
  );
}
TableHeader.displayName = 'TableHeader';
