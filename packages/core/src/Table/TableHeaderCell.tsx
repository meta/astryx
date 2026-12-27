// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableHeaderCell.tsx
 * @input React, StyleX, TableContext, theme tokens, useTableCellStyles
 * @output Exports TableHeaderCell component, TableHeaderCellProps
 * @position Sub-component; used inside Table for header cells
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Table/Table.doc.mjs
 * - /packages/core/src/Table/index.ts
 * - /packages/cli/assets/templates/blocks/components/Table/ (showcase blocks)
 */

import {use, useRef, type ReactNode} from 'react';
import {TableStickySectionsContext} from './TableStickySectionsContext';
import type {BaseProps} from '../BaseProps';
import * as stylex from '@stylexjs/stylex';
import {
  colorVars,
  spacingVars,
  fontWeightVars,
  typeScaleVars,
  borderVars,
} from '../theme/tokens.stylex';
import type {StyleXStyles} from '../theme/types';
import type {TableContextActions} from './types';
import {
  headerOverflowStyles,
  overflowStyles,
  containerEdgeStyles,
  cutHeadingStyles,
} from './table.stylex';
import {useTableContext, mergeXStyle} from './useTableCellStyles';
import {
  hasTableContextActions,
  wrapInTableContextMenu,
} from './tableContextMenu';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {composeEventHandlers} from '../utils/composeEventHandlers';
import {useCutTextOnKeyboardFocus} from '../Text/cutTextOnKeyboardFocus';
import {cutTextDirection, truncatedTextStyles} from '../utils/textDirection';

/** Props for TableHeaderCell — `<th>` wrapper with context-aware styling */
export interface TableHeaderCellProps extends BaseProps<HTMLTableCellElement> {
  /** Ref forwarded to the root element */
  ref?: React.Ref<HTMLTableCellElement>;
  /** Specifies which cells this header relates to. */
  scope?: 'col' | 'row' | 'colgroup' | 'rowgroup';
  children?: ReactNode;
  /**
   * StyleX styles for layout customization (margins, positioning, sizing).
   * Must be a `stylex.create()` value — not an inline style object.
   */
  xstyle?: StyleXStyles | StyleXStyles[];
  /**
   * Right-click actions rendered as a context menu around the cell content.
   * The cell owns the wrapper so it controls how the menu interacts with its
   * padding / content. Empty or undefined renders no menu.
   */
  contextMenuActions?: TableContextActions;
}

// The end padding is also the room header content may grow into before its
// label wraps or truncates (BaseTable, sort plugin). The last column takes the
// container edge inset.
const densityStyles = stylex.create({
  compact: {
    paddingBlock: spacingVars['--spacing-1'],
    '--_table-header-inline': spacingVars['--spacing-2'],
    paddingInline: 'var(--_table-header-inline)',
    '--_table-header-end-room':
      'var(--_table-edge-inline-end, var(--_table-header-inline))',
    fontSize: typeScaleVars['--text-label-size'],
    lineHeight: typeScaleVars['--text-label-leading'],
    boxSizing: 'border-box',
  },
  balanced: {
    paddingBlock: spacingVars['--spacing-2'],
    '--_table-header-inline': spacingVars['--spacing-3'],
    paddingInline: 'var(--_table-header-inline)',
    '--_table-header-end-room':
      'var(--_table-edge-inline-end, var(--_table-header-inline))',
    fontSize: typeScaleVars['--text-label-size'],
    lineHeight: typeScaleVars['--text-label-leading'],
    boxSizing: 'border-box',
  },
  spacious: {
    paddingBlock: spacingVars['--spacing-3'],
    '--_table-header-inline': spacingVars['--spacing-4'],
    paddingInline: 'var(--_table-header-inline)',
    '--_table-header-end-room':
      'var(--_table-edge-inline-end, var(--_table-header-inline))',
    fontSize: typeScaleVars['--text-label-size'],
    lineHeight: typeScaleVars['--text-label-leading'],
    boxSizing: 'border-box',
  },
});

const headerStyles = stylex.create({
  cell: {
    fontWeight: fontWeightVars['--font-weight-semibold'],
    color: colorVars['--color-text-secondary'],
    textAlign: 'start',
  },
});

const headerDividerStyles = stylex.create({
  cell: {
    // For a pinned header cell's own divider to match (plugins/stickyColumns).
    '--_table-row-divider-width': borderVars['--border-width'],
    borderBottomWidth: borderVars['--border-width'],
    borderBottomStyle: 'solid',
    borderBottomColor: colorVars['--color-border'],
  },
});

// With a sticky Header section (TableHeader), each cell is translucent and
// blurs what passes under it, so it matches any surface; forced colors and
// reduced transparency get a solid one. Under collapsed borders a stuck
// cell's border stays behind with the grid, so an inset shadow on the cell
// draws the divider. The border keeps its width, so the layout does not move.
// A pinned cell draws no second divider.
const stickyHeaderStyles = stylex.create({
  cell: {
    backgroundColor: {
      default: 'transparent',
      '@media (prefers-reduced-transparency: reduce)': `var(--table-sticky-background, ${colorVars['--color-background-card']})`,
      '@media (forced-colors: active)': 'Canvas',
    },
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    boxShadow: `inset 0 calc(-1 * ${borderVars['--border-width']}) 0 ${colorVars['--color-border']}`,
    borderBottomColor: 'transparent',
    '--_table-row-divider-width': '0px',
  },
});

