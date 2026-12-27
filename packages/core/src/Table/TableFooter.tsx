// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';
import {scrollHostMarker} from '../Layout/scrollHost.stylex';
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
// block-end edge, above the body rows, translucent and blurring what passes
// under it (solid under forced colors and reduced transparency). Its top
// divider is a line in its own background, since a collapsed border stays
// behind with the grid.
const stickyFooterStyles = stylex.create({
  section: {
    position: 'sticky',
    zIndex: 2,
    backgroundColor: {
      default: 'transparent',
      '@media (prefers-reduced-transparency: reduce)': `var(--table-sticky-background, ${colorVars['--color-background-card']})`,
      '@media (forced-colors: active)': 'Canvas',
    },
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    backgroundImage: `linear-gradient(${colorVars['--color-border']}, ${colorVars['--color-border']})`,
    backgroundSize: `100% ${borderVars['--border-width']}`,
    backgroundRepeat: 'no-repeat',
  },
  // Inside a padded host that scrolls itself, the footer sticks inside the
  // host's padding, so the section moves back by that padding to the host's edge.
  offset: (offset: string, bledOffset: string) => ({
    bottom: {
      default: offset,
      [stylex.when.ancestor('[data-astryx-scroll-host]', scrollHostMarker)]:
        bledOffset,
    },
  }),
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
            stickyFooterStyles.offset(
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
