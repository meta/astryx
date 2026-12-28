// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Table.tsx
 * @input React, StyleX, BaseTable, the coordinated Table viewport, theme tokens and types
 * @output Exports Table component, TableProps, TableDensity, TableDividers types
 * @position Styled wrapper; the primary table API for consumers
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/Table.doc.mjs (props table, features, usage examples)
 * - /packages/core/src/Table/Table.test.tsx (tests for new/changed behavior)
 * - /packages/core/src/Table/__tests__/TableScroll.a11y.chromium.spec.ts (browser scroll behavior)
 * - /packages/core/src/Table/index.ts (exports if types change)
 * - /apps/storybook/stories/Table.stories.tsx (storybook stories)
 * - /packages/cli/assets/templates/blocks/components/Table/ (showcase blocks)
 */

import {
  use,
  useMemo,
  type CSSProperties,
  type ReactElement,
  type Ref,
} from 'react';
import {TableRuntimeContext, registerTableScrollWrapper} from './tableRuntime';
import {mergeRefs} from '../utils/mergeRefs';
import * as stylex from '@stylexjs/stylex';
import {borderVars, colorVars, focusVars} from '../theme/tokens.stylex';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {BaseTable} from './BaseTable';
import {TableContext} from './TableContext';
import {TableOwnContext} from './TableOwnContext';
import {TableStickySectionsContext} from './TableStickySectionsContext';
import {
  getTableStickyParts,
  type TableStickyCapability,
} from './tableStickyCapability';
import {useBaseTablePlugins} from './useBaseTablePlugins';
import {useScrollableArea} from '../hooks/useScrollableArea';
import {scrollEdgeFadeStyles} from '../hooks/scrollEdgeFade';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import type {
  BaseTableProps,
  TableVerticalAlign,
  TablePlugin,
  TableRenderProps,
} from './types';
import type {StyleXStyles} from '../theme/types';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Table/Table.generated';
import {createSharedContext} from '../utils/sharedContext';
import {
  NOT_BODY_ROW,
  TableRowPlacementContext,
} from './TableRowPlacementContext';

registerEnglishFallback(english);

// =============================================================================
// Table Types
// =============================================================================

/** Row density controlling padding and font size */

export type TableDensity = 'compact' | 'balanced' | 'spacious';

/** Divider style between cells */

export type TableDividers = 'rows' | 'columns' | 'grid' | 'none';

/** How cell text behaves when it exceeds column width; header cells follow the same mode */

export type TableTextOverflow = 'wrap' | 'truncate';

interface TableAppearanceProps<T extends Record<string, unknown>> extends Omit<
  BaseTableProps<T>,
  'plugins' | 'components' | 'virtualization'
> {
  /** Row density. @default 'balanced' */
  density?: TableDensity;
  /** Divider style. @default 'rows' */
  dividers?: TableDividers;
  /** Striped even rows. @default false */
  isStriped?: boolean;
  /** Hover highlight on rows. @default false */
  hasHover?: boolean;
  /**
   * Vertical alignment for body row cells.
   * Controls `vertical-align` on `<td>` elements.
   *
   * @default 'middle'
   *
   * @example
   * ```
   * <Table data={items} columns={columns} verticalAlign="top" />
   * ```
   */
  verticalAlign?: TableVerticalAlign;
  /**
   * How cell text behaves when it exceeds the column width.
   *
   * - `'wrap'` — text wraps and the row grows taller. No content is hidden.
   * - `'truncate'` — text is clipped with an ellipsis. Default-rendered cells
   *   show a tooltip on hover when truncated.
   *
   * Header cells follow the same mode: under `'wrap'` a long heading wraps in
   * a data-driven table, and in children mode its column grows to fit it.
   *
   * @default 'wrap', or 'truncate' when the table is windowed and no column
   *   has a `renderCell` other than the row-number and selection columns, or
   *   when it has a columns virtualization capability
   *
   * @example
   * ```
   * <Table data={logs} columns={columns} textOverflow="wrap" />
   * ```
   */
  textOverflow?: 'wrap' | 'truncate';
  /** Named plugins to extend table behavior */
  plugins?: Record<string, TablePlugin<T>>;
}

