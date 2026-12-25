// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableWindow.ts
 * @input Parent-admitted data/keys, parent-owned shared geometry source and DOM refs
 * @output Table's admission into the shared list window at measured row
 *   heights, and logical-position column widths, reading cells by column
 *   position beside column spacers
 * @position Table's adapter over the private list-windowing hook
 *   (`virtualization/useListWindow`); DOM refs are effect resources, with no
 *   owned observation
 */
import {useEffect, useMemo, useRef, useState, type RefObject} from 'react';
import {useIsomorphicLayoutEffect} from '../../../hooks/useIsomorphicLayoutEffect';
import {createDevWarnings} from '../../../utils/devWarning';
import {
  calculateListWindow,
  isPositiveFinite,
  type ListWindowSegment,
} from '../../../virtualization/listWindow';
import {measureText, readPixels} from '../../../virtualization/measure';
import {createRowMeasurer} from '../../../virtualization/rowMeasurement';
import {
  useListWindow,
  type ListWindowGeometry,
  type ListWindowGeometrySource,
} from '../../../virtualization/useListWindow';
import type {TableVirtualizationCapability} from './useTableRowsVirtualization';
import {
  getCellAtColumn,
  getTableVirtualizationConfig,
} from '../../tableColumnWindowing';

declare const process: {readonly env: {readonly NODE_ENV?: string}};

const UNBOUNDED_PARENT_MESSAGE =
  "Every row is mounted because the Table's scroll area is as tall as all of its rows. Give the Table's parent a height so windowing can bound them.";

export type TableWindowGeometry = ListWindowGeometry;
export type TableWindowGeometrySource = ListWindowGeometrySource;
export interface UseTableWindowOptions<T> {
  capability: TableVirtualizationCapability | undefined;
  data: T[];
  keys: (string | number)[];
  isAdmitted: boolean;
  logicalPositionColumns?: ReadonlySet<number>;
  viewport: RefObject<HTMLDivElement | null>;
  body: RefObject<HTMLTableSectionElement | null>;
  geometry: TableWindowGeometrySource;
}
export interface TableWindowResult {
  segments: ListWindowSegment[];
  /**
   * Measured column widths, by column index, that fit the last logical row
   * position in each logical-position column. Empty when not windowed.
   */
  logicalPositionWidths: ReadonlyMap<number, number>;
  isWindowed: boolean;
  onRowFocus: (key: string | number, focusTarget?: HTMLElement) => void;
  /** Parent invokes only for genuine departure, including its recognized layer ownership. */
  onRowBlur: () => void;
}
interface MeasuredPositionInputs {
  data: unknown[];
  columns: ReadonlySet<number>;
  layoutRevision: number | undefined;
}
const EMPTY_LOGICAL_POSITION_COLUMNS: ReadonlySet<number> = new Set();
const EMPTY_POSITION_WIDTHS: ReadonlyMap<number, number> = new Map();

function areWidthsEqual(
  a: ReadonlyMap<number, number>,
  b: ReadonlyMap<number, number>,
): boolean {
  if (a.size !== b.size) {
    return false;
  }
  for (const [index, width] of a) {
    const other = b.get(index);
    if (other === undefined || Math.abs(other - width) > 0.5) {
      return false;
    }
  }
  return true;
}

/** The font and the chrome around the text in a logical-position cell. */
interface LogicalPositionMetrics {
  font: string;
  spacing: number;
  chrome: number;
}

/**
 * The font, letter spacing, padding and borders of a logical-position cell.
 * It reads computed styles only, so it adds no layout read and no DOM write.
 * Undefined when the cell has no text or no resolved font.
 */
