// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file columnReorderPreview.test.ts
 * @input Tables laid out in a 400 px scroll area: one with a group row whose
 *   one cell spans every column, one with a canvas cell, one with a row below
 *   the view, and a long one
 * @output Proof that the preview of the first column copies the column's own
 *   cells in view, each at its own row's top, never a cell that spans
 *   several columns; that a cell whose canvas reads back blank still gets an
 *   empty copy; that every mounted cell of the column dims; that a long
 *   table's rows in view are found from a few rows' boxes, a row before a
 *   hidden one included; and that the copies travel only inside the table
 * @position Testing for columnReorderPreview.ts
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {createColumnPreview} from './columnReorderPreview';

const ROW_HEIGHT = 40;

/**
 * Lays `html`'s table out in a 400 px scroll area: each row, and its cells,
 * at `tops[rowIndex]`, or one row height below the last. Returns the area,
 * the table and a count of the rows' box reads.
 */
function layOut(html: string, tops: ReadonlyArray<number> = []) {
  const area = document.createElement('div');
  area.innerHTML = html;
  document.body.append(area);
  area.getBoundingClientRect = () =>
    DOMRect.fromRect({x: 0, y: 0, width: 300, height: 400});
  const table = area.querySelector('table') as HTMLTableElement;
  const reads = {rows: 0};
  Array.from(table.rows).forEach((row, index) => {
    const box = DOMRect.fromRect({
      x: 0,
      y: tops[index] ?? index * ROW_HEIGHT,
      width: 300,
      height: ROW_HEIGHT,
    });
    row.getBoundingClientRect = () => {
      reads.rows++;
      return box;
    };
    for (const cell of Array.from(row.cells)) {
      cell.getBoundingClientRect = () => box;
    }
  });
  const header = table.tHead?.rows[0].cells[0] as HTMLTableCellElement;
  if (!table.querySelector('th[data-column-key]')) {
    header.setAttribute('data-column-key', 'name');
    for (const row of Array.from(table.tBodies[0].rows)) {
      row.cells[0]?.setAttribute('data-astryx-reorder-column-key', 'name');
    }
  }
  return {area, table, header, reads};
}

/** The preview's table copies, each with the text of its cells. */
function copiesIn(area: HTMLElement) {
  return Array.from(area.querySelectorAll('table'))
    .slice(1)
    .map(copy => ({
      top: copy.style.top,
      cells: Array.from(copy.querySelectorAll('th, td'), cell =>
        cell.textContent?.trim(),
      ),
    }));
}

const GROUPED =
  '<table><thead><tr><th>Name</th><th>Owner</th></tr></thead><tbody>' +
  '<tr><td colspan="2">Group</td></tr>' +
  '<tr><td>Notes</td><td>Ava</td></tr></tbody></table>';

