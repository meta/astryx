// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';
import type React from 'react';
import type {ReactNode} from 'react';
import {use} from 'react';
import * as stylex from '@stylexjs/stylex';
import {borderVars, colorVars} from '../theme/tokens.stylex';
import {TableScrollContainerContext} from './TableScrollContainerContext';
import type {BaseProps} from '../BaseProps';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';

export interface TableFooterProps extends BaseProps<HTMLTableSectionElement> {
  ref?: React.Ref<HTMLTableSectionElement>;
  children: ReactNode;
}

// With a scroll container the footer sticks to its block-end edge, on an
// opaque surface above the body rows. Its top divider is a line in its own
// background, since a collapsed border stays behind with the grid.
const stickyFooterStyles = stylex.create({
  section: {
    position: 'sticky',
    bottom: 0,
    zIndex: 2,
    backgroundColor: `var(--table-sticky-background, ${colorVars['--color-background-card']})`,
    backgroundImage: `linear-gradient(${colorVars['--color-border']}, ${colorVars['--color-border']})`,
    backgroundSize: `100% ${borderVars['--border-width']}`,
    backgroundRepeat: 'no-repeat',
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
          use(TableScrollContainerContext) != null &&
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
