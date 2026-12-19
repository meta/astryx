// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file columnReorderPreview.ts
 * @input The header cell of the column a drag picks up, and the Table's
 *   scroll area
 * @output `createColumnPreview`: the drag's preview of a column, a copy of
 *   its cells in the rows in view, each at its own row's place, that follows
 *   the pointer along the inline axis, while every mounted cell of the
 *   column dims in place. Both take the reduced emphasis of a moving item,
 *   as a List row's drag shows them
 * @position Internal to columnDrag.ts. It reads the cells once, as the drag
 *   begins, and each pointer move only writes the copies' offset. The
 *   cells' copies are List's preview copies (`previewCopyOf`)
 */

import {
  bareCopyOf,
  paintedBackground,
  previewCopyOf,
} from '@astryxdesign/core/internal/reorder-mode';

/** The reduced emphasis the dragged column and its preview share. */
const MOVING_OPACITY = '0.6';

/** A drag's preview of a column. */
export interface ColumnPreview {
  /**
   * Moves the preview `distance` px along the inline axis from its start,
   * as far as the table's edges.
   */
  move(distance: number): void;
  /** Removes the preview and restores the column's cells. */
  remove(): void;
}

/**
 * The rows of `section` between `top` and `bottom`. A body's rows stack in
 * order, so a binary search finds the first one in view. Only the rows near
 * the view have their boxes read. A row with no box, such as a hidden one,
 * is passed over.
 */
function bodyRowsInView(
  section: HTMLTableSectionElement,
  top: number,
  bottom: number,
): HTMLTableRowElement[] {
  const rows = section.rows;
  const boxOf = (index: number) => rows[index].getBoundingClientRect();
  let low = 0;
  let high = rows.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    // Skip a row with no box: the next row with a box decides.
    let probe = middle;
    let box = boxOf(probe);
    while (box.height === 0 && probe + 1 < high) {
      probe++;
      box = boxOf(probe);
    }
    // No row with a box from `middle` up: the rows in view, if any, lie
    // below it.
    if (box.height === 0 || box.bottom > top) {
      high = middle;
    } else {
      low = probe + 1;
    }
  }
  const inView: HTMLTableRowElement[] = [];
  for (let index = low; index < rows.length; index++) {
    const box = boxOf(index);
    if (box.height === 0) {
      continue;
    }
    if (box.top >= bottom) {
      break;
    }
    if (box.bottom > top) {
      inView.push(rows[index]);
    }
  }
  return inView;
}

/** The rows of a head or a foot, which may stick, each read on its own. */
function edgeRowsInView(
  section: HTMLTableSectionElement | null,
  top: number,
  bottom: number,
): HTMLTableRowElement[] {
  return Array.from(section?.rows ?? []).filter(row => {
    const box = row.getBoundingClientRect();
    return box.height > 0 && box.bottom > top && box.top < bottom;
  });
}

export const REORDER_COLUMN_KEY = 'data-astryx-reorder-column-key';

/** Group headings and spanning cells do not belong to an individual column. */
function cellForColumn(
  row: HTMLTableRowElement,
  header: HTMLTableCellElement,
  key: string,
): HTMLTableCellElement | null {
  if (row.parentElement?.tagName === 'THEAD') {
    return row === header.parentElement && header.colSpan === 1 ? header : null;
  }
  for (const cell of row.cells) {
    if (cell.colSpan === 1 && cell.getAttribute(REORDER_COLUMN_KEY) === key) {
      return cell;
    }
  }
  return null;
}

/**
 * Makes the preview of the column whose header cell is `header`, in the
 * scroll area `area`, and dims every mounted cell of the column. It copies
 * the cells in view only. Each run of adjacent rows is one copy of the
 * table, at the run's own top. So a skipped row, such as a group row, keeps
 * its place between the copies. Returns null when the header is not in a
 * table.
 */
