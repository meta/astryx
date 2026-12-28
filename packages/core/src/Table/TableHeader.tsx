// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';
import {TableStickyHeaderContext} from './TableStickyHeaderContext';
import type React from 'react';
import type {ReactNode} from 'react';
import {use} from 'react';
import * as stylex from '@stylexjs/stylex';
import {TableStickySectionsContext} from './TableStickySectionsContext';
import type {BaseProps} from '../BaseProps';
import {mergeProps} from '../utils/mergeProps';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {themeProps} from '../utils/themeProps';

export interface TableHeaderProps extends BaseProps<HTMLTableSectionElement> {
  ref?: React.Ref<HTMLTableSectionElement>;
  children: ReactNode;
}

export function TableHeader({
  ref,
  children,
  xstyle,
  className,
  style,
  ...rest
}: TableHeaderProps) {
  const sticky = use(TableStickySectionsContext);
  // A stuck section's size keeps the body rows' scroll margins clear of it.
  const mergedRef = useMergedRefs(ref, sticky?.headerRef ?? undefined);
  return (
    <thead
      ref={mergedRef}
      {...mergeProps(
        themeProps('table-header'),
        stylex.props(
          // `sticky` brings the stuck section's styles.
          sticky?.header,
          xstyle,
        ),
        className,
        style,
      )}
      {...rest}>
      <TableStickyHeaderContext value={sticky?.headerParts ?? null}>
        {children}
      </TableStickyHeaderContext>
    </thead>
  );
}
TableHeader.displayName = 'TableHeader';