const headerTriggerStyles = stylex.create({
  unpositioned: {
    position: 'static',
  },
});

// Holds the context menu's cursor anchor in place of its unpositioned
// trigger, so the menu still scrolls with the table. A plugin's own position,
// such as a sticky column, wins.
const headerMenuCellStyles = stylex.create({
  cell: {
    position: 'relative',
  },
});

const dividerColumnStyles = stylex.create({
  cell: {
    borderInlineEndWidth: {
      default: borderVars['--border-width'],
      ':last-child': '0',
    },
    // A pinned cell draws this divider itself (useTableStickyColumns).
    '--_table-column-divider-width': {
      default: borderVars['--border-width'],
      ':last-child': '0px',
    },
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: colorVars['--color-border'],
  },
});

/**
 * TableHeaderCell — a `<th>` wrapper for header cells.
 *
 * When used inside `<Table>`, inherits styling from the table context
 * (density padding, header font weight/color, divider borders).
 * When used standalone, renders a plain `<th>`.
 *
 * Accepts `xstyle` for plugin-provided styles that merge on top.
 *
 * @example
 * ```
 * <thead>
 *   <tr>
 *     <TableHeaderCell>Name</TableHeaderCell>
 *     <TableHeaderCell>Age</TableHeaderCell>
 *   </tr>
 * </thead>
 * ```
 */
export function TableHeaderCell({
  children,
  xstyle,
  ref,
  className: incomingClassName,
  style: incomingStyle,
  contextMenuActions,
  ...props
}: TableHeaderCellProps) {
  const ctx = useTableContext();
  const isHeaderSticky =
    use(TableStickySectionsContext)?.isHeaderSticky === true;

  // Only a truncating heading can be cut. Keyboard focus inside the cell (a
  // sortable header's sort control) then shows it in full in a tooltip.
  const truncates = ctx?.textOverflow === 'truncate';
  const cellRef = useRef<HTMLTableCellElement | null>(null);
  const mergedRef = useMergedRefs(ref, cellRef);
  const cutHeading = useCutTextOnKeyboardFocus({
    anchorRef: cellRef,
    isEnabled: truncates,
  });

  // Header cells always get the bottom divider (separates header from body).
  // When used standalone (no table context) the cell renders plain, with no
  // density/divider styles.
  const hasContextMenu = hasTableContextActions(contextMenuActions);
  const cellStyles: StyleXStyles[] = [];
  if (ctx) {
    cellStyles.push(
      headerStyles.cell,
      densityStyles[ctx.density],
      headerDividerStyles.cell,
      truncates ? overflowStyles.cell : headerOverflowStyles.cell,
      containerEdgeStyles[ctx.density],
    );
    // Column dividers come from the shared builder (column axis only).
    if (ctx.dividers === 'columns' || ctx.dividers === 'grid') {
      cellStyles.push(dividerColumnStyles.cell);
    }
    if (hasContextMenu) {
      cellStyles.push(headerMenuCellStyles.cell);
    }
    if (isHeaderSticky) {
      cellStyles.push(stickyHeaderStyles.cell);
    }
  }

  // The cell owns the context-menu wrapper so it controls how the menu
  // interacts with its padding / content. No-op when no actions. Inside a
  // Table the wrapper stays unpositioned, so a header plugin's overlay, such
  // as a resize boundary, positions against the cell and sits on its edge.
  const cutDirection = truncates ? cutTextDirection(children).dir : undefined;
  const heading =
    cutDirection == null ? (
      children
    ) : (
      <span
        dir={cutDirection}
        {...stylex.props(
          cutHeadingStyles.label,
          truncatedTextStyles.pageAlign,
        )}>
        {children}
      </span>
    );
  const content = wrapInTableContextMenu(
    heading,
    contextMenuActions,
    ctx && hasContextMenu ? headerTriggerStyles.unpositioned : undefined,
  );

  return (
    <th
      ref={mergedRef}
      {...props}
      {...mergeProps(
        themeProps('table-header-cell', {density: ctx?.density}),
        stylex.props(...mergeXStyle(cellStyles, xstyle)),
        incomingClassName,
        incomingStyle,
      )}
      onFocus={composeEventHandlers(props.onFocus, cutHeading.onFocus)}
      onBlur={composeEventHandlers(props.onBlur, cutHeading.onBlur)}
      onPointerDown={composeEventHandlers(
        props.onPointerDown,
        cutHeading.onPointerDown,
      )}>
      {content}
      {cutHeading.tooltip}
    </th>
  );
}

TableHeaderCell.displayName = 'TableHeaderCell';
