// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';
import {colorVars} from '../theme/tokens.stylex';
import {scrollHostMarker} from '../Layout/scrollHost.stylex';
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
// on top of the body rows and pinned body cells. The section is translucent
// and blurs what passes under it as one band, so it matches any surface;
// forced colors and reduced transparency get a solid one.
const stickyHeaderStyles = stylex.create({
  section: {
    position: 'sticky',
    zIndex: 3,
    backgroundColor: {
      default: 'transparent',
      '@media (prefers-reduced-transparency: reduce)': `var(--table-sticky-background, ${colorVars['--color-background-card']})`,
      '@media (forced-colors: active)': 'Canvas',
    },
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
  },
  // Inside a padded host that scrolls itself, the header sticks inside the
  // host's padding, so the section moves back by that padding to the host's edge.
  offset: (offset: string, bledOffset: string) => ({
    top: {
      default: offset,
      [stylex.when.ancestor('[data-astryx-scroll-host]', scrollHostMarker)]:
        bledOffset,
    },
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
            stickyHeaderStyles.offset(
              `${sticky.headerOffset}px`,
              `calc(${sticky.headerOffset}px - var(--container-padding-block-start, 0px))`,
            ),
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
