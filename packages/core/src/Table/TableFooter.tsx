// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';
import {stickyEdgeStyles} from '../privateAttributes/scrollHost.stylex';
import type React from 'react';
import type {ReactNode} from 'react';
import {use} from 'react';
import * as stylex from '@stylexjs/stylex';
import {borderVars, colorVars} from '../theme/tokens.stylex';
import {TableStickySectionsContext} from './TableStickySectionsContext';
import type {BaseProps} from '../BaseProps';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';

export interface TableFooterProps extends BaseProps<HTMLTableSectionElement> {
  ref?: React.Ref<HTMLTableSectionElement>;
  children: ReactNode;
}

// With useTableStickySections and isFooterSticky the footer sticks to the
// block-end edge, above the body rows, on a solid surface: the sticky
// background pinned columns use, else the card color. A theme restyles it
// with `backgroundColor` on `table-footer`. Its top divider is a line in its
// own background, since a collapsed border stays behind with the grid.
const stickyFooterStyles = stylex.create({
  section: {
    position: 'sticky',
    zIndex: 2,
    backgroundColor: {
      default: `var(--table-sticky-background, ${colorVars['--color-background-card']})`,
      '@media (forced-colors: active)': 'Canvas',
    },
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
  const sticky = use(TableStickySectionsContext);
  return (
    <tfoot
      ref={ref}
      {...mergeProps(
        themeProps('table-footer'),
        stylex.props(
          sticky?.isFooterSticky === true && stickyFooterStyles.section,
          sticky?.isFooterSticky === true &&
            stickyEdgeStyles.bottom(
              `${sticky.footerOffset}px`,
              `calc(${sticky.footerOffset}px - var(--container-padding-block-end, 0px))`,
            ),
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