/**
 * Props for the styled Table component.
 * Supports both data-driven mode and children mode with TableRow/Cell.
 *
 * @template T - The row data type
 */
export interface TableProps<
  T extends Record<string, unknown>,
> extends TableAppearanceProps<T> {
  /**
   * Windowing opt-in: a rows or columns capability, or a list with at most one
   * of each. Requires data and explicit idKey; invalid combinations fall back
   * with diagnostics.
   */
  virtualization?: BaseTableProps<T>['virtualization'];
  /**
   * Sticky sections opt-in: the capability `useTableSticky` returns. The
   * header, and optionally the footer, stick to the nearest scroll container
   * while the rows scroll, and rows brought into view stay clear of them.
   * Without it the header and footer stay in flow, and no sticky code loads.
   *
   * @example
   * ```
   * const sticky = useTableSticky({isFooterSticky: true, headerOffset: 56});
   * <Table data={items} columns={columns} sticky={sticky} />
   * ```
   */
  sticky?: TableStickyCapability;
  /**
   * Whether the Table keeps its own scroll area for wide columns. By default
   * wide columns scroll inside the Table, and its rows scroll with the page or
   * pane around it. When a Stack, flex or grid layout gives a Table with wide
   * columns less height than its rows need, the Table scrolls its rows; with
   * `sticky`, a Table whose columns fit does too. `false` makes the Table no scroll container on either axis: it adds
   * no scroll area or tab stop, and the page or a scrolling pane around it
   * scrolls its rows and its columns, so a wide Table's sticky header stays
   * stuck to that scroller in every browser. With `false` a rows capability
   * has no viewport of its own, so every row renders.
   * @default true
   */
  isScrollable?: boolean;
}

// =============================================================================
// StyleX Styles (table-level only; cell/row/header styles owned by components)
// =============================================================================

const tableStyles = stylex.create({
  base: {
    fontFamily: 'inherit',
    color: colorVars['--color-text-primary'],
  },
  columnsWidth: {
    width: 'max-content',
  },
});

// The table's direct parent never scrolls: the wrapper is the one viewport.
// Some page hosts give every table's parent `overflow-x: auto` (or the
// `overflow` shorthand) in a rule outside any cascade layer. Such a rule
// beats every class in Astryx's layers, so only an inline style keeps the
// inner box from scrolling. Both axes stay visible: one visible axis beside
// a scrolling one computes to `auto`. If the inner box scrolled, the wrapper
// would lose its overflow state, its named region, and its focus ring.
const CONTENT_STYLE: CSSProperties = {overflow: 'visible'};

const scrollWrapperStyles = stylex.create({
  // A data-mode Table with a valid rows capability scrolls inside its parent's
  // height, whether its rows window or fall back. Where a padding host
  // publishes block bleed to the region (containerBleed), its height adds that
  // padding back, so it ends at the same edge.
  blockViewport: {
    '--_table-bleed-block-start': {
      default: '0px',
      ':first-child': 'var(--_container-bleed-block-start, 0px)',
    },
    '--_table-bleed-block-end': {
      default: '0px',
      ':last-child': 'var(--_container-bleed-block-end, 0px)',
    },
    height:
      'calc(100% + var(--_table-bleed-block-start) + var(--_table-bleed-block-end))',
    minHeight: 0,
  },
  base: {
    overflowX: 'auto',
    WebkitOverflowScrolling: 'touch',
  },
  unscrolled: {
    overflow: 'visible',
  },
  containerBleed: {
    marginInlineStart: 'calc(-1 * var(--container-padding-inline-start, 0px))',
    marginInlineEnd: 'calc(-1 * var(--container-padding-inline-end, 0px))',
    width:
      'calc(100% + var(--container-padding-inline-start, 0px) + var(--container-padding-inline-end, 0px))',
    marginTop: {
      default: null,
      ':first-child': 'calc(-1 * var(--_container-bleed-block-start, 0px))',
    },
    marginBottom: {
      default: null,
      ':last-child': 'calc(-1 * var(--_container-bleed-block-end, 0px))',
    },
    // A padding host publishes block bleed only to its direct first or last
    // child, never through a Stack or wrapper. A nested table therefore keeps
    // the host's block padding and cannot overlap the next sibling. Where the
    // region reaches a block edge, it takes the published corner, so its ring
    // and fills follow the curve. Every other corner is square.
    borderStartStartRadius: {
      default: '0px',
      ':first-child': 'var(--container-corner-start-start, 0px)',
    },
    borderStartEndRadius: {
      default: '0px',
      ':first-child': 'var(--container-corner-start-end, 0px)',
    },
    borderEndStartRadius: {
      default: '0px',
      ':last-child': 'var(--container-corner-end-start, 0px)',
    },
    borderEndEndRadius: {
      default: '0px',
      ':last-child': 'var(--container-corner-end-end, 0px)',
    },
  },
  // The wrapper bleeds to its container's edges, under a Card's border, and
  // the Card clips there, so its keyboard ring sits inside its own box, clear
  // of that border too.
  focusRingInset: {
    outlineOffset: {
      default: null,
      ':focus-visible': `calc(-1 * (${focusVars['--focus-outline-width']} + ${borderVars['--border-width']}))`,
    },
  },
});