export function createColumnPreview(
  header: HTMLTableCellElement,
  area: HTMLElement,
): ColumnPreview | null {
  const table = header.closest('table');
  const layer = table?.parentElement;
  const key = header.getAttribute('data-column-key');
  if (key == null || table == null || layer == null) {
    return null;
  }
  const areaBox = area.getBoundingClientRect();
  // In view: inside the scroll area and the window, since a table without
  // a height of its own scrolls with the page.
  const top = Math.max(areaBox.top, 0);
  const bottom = Math.min(
    areaBox.bottom,
    area.ownerDocument.defaultView?.innerHeight ?? areaBox.bottom,
  );
  const rows = [
    ...edgeRowsInView(table.tHead, top, bottom),
    ...Array.from(table.tBodies).flatMap(body =>
      bodyRowsInView(body, top, bottom),
    ),
    ...edgeRowsInView(table.tFoot, top, bottom),
  ];
  const cells = rows.flatMap(row => {
    const cell = cellForColumn(row, header, key);
    return cell == null ? [] : [{row, cell}];
  });
  if (cells.length === 0) {
    return null;
  }

  const headerBox = header.getBoundingClientRect();
  const tableBox = table.getBoundingClientRect();
  const left =
    headerBox.left - areaBox.left + area.scrollLeft - area.clientLeft;
  // The copies travel only inside the table, as a List row's preview stays
  // inside its list: past its end they would widen the scroll area.
  const tableLeft =
    tableBox.left - areaBox.left + area.scrollLeft - area.clientLeft;
  const minDistance = Math.min(0, tableLeft - left);
  const maxDistance = Math.max(
    0,
    tableLeft + tableBox.width - (left + headerBox.width),
  );
  const background = paintedBackground(table);
  // Runs of copied rows next to each other in the table.
  const runs: Array<
    Array<{row: HTMLTableRowElement; cell: HTMLTableCellElement}>
  > = [];
  for (const entry of cells) {
    const run = runs.at(-1);
    const last = run?.at(-1);
    if (
      run != null &&
      last != null &&
      entry.row.rowIndex === last.row.rowIndex + 1
    ) {
      run.push(entry);
    } else {
      runs.push([entry]);
    }
  }

  // Each copy keeps the table's, its sections' and its rows' own classes,
  // so the cells draw as they do in place.
  const copies = runs.map(run => {
    const copy = bareCopyOf(table);
    const sections = new Map<Element, HTMLElement>();
    for (const {row, cell} of run) {
      const section = row.parentElement;
      if (section == null) {
        continue;
      }
      let sectionCopy = sections.get(section);
      if (sectionCopy == null) {
        sectionCopy = bareCopyOf(section as HTMLElement);
        sections.set(section, sectionCopy);
        copy.append(sectionCopy);
      }
      const cellCopy = previewCopyOf(cell);
      const rowCopy = bareCopyOf(row);
      rowCopy.style.blockSize = `${row.getBoundingClientRect().height}px`;
      // A pinned cell sticks in place; its copy moves with the preview, and
      // still holds the handle it positions.
      Object.assign(cellCopy.style, {
        position: 'relative',
        insetInlineStart: '',
        insetInlineEnd: '',
        // A windowed row's cell caps its width at 0 to truncate; the copy
        // keeps the cell's own width.
        boxSizing: 'border-box',
        inlineSize: `${cell.getBoundingClientRect().width}px`,
        maxInlineSize: 'none',
      });
      rowCopy.append(cellCopy);
      sectionCopy.append(rowCopy);
    }
    const firstBox = run[0].row.getBoundingClientRect();
    copy.setAttribute('aria-hidden', 'true');
    copy.inert = true;
    Object.assign(copy.style, {
      position: 'absolute',
      left: `${left}px`,
      top: `${firstBox.top - areaBox.top + area.scrollTop - area.clientTop}px`,
      inlineSize: `${headerBox.width}px`,
      minInlineSize: '0',
      tableLayout: 'fixed',
      margin: '0',
      pointerEvents: 'none',
      zIndex: '3',
      opacity: MOVING_OPACITY,
      translate: '0px 0px',
      willChange: 'translate',
    });
    copy.style.backgroundColor = background;
    return copy;
  });
  layer.append(...copies);

  // Every mounted cell of the column dims, in view or not: a DOM walk with
  // no layout read.
  const dimmed = Array.from(table.rows).flatMap(row => {
    const cell = cellForColumn(row, header, key);
    return cell == null ? [] : [[cell, cell.style.opacity] as const];
  });
  for (const [cell] of dimmed) {
    cell.style.opacity = MOVING_OPACITY;
  }

  return {
    move: distance => {
      const travel = Math.min(maxDistance, Math.max(minDistance, distance));
      for (const copy of copies) {
        copy.style.translate = `${travel}px 0px`;
      }
    },
    remove: () => {
      for (const copy of copies) {
        copy.remove();
      }
      for (const [cell, opacity] of dimmed) {
        cell.style.opacity = opacity;
      }
    },
  };
}
