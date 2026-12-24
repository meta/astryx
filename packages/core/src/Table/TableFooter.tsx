// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';
import type React from 'react';
import type {ReactNode} from 'react';
import {use} from 'react';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';
import {TableContext} from './TableContext';
import type {BaseProps} from '../BaseProps';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';

export interface TableFooterProps extends BaseProps<HTMLTableSectionElement> {
  ref?: React.Ref<HTMLTableSectionElement>;
  children: ReactNode;
}

// With a scroll container the footer sticks to its block-end edge, on an
// opaque surface above the body rows.
const stickyFooterStyles = stylex.create({
  section: {
    position: 'sticky',
    bottom: 0,
    zIndex: 2,
    backgroundColor: `var(--table-sticky-background, ${colorVars['--color-background-card']})`,
  },
});

export function TableFooter({
  ref,
  children,
  xstyle,
  className,
  style,
  ...rest
}: TableFooterProps) {
  return (
    <tfoot
      ref={ref}
      {...mergeProps(
        themeProps('table-footer'),
        stylex.props(
          use(TableContext)?.scrollContainer != null &&
            stickyFooterStyles.section,
          xstyle,
        ),
        className,
        style,
      )}
      {...rest}>
      {children}
    </tfoot>
  );
}
TableFooter.displayName = 'TableFooter';