function TableScrollWrapper({
  children,
  htmlProps,
  xstyle: pluginStyles,
  beforeTable,
  afterTable,
}: {
  children: React.ReactNode;
  htmlProps?: React.HTMLAttributes<HTMLDivElement> & {
    ref?: React.Ref<HTMLDivElement>;
  };
  xstyle?: StyleXStyles[];
  beforeTable?: React.ReactNode;
  afterTable?: React.ReactNode;
}) {
  const t = useComponentTranslator();
  const tableName = use(TableOwnContext);
  // The focusable scroll region takes the table's own name, so two tables are
  // not two groups both named "Table". It is named the way the table is:
  // `aria-labelledby` wins over `aria-label`, as it does in accessible-name
  // computation; the generic name is the fallback for an unnamed table.
  const labelledBy = tableName?.labelledBy;
  const label =
    labelledBy != null
      ? undefined
      : (tableName?.label ?? t('@astryx.table.label'));
  const runtime = use(TableRuntimeContext);
  const sticky = use(TableStickySectionsContext);
  const isScrollable = tableName?.isScrollable !== false;
  const hasBlockViewport = isScrollable && runtime?.isBlockViewport === true;
  const hasStickySection =
    sticky != null && (sticky.isHeaderSticky || sticky.isFooterSticky);
  // Both axes are requested, and each scrolls only while it overflows; until
  // then the region clips, so a fitting Table keeps all its rows' height and
  // a header sticks to the scroller around it. A wide Table that a layout
  // already shrinks so scrolls its rows instead of cutting them off. With
  // sticky sections the region also takes a floor, so a layout can squeeze a
  // fitting Table too.
  const squeezes = isScrollable && hasStickySection && !hasBlockViewport;
  const {getViewportProps, getContentProps, state} = useScrollableArea({
    axis: isScrollable ? 'both' : 'inline',
    keyboardAccess: {owner: 'content'},
    overscroll: 'contain',
  });
  // The spread below replaces className and style. Merge the plugin's instead.
  const {
    ref,
    className: pluginClassName,
    style: pluginStyle,
    ...restHtmlProps
  } = htmlProps ?? {};
  const wrapperRef = useMemo(
    () => mergeRefs(ref, runtime?.setViewport),
    [ref, runtime?.setViewport],
  );
  if (!isScrollable) {
    // No scroll container on either axis: the scroller around the Table owns
    // both, and the header sticks to it.
    return (
      <div
        {...restHtmlProps}
        data-container-corner=""
        ref={wrapperRef}
        {...mergeProps(
          themeProps('table-scroll-wrapper'),
          stylex.props(
            scrollWrapperStyles.unscrolled,
            scrollWrapperStyles.containerBleed,
            ...(pluginStyles ?? []),
          ),
          pluginClassName,
          pluginStyle,
        )}>
        <div style={CONTENT_STYLE}>
          {beforeTable}
          {children}
          {afterTable}
        </div>
      </div>
    );
  }
  const viewportProps = getViewportProps<HTMLDivElement>({
    role: 'group',
    'aria-label': label,
    // A plugin's explicit name stays authoritative.
    'aria-labelledby':
      restHtmlProps['aria-label'] == null ? labelledBy : undefined,
    ...(state.inline.isScrollable || state.block.isScrollable
      ? {tabIndex: 0}
      : {}),
    // Reads the corner its container publishes (scrollWrapperStyles).
    'data-container-corner': '',
    ...restHtmlProps,
    ref: wrapperRef,
    ...mergeProps(
      themeProps('table-scroll-wrapper'),
      stylex.props(
        scrollWrapperStyles.base,
        scrollWrapperStyles.containerBleed,
        // A tab stop once the table scrolls inline: the shared ring, which a
        // theme restyles through the focus-outline tokens.
        focusOutlineStyles.focusVisible,
        scrollWrapperStyles.focusRingInset,
        hasBlockViewport && scrollWrapperStyles.blockViewport,
        squeezes && sticky.wrapper.squeezable,
        hasStickySection &&
          (hasBlockViewport || state.block.isScrollable) &&
          sticky.wrapper.rowScroller,
        scrollEdgeFadeStyles(state.inline),
        ...(pluginStyles ?? []),
      ),
      pluginClassName,
      pluginStyle,
    ),
  });

  // While the region scrolls its rows, at its block ends it hands wheel
  // scrolling on to the page. The scroll hook writes the region's overscroll
  // inline and owns its overflow class, which a caller's class cannot
  // outrank, so these overrides are inline styles.
  if (isScrollable && state.block.isScrollable) {
    viewportProps.style = {...viewportProps.style, overscrollBehaviorY: 'auto'};
  }
  // While only the columns scroll, a stuck section's block axis is clipped
  // (useTableSticky says why).
  if (
    hasStickySection &&
    state.inline.isScrollable &&
    !state.block.isScrollable
  ) {
    viewportProps.style = {...viewportProps.style, ...sticky.wrapper.clipBlock};
  }
  return (
    <div {...viewportProps}>
      <div {...getContentProps<HTMLDivElement>({style: CONTENT_STYLE})}>
        {beforeTable}
        {children}
        {afterTable}
      </div>
    </div>
  );
}