describe("a dragged column's preview", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it("copies and dims the column's own cells, and skips a group row's spanning cell", () => {
    const {area, table, header} = layOut(GROUPED);
    const preview = createColumnPreview(header, area);
    expect(preview).not.toBeNull();
    expect(copiesIn(area).flatMap(copy => copy.cells)).toEqual([
      'Name',
      'Notes',
    ]);
    const group = table.tBodies[0].rows[0].cells[0];
    expect(group.style.opacity).toBe('');
    expect(table.tBodies[0].rows[1].cells[0].style.opacity).toBe('0.6');
    preview?.remove();
    expect(area.querySelectorAll('table')).toHaveLength(1);
    expect(table.tBodies[0].rows[1].cells[0].style.opacity).toBe('');
  });

  it("places each copied cell at its own row's top, below a skipped group row", () => {
    const {area, header} = layOut(GROUPED);
    createColumnPreview(header, area);
    // The group row's 40 px stay between Name's copy and Notes's.
    expect(copiesIn(area)).toEqual([
      {top: '0px', cells: ['Name']},
      {top: '80px', cells: ['Notes']},
    ]);
  });

  it('copies only the leaf and its keyed cells when group headers and a preceding span shift cell indexes', () => {
    const {area, table} = layOut(
      '<table><thead><tr><th scope="colgroup" colspan="2">People</th><th>Group filler</th></tr>' +
        '<tr><th data-column-key="name">Name</th><th data-column-key="owner">Owner</th><th data-column-key="status">Status</th></tr></thead>' +
        '<tbody><tr><td colspan="2" data-astryx-reorder-column-key="name">Shared</td><td data-astryx-reorder-column-key="status">Open</td></tr>' +
        '<tr><td data-astryx-reorder-column-key="name">Notes</td><td data-astryx-reorder-column-key="owner">Ava</td><td data-astryx-reorder-column-key="status">Closed</td></tr>' +
        '<tr><td colspan="3" data-astryx-reorder-column-key="status">Detail panel</td></tr></tbody></table>',
    );
    const leaf = table.tHead!.rows[1].cells[2];
    const preview = createColumnPreview(leaf, area);
    expect(copiesIn(area)).toEqual([
      {top: '40px', cells: ['Status', 'Open', 'Closed']},
    ]);
    const cells = Array.from(table.rows).flatMap(row => Array.from(row.cells));
    expect(
      cells
        .filter(cell => cell.style.opacity === '0.6')
        .map(cell => cell.textContent),
    ).toEqual(['Status', 'Open', 'Closed']);
    preview?.remove();
    expect(cells.every(cell => cell.style.opacity === '')).toBe(true);
  });

  it('gives a cell whose canvas reads back blank an empty copy, and still dims the column', () => {
    // A canvas whose pixels cannot be read, as a cross-origin drawing's.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: () => {
        throw new Error('The canvas is tainted.');
      },
    } as unknown as CanvasRenderingContext2D);
    const {area, table, header} = layOut(
      '<table><thead><tr><th>Name</th></tr></thead><tbody>' +
        '<tr><td>Chart <canvas></canvas></td></tr></tbody></table>',
    );
    const preview = createColumnPreview(header, area);
    expect(preview).not.toBeNull();
    expect(copiesIn(area).flatMap(copy => copy.cells)).toEqual(['Name', '']);
    expect(table.tBodies[0].rows[0].cells[0].style.opacity).toBe('0.6');
  });

  it("dims the column's mounted cells outside the view too, and copies only those in view", () => {
    const {area, table, header} = layOut(
      '<table><thead><tr><th>Name</th></tr></thead><tbody>' +
        '<tr><td>Notes</td></tr><tr><td>Below</td></tr></tbody></table>',
      [0, 40, 500],
    );
    createColumnPreview(header, area);
    expect(copiesIn(area).flatMap(copy => copy.cells)).toEqual([
      'Name',
      'Notes',
    ]);
    expect(table.tBodies[0].rows[1].cells[0].style.opacity).toBe('0.6');
  });

  it('keeps the row in view just before a hidden row', () => {
    const {area, header} = layOut(
      '<table><thead><tr><th>Name</th></tr></thead><tbody>' +
        '<tr><td>Notes</td></tr><tr hidden><td>Hidden</td></tr></tbody></table>',
    );
    const table = area.querySelector('table') as HTMLTableElement;
    // A hidden row has no box.
    table.tBodies[0].rows[1].getBoundingClientRect = () => new DOMRect();
    createColumnPreview(header, area);
    expect(copiesIn(area).flatMap(copy => copy.cells)).toEqual([
      'Name',
      'Notes',
    ]);
  });

  it("keeps the copies' travel inside the table, so the scroll area does not grow", () => {
    const {area, table, header} = layOut(GROUPED);
    table.getBoundingClientRect = () =>
      DOMRect.fromRect({x: 0, y: 0, width: 300, height: 120});
    header.getBoundingClientRect = () =>
      DOMRect.fromRect({x: 0, y: 0, width: 100, height: 40});
    const preview = createColumnPreview(header, area);
    const translates = () =>
      Array.from(area.querySelectorAll('table'))
        .slice(1)
        .map(copy => copy.style.translate);
    preview?.move(120);
    expect(translates()).toEqual(['120px 0px', '120px 0px']);
    // Past the table's end, the copies stop at it: 300 - 100 px.
    preview?.move(10_000);
    expect(translates()).toEqual(['200px 0px', '200px 0px']);
    preview?.move(-500);
    expect(translates()).toEqual(['0px 0px', '0px 0px']);
  });

  it("finds a long table's rows in view from a few rows' boxes", () => {
    const body = Array.from(
      {length: 500},
      (_, index) => `<tr><td>Row ${index}</td></tr>`,
    ).join('');
    const {area, header, reads} = layOut(
      `<table><thead><tr><th>Name</th></tr></thead><tbody>${body}</tbody></table>`,
    );
    createColumnPreview(header, area);
    // The header and the nine body rows in the 400 px view.
    expect(copiesIn(area).flatMap(copy => copy.cells)).toHaveLength(10);
    expect(reads.rows).toBeLessThan(60);
  });
});