function readLogicalPositionMetrics(
  cell: HTMLTableCellElement,
): LogicalPositionMetrics | undefined {
  const view = cell.ownerDocument.defaultView;
  if (view == null) {
    return undefined;
  }
  const walker = cell.ownerDocument.createTreeWalker(
    cell,
    view.NodeFilter.SHOW_TEXT,
  );
  let host: HTMLElement | null = null;
  for (let node = walker.nextNode(); node != null; node = walker.nextNode()) {
    if (node.textContent?.trim()) {
      host = node.parentElement;
      break;
    }
  }
  if (host == null) {
    return undefined;
  }
  const style = view.getComputedStyle(host);
  if (style.fontSize === '' || style.fontFamily === '') {
    return undefined;
  }
  const font = [style.fontStyle, style.fontWeight, style.fontSize]
    .filter(part => part !== '')
    .concat(style.fontFamily)
    .join(' ');
  const spacing =
    style.letterSpacing === 'normal' ? 0 : readPixels(style.letterSpacing);
  // Padding and borders between the text and the column edge.
  let chrome = 0;
  for (
    let element: HTMLElement | null = host;
    element != null && cell.contains(element);
    element = element.parentElement
  ) {
    const box = element === host ? style : view.getComputedStyle(element);
    chrome +=
      readPixels(box.paddingLeft) +
      readPixels(box.paddingRight) +
      readPixels(box.borderLeftWidth) +
      readPixels(box.borderRightWidth);
  }
  return {font, spacing, chrome};
}

/**
 * The column width that fits `text` at the given metrics, from canvas text
 * metrics. Undefined when the text cannot be measured.
 */
function getLogicalPositionWidth(
  {font, spacing, chrome}: LogicalPositionMetrics,
  text: string,
): number | undefined {
  const textWidth = measureText(font, text);
  if (textWidth === undefined || !(textWidth > 0)) {
    return undefined;
  }
  return Math.ceil(textWidth + spacing * text.length + chrome + 1);
}

/**
 * The height of each wanted row, by logical index. A row's height runs to the
 * next row's start, which includes collapsed borders. It removes an
 * ancestor's scale, because scroll positions do not include it.
 */
const rowMeasurer = createRowMeasurer((container, isWanted) => {
  const heights: [number, number][] = [];
  const rect = container.getBoundingClientRect();
  const ratio =
    container.offsetHeight > 0 ? rect.height / container.offsetHeight : 1;
  // offsetHeight is rounded, so a small difference is not a scale.
  const scale = Math.abs(ratio - 1) < 0.005 ? 1 : ratio;
  // A native row without an index or `aria-hidden` belongs to the row above.
  const rows = Array.from((container as HTMLTableSectionElement).rows).filter(
    row =>
      row.hasAttribute('data-table-logical-index') ||
      row.getAttribute('aria-hidden') === 'true',
  );
  let end: number | undefined = rect.bottom;
  for (let i = rows.length - 1; i >= 0; i--) {
    const position = rows[i].getAttribute('data-table-logical-index');
    if (position == null || !isWanted(Number(position))) {
      end = undefined;
      continue;
    }
    const start = rows[i].getBoundingClientRect().top;
    end ??= rows[i + 1].getBoundingClientRect().top;
    heights.push([Number(position), (end - start) / scale]);
    end = start;
  }
  return heights;
});