// =============================================================================
// Table-level styling plugin (only transforms the <table> element)
// =============================================================================

function buildTableStylePlugin<T extends Record<string, unknown>>(
  isUnscrolled: boolean,
): TablePlugin<T> {
  return {
    transformTable(props: TableRenderProps): TableRenderProps {
      // The `astryx-table` class itself comes from BaseTable, which renders
      // the <table> element and names it with the canonical `table` target.
      // Adding it here too would put the token on twice.
      return {
        // A Table that is no scroll container sits in its caller's scroller,
        // which may size its content to fit (ScrollableArea's content box is
        // max-content). A percentage width has nothing to resolve against
        // there, and browsers grow the table to a million pixels or more. The
        // table takes its columns' width instead, and still fills the space
        // while they fit; BaseTable takes the larger of this min-width and
        // the column floors.
        // BaseTable sets the table's min-width inline from the one it is
        // given and the column floors, so the 100% floor goes in as a style.
        htmlProps: isUnscrolled
          ? {
              ...props.htmlProps,
              style: {minWidth: '100%', ...props.htmlProps.style},
            }
          : props.htmlProps,
        xstyle: [
          ...props.xstyle,
          tableStyles.base,
          ...(isUnscrolled ? [tableStyles.columnsWidth] : []),
        ],
      };
    },
  };
}

// =============================================================================
// Table Component
// =============================================================================

registerTableScrollWrapper(TableScrollWrapper);

