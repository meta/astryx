// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';
import type React from 'react';
import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';

export interface TableHeaderProps extends BaseProps<HTMLTableSectionElement> {
  ref?: React.Ref<HTMLTableSectionElement>;
  children: ReactNode;
}

// Every header row sticks as one Header section to the nearest scroll
// container, on top of the body rows and pinned body cells.
const stickyHeaderStyles = stylex.create({
  section: {
    position: 'sticky',
    top: 0,
    zIndex: 3,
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
  return (
    <thead
      ref={ref}
      {...mergeProps(
        themeProps('table-header'),
        stylex.props(stickyHeaderStyles.section, xstyle),
        className,
        style,
      )}
      {...rest}>
      {children}
    </thead>
  );
}
TableHeader.displayName = 'TableHeader';
