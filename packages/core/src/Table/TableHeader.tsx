// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';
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
// on top of the body rows and pinned body cells. Its cells blur what passes
// under them (TableHeaderCell): WebKit draws no backdrop filter on a table
// section. A padding host's block bleed moves the edge back to the
// scroller's own top.
const stickyHeaderStyles = stylex.create({
  section: {
    position: 'sticky',
    zIndex: 3,
  },
  offset: (offset: number) => ({
    top: `calc(${offset}px - var(--_container-bleed-block-start, 0px))`,
  }),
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
            stickyHeaderStyles.offset(sticky.headerOffset),
          xstyle,
        ),
        className,
        style,
      )}
      {...rest}>
      {children}
    </thead>
  );
}
TableHeader.displayName = 'TableHeader';