export function useTableWindow<T>({
  capability,
  data,
  keys,
  isAdmitted,
  logicalPositionColumns = EMPTY_LOGICAL_POSITION_COLUMNS,
  viewport,
  body,
  geometry,
}: UseTableWindowOptions<T>): TableWindowResult {
  const config = getTableVirtualizationConfig(capability);
  // The engine plans its first window from the declared first-frame height.
  const pitch = useMemo(
    () =>
      config === undefined
        ? undefined
        : {
            rowHeight: config.rowHeight,
            viewportHeight: config.initialViewportHeight,
          },
    [config],
  );
  // The first window, which the server and first client also mount.
  const seedPlan =
    config === undefined
      ? null
      : calculateListWindow({
          rowCount: data.length,
          rowHeight: config.rowHeight,
          viewportHeight: config.initialViewportHeight,
          scrollTop: 0,
          startOffset: 0,
          isMeasured: false,
        });
  const hasValidConfig = seedPlan !== null;
  const canWindow =
    isAdmitted &&
    hasValidConfig &&
    keys.length === data.length &&
    data.length > 0;
  const [positionWidths, setPositionWidths] = useState(EMPTY_POSITION_WIDTHS);
  const positionMetricsRef = useRef(new Map<number, LogicalPositionMetrics>());
  const measuredInputsRef = useRef<MeasuredPositionInputs | null>(null);
  const {
    segments,
    plan,
    isWindowed,
    snapshot,
    onItemFocus: onRowFocus,
    onItemBlur: onRowBlur,
  } = useListWindow({
    keys,
    rowCount: data.length,
    pitch,
    isEligible: hasValidConfig && isAdmitted,
    canWindow,
    geometry,
    viewport,
    focusContainer: body,
    rowMeasurer,
  });

  // A parent with no height and a sized parent with room for every row both
  // show every row; the effect below tells them apart.
  const showsEveryRow =
    plan != null &&
    seedPlan != null &&
    data.length > seedPlan.end &&
    snapshot.isMeasured &&
    isPositiveFinite(snapshot.viewportHeight) &&
    snapshot.viewportHeight + 1 >= snapshot.startOffset + plan.totalHeight;
  const [warnings] = useState(createDevWarnings);
  // Effect: synchronizes the development console with the scroll area's
  // committed layout. Not a callback, ref callback or CSS because the read
  // must follow the shared scroll geometry's committed height, which no event
  // or ref callback sees, and render must not read layout. It reruns when the
  // measured height changes, since a sized parent can lose its height while
  // every row still shows.
  useEffect(() => {
    // Development diagnostic: only a scroll area as tall as what its content
    // box holds means the parent gives no height. A sized parent at least a
    // pixel taller than its content, inside any horizontal scrollbar, leaves
    // space below. A parent that clips the Load more row scrolls.
    const area = viewport.current;
    // The content box useScrollableArea renders inside the scroll area.
    const content = area?.firstElementChild as HTMLElement | null | undefined;
    const first = content?.firstElementChild;
    const last = content?.lastElementChild;
    if (
      process.env.NODE_ENV === 'production' ||
      !showsEveryRow ||
      area == null ||
      content == null ||
      first == null ||
      last == null ||
      content.offsetHeight === 0
    ) {
      return;
    }
    // Measure from the first held box to the last. The content box can
    // stretch to a sized area, as the loading plugin's grid does. Round
    // that one length once, as clientHeight is: rounding each box would add
    // up their halves. Rects include ancestor transforms and clientHeight
    // does not. The content box's own two heights give the scale. The scroll
    // area's would include a horizontal scrollbar, which can be a fraction of
    // a pixel thick under display scaling.
    const scale = content.getBoundingClientRect().height / content.offsetHeight;
    const held = Math.round(
      (last.getBoundingClientRect().bottom -
        first.getBoundingClientRect().top) /
        scale,
    );
    if (held === area.clientHeight) {
      warnings('Table', UNBOUNDED_PARENT_MESSAGE);
    }
  }, [showsEveryRow, snapshot.viewportHeight, viewport, warnings]);

  const layoutRevision = snapshot.layoutRevision;
  // Effect: synchronizes the logical-position column widths with the mounted
  // cells' fonts and padding. Not a callback, ref callback or CSS because the
  // width must fit the last position before its row mounts.
  useIsomorphicLayoutEffect(() => {
    const row = Array.from(body.current?.rows ?? []).find(
      candidate => candidate.getAttribute('aria-hidden') !== 'true',
    );
    const last = measuredInputsRef.current;
    if (
      !isWindowed ||
      row == null ||
      (last?.data === data &&
        last.columns === logicalPositionColumns &&
        last.layoutRevision === layoutRevision)
    ) {
      return;
    }
    measuredInputsRef.current = {
      data,
      columns: logicalPositionColumns,
      layoutRevision,
    };
    const next = new Map<number, number>();
    for (const index of logicalPositionColumns) {
      // A column windowed out keeps the font and padding last read from it,
      // so its width still fits the current row count.
      const cell = getCellAtColumn(row, index);
      const metrics =
        cell == null
          ? positionMetricsRef.current.get(index)
          : readLogicalPositionMetrics(cell);
      if (cell != null && metrics !== undefined) {
        positionMetricsRef.current.set(index, metrics);
      }
      const width =
        metrics === undefined
          ? positionWidths.get(index)
          : getLogicalPositionWidth(metrics, String(data.length));
      if (width !== undefined) {
        next.set(index, width);
      }
    }
    if (!areWidthsEqual(positionWidths, next)) {
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- a cell has computed styles only after its commit
      setPositionWidths(next);
    }
  }, [
    isWindowed,
    data,
    logicalPositionColumns,
    layoutRevision,
    positionWidths,
    body,
  ]);

  const logicalPositionWidths = isWindowed
    ? positionWidths
    : EMPTY_POSITION_WIDTHS;
  return useMemo(
    () => ({
      segments,
      logicalPositionWidths,
      isWindowed,
      onRowFocus,
      onRowBlur,
    }),
    [segments, logicalPositionWidths, isWindowed, onRowFocus, onRowBlur],
  );
}