function TableInner<T extends Record<string, unknown>>({
  density = 'balanced',
  dividers = 'rows',
  isStriped = false,
  hasHover = false,
  verticalAlign = 'middle',
  textOverflow: textOverflowProp,
  virtualization,
  sticky,
  isScrollable,
  plugins: userPlugins,
  columns,
  data,
  ref,
  ...rest
}: TableProps<T> & {ref?: Ref<HTMLTableElement>}): ReactElement {
  const textOverflow =
    textOverflowProp ?? (virtualization == null ? 'wrap' : 'truncate');
  // Table-level styling plugin (just adds font/color to <table>)
  const isUnscrolled = isScrollable === false;
  const tablePlugin = useMemo(
    () => buildTableStylePlugin<T>(isUnscrolled),
    [isUnscrolled],
  );
  // The sticky capability's plugin composes at one fixed place, after the
  // Table's own and before the app's plugins.
  const stickyParts = getTableStickyParts(sticky);
  const stickyPlugin = stickyParts?.plugin;
  const basePlugins = useMemo(
    () => (stickyPlugin == null ? [tablePlugin] : [tablePlugin, stickyPlugin]),
    [tablePlugin, stickyPlugin],
  );

  const mergedPlugins = useBaseTablePlugins<T>(basePlugins, userPlugins);

  const contextValue = useMemo(
    () => ({
      density,
      dividers,
      isStriped,
      hasHover,
      verticalAlign,
      textOverflow,
    }),
    [density, dividers, isStriped, hasHover, verticalAlign, textOverflow],
  );
  const tableLabel = rest['aria-label'];
  const tableLabelledBy = rest['aria-labelledby'];
  const tableName = useMemo(
    () => ({label: tableLabel, labelledBy: tableLabelledBy, isScrollable}),
    [tableLabel, tableLabelledBy, isScrollable],
  );

  return (
    <TableContext value={contextValue}>
      {/* A table nested in a body cell starts outside any body again. */}
      <TableRowPlacementContext value={NOT_BODY_ROW}>
        <TableOwnContext value={tableName}>
          {/* Always here, so rows stay mounted when `sticky` comes or goes, and
              a table nested in a cell does not inherit the outer sections. */}
          <TableStickySectionsContext value={stickyParts?.sections ?? null}>
            <BaseTable<T>
              ref={ref}
              data={data}
              columns={columns}
              plugins={mergedPlugins}
              textOverflow={textOverflowProp}
              virtualization={virtualization}
              scrollWrapper={TableScrollWrapper}
              {...rest}
            />
          </TableStickySectionsContext>
        </TableOwnContext>
      </TableRowPlacementContext>
    </TableContext>
  );
}

/**
 * Table — a styled, data-driven table component.
 *
 * Wraps BaseTable with styled components (TableRow, TableCell,
 * TableHeaderCell) that read appearance configuration from TableContext.
 * Density, dividers, striped rows, and hover effects are applied via
 * design tokens in the component styles.
 *
 * @compositionHint Use renderCell on columns to compose rich cell content.
 * Combine with StatusDot beside a Text label (status columns), Text
 * (formatted values), Avatar (user cells), and HStack/VStack (multi-element
 * cell layouts). Keep Badge for a rare state that needs action; a solid badge
 * in every row competes with the data. Without renderCell, cells render as
 * plain text.
 * Columns without width remain equally flexible with a compact 60px readability
 * floor. Set one column's floor with proportional(1, { minWidth }), weight
 * columns with proportional(n), and fix widths with pixel().
 *
 * @example
 * ```
 * <Table
 *   data={users}
 *   columns={[
 *     { key: 'name', header: 'Name', width: proportional(1), renderCell: (u) => (
 *       <HStack gap={2} align="center">
 *         <Avatar name={u.name} size="md" />
 *         <Text weight="semibold">{u.name}</Text>
 *       </HStack>
 *     )},
 *     { key: 'status', header: 'Status', width: proportional(1), renderCell: (u) => (
 *       <HStack gap={2} align="center">
 *         <StatusDot variant={u.active ? 'success' : 'neutral'} label={u.active ? 'Active' : 'Inactive'} />
 *         <Text>{u.active ? 'Active' : 'Inactive'}</Text>
 *       </HStack>
 *     )},
 *   ]}
 *   density="compact"
 *   dividers="grid"
 *   hasHover
 * />
 * ```
 */
export const Table = TableInner as <T extends Record<string, unknown>>(
  props: TableProps<T> & {ref?: Ref<HTMLTableElement>},
) => ReactElement;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
(Table as any).displayName = 'Table';
