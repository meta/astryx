// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file columnDrag.test.ts
 * @input A column drag over a scroll area with laid-out boxes, a mouse, and
 *   the edge autoscroll's clock
 * @output Proof that a scroll the drag did not cause, made while the drag
 *   autoscrolls, stays: the next autoscroll tick goes on from it. A scroll
 *   just before the release moves the drop, a detach or a handle that leaves
 *   the page cancels a drag, the scroll area carries List's reordering mark
 *   while a drag runs, a release away from the handle leaves its next
 *   activation to start reorder mode, the line stays inside the table, and
 *   the line is placed inside a scrollbar on the area's left
 * @position Testing for columnDrag.ts. A browser cannot time a scroll
 *   between two autoscroll ticks, so this test drives the clock
 */

import {fireEvent} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {createColumnDrag} from './columnDrag';

const box = (left: number, right: number) =>
  DOMRect.fromRect({x: left, y: 0, width: right - left, height: 40});

// List's private reordering mark, which Core's shared handle cursor reads.
const REORDERING = 'data-astryx-reordering';

describe('a column drag', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it('goes on from a scroll it did not cause, made while it autoscrolls', () => {
    vi.useFakeTimers({
      toFake: [
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
      ],
    });
    const area = document.createElement('div');
    area.innerHTML =
      '<table><thead><tr><th data-column-key="a"><button>a</button></th>' +
      '<th data-column-key="b"><button>b</button></th></tr></thead></table>';
    document.body.append(area);
    let offset = 0;
    Object.defineProperties(area, {
      scrollLeft: {
        configurable: true,
        get: () => offset,
        set: (value: number) => {
          offset = value;
        },
      },
      scrollWidth: {configurable: true, value: 2000},
      clientWidth: {configurable: true, value: 300},
    });
    area.getBoundingClientRect = () => box(0, 300);
    const table = area.querySelector('table') as HTMLTableElement;
    table.getBoundingClientRect = () => box(0, 2000);
    const [first, second] = Array.from(area.querySelectorAll('th'));
    first.getBoundingClientRect = () => box(0 - offset, 100 - offset);
    second.getBoundingClientRect = () => box(100 - offset, 200 - offset);
    const handle = first.querySelector('button') as HTMLButtonElement;
    const drag = createColumnDrag({
      keys: () => ['a', 'b'],
      headerOf: key => (key === 'a' ? first : second),
      handleAt: target =>
        target instanceof Node && handle.contains(target)
          ? {key: 'a', handle}
          : null,
      scrollArea: () => area,
      rangeFrom: () => ({start: 0, end: 1}),
      showLine: () => {},
      hideLine: () => {},
      endMode: () => {},
      announce: () => {},
      messages: () => ({
        place: () => '',
        refused: () => '',
        itemAt: () => '',
        modeDone: () => '',
        pickedUp: () => '',
        dropped: () => '',
        cancelled: () => '',
      }),
      report: () => {},
    });
    const detach = drag.attach(area, false);
    const mouse = {pointerType: 'mouse', pointerId: 1, button: 0, clientY: 20};
    fireEvent.pointerDown(handle, {...mouse, clientX: 90});
    fireEvent.pointerMove(area, {...mouse, clientX: 95});
    // The column's end edge 5 px past the area's: the area autoscrolls.
    fireEvent.pointerMove(area, {...mouse, clientX: 295});
    vi.advanceTimersByTime(20);
    const step = offset;
    expect(step).toBeGreaterThan(0);
    // The drag's own scroll event.
    fireEvent.scroll(area);
    // A scroll the drag did not cause, such as a wheel's, before the next
    // tick.
    offset = 600;
    fireEvent.scroll(area);
    vi.advanceTimersByTime(20);
    expect(offset).toBeGreaterThan(600);
    fireEvent.pointerUp(area, {...mouse, clientX: 295});
    detach();
  });
  it('drops under the pointer after a scroll it did not cause just before the release', () => {
    vi.useFakeTimers({
      toFake: [
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
      ],
    });
    const area = document.createElement('div');
    area.innerHTML =
      '<table><thead><tr><th data-column-key="a"><button>a</button></th>' +
      '<th data-column-key="b"><button>b</button></th></tr></thead></table>';
    document.body.append(area);
    let offset = 0;
    Object.defineProperties(area, {
      scrollLeft: {
        configurable: true,
        get: () => offset,
        set: (value: number) => {
          offset = value;
        },
      },
      scrollWidth: {configurable: true, value: 2000},
      clientWidth: {configurable: true, value: 300},
    });
    area.getBoundingClientRect = () => box(0, 300);
    const table = area.querySelector('table') as HTMLTableElement;
    table.getBoundingClientRect = () => box(0, 2000);
    const [first, second] = Array.from(area.querySelectorAll('th'));
    first.getBoundingClientRect = () => box(0 - offset, 100 - offset);
    second.getBoundingClientRect = () => box(100 - offset, 200 - offset);
    const handle = first.querySelector('button') as HTMLButtonElement;
    const report = vi.fn();
    const drag = createColumnDrag({
      keys: () => ['a', 'b'],
      headerOf: key => (key === 'a' ? first : second),
      handleAt: target =>
        target instanceof Node && handle.contains(target)
          ? {key: 'a', handle}
          : null,
      scrollArea: () => area,
      rangeFrom: () => ({start: 0, end: 1}),
      showLine: () => {},
      hideLine: () => {},
      endMode: () => {},
      announce: () => {},
      messages: () => ({
        place: () => '',
        refused: () => '',
        itemAt: () => '',
        modeDone: () => '',
        pickedUp: () => '',
        dropped: () => '',
        cancelled: () => '',
      }),
      report,
    });
    const detach = drag.attach(area, false);
    const mouse = {pointerType: 'mouse', pointerId: 1, button: 0, clientY: 20};
    fireEvent.pointerDown(handle, {...mouse, clientX: 50});
    fireEvent.pointerMove(area, {...mouse, clientX: 60});
    // A scroll the drag did not cause brings b under the column, and the
    // release comes before the watch folds it in.
    offset = 100;
    fireEvent.scroll(area);
    expect(area).toHaveAttribute(REORDERING);
    fireEvent.pointerUp(area, {...mouse, clientX: 60});
    expect(area).not.toHaveAttribute(REORDERING);
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({key: 'a', to: 1}),
    );
    detach();
  });
  it.each([40, 80])(
    'reads the order at most linearly during a move across %i columns',
    count => {
      const columns = Array.from({length: count}, (_, index) => `c${index}`);
      let reads = 0;
      const order = new Proxy(columns, {
        get(target, property, receiver) {
          if (typeof property === 'string' && /^\d+$/.test(property)) {
            reads++;
          }
          return Reflect.get(target, property, receiver);
        },
      });
      const area = document.createElement('div');
      const width = count * 100;
      area.innerHTML = `<table><thead><tr>${columns.map(key => `<th data-column-key="${key}"><button>${key}</button></th>`).join('')}</tr></thead></table>`;
      document.body.append(area);
      area.getBoundingClientRect = () => box(0, width);
      const table = area.querySelector('table')!;
      table.getBoundingClientRect = () => box(0, width);
      const headers = new Map(
        Array.from(table.rows[0].cells, (cell, index) => {
          cell.getBoundingClientRect = () =>
            box(index * 100, (index + 1) * 100);
          return [columns[index], cell] as const;
        }),
      );
      const handle = table.querySelector('button')!;
      const report = vi.fn();
      const drag = createColumnDrag({
        keys: () => order,
        headerOf: key => headers.get(key) ?? null,
        handleAt: target => (target === handle ? {key: 'c0', handle} : null),
        scrollArea: () => area,
        rangeFrom: () => ({start: 0, end: count - 1}),
        showLine: () => {},
        hideLine: () => {},
        endMode: () => {},
        announce: () => {},
        messages: () => ({
          place: () => '',
          refused: () => '',
          itemAt: () => '',
          modeDone: () => '',
          pickedUp: () => '',
          dropped: () => '',
          cancelled: () => '',
        }),
        report,
      });
      const detach = drag.attach(area, false);
      try {
        const mouse = {
          pointerType: 'mouse',
          pointerId: 1,
          button: 0,
          clientY: 20,
        };
        fireEvent.pointerDown(handle, {...mouse, clientX: 50});
        fireEvent.pointerMove(area, {...mouse, clientX: 60});
        reads = 0;
        fireEvent.pointerMove(area, {...mouse, clientX: 150});
        expect(reads).toBeLessThan(count * 8);

        fireEvent.pointerUp(area, {...mouse, clientX: 250});
        expect(report).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({key: 'c0', to: 2}),
        );
      } finally {
        detach();
      }
    },
  );

  it('cancels a drag its pointer input leaves when it detaches', () => {
    vi.useFakeTimers({
      toFake: [
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
      ],
    });
    const area = document.createElement('div');
    area.innerHTML =
      '<table><thead><tr><th data-column-key="a"><button>a</button></th>' +
      '<th data-column-key="b"><button>b</button></th></tr></thead></table>';
    document.body.append(area);
    let offset = 0;
    Object.defineProperties(area, {
      scrollLeft: {
        configurable: true,
        get: () => offset,
        set: (value: number) => {
          offset = value;
        },
      },
      scrollWidth: {configurable: true, value: 2000},
      clientWidth: {configurable: true, value: 300},
    });
    area.getBoundingClientRect = () => box(0, 300);
    const table = area.querySelector('table') as HTMLTableElement;
    table.getBoundingClientRect = () => box(0, 2000);
    const [first, second] = Array.from(area.querySelectorAll('th'));
    first.getBoundingClientRect = () => box(0 - offset, 100 - offset);
    second.getBoundingClientRect = () => box(100 - offset, 200 - offset);
    const handle = first.querySelector('button') as HTMLButtonElement;
    const report = vi.fn();
    const drag = createColumnDrag({
      keys: () => ['a', 'b'],
      headerOf: key => (key === 'a' ? first : second),
      handleAt: target =>
        target instanceof Node && handle.contains(target)
          ? {key: 'a', handle}
          : null,
      scrollArea: () => area,
      rangeFrom: () => ({start: 0, end: 1}),
      showLine: () => {},
      hideLine: () => {},
      endMode: () => {},
      announce: () => {},
      messages: () => ({
        place: () => '',
        refused: () => '',
        itemAt: () => '',
        modeDone: () => '',
        pickedUp: () => '',
        dropped: () => '',
        cancelled: () => '',
      }),
      report,
    });
    const detach = drag.attach(area, false);
    const mouse = {pointerType: 'mouse', pointerId: 1, button: 0, clientY: 20};
    fireEvent.pointerDown(handle, {...mouse, clientX: 50});
    // A press alone is no drag: the handle keeps its open hand.
    expect(area).not.toHaveAttribute(REORDERING);
    fireEvent.pointerMove(area, {...mouse, clientX: 60});
    expect(drag.isActive()).toBe(true);
    // While a drag runs, the scroll area carries List's reordering mark, so
    // the handles show the grabbing cursor, as a List's do.
    expect(area).toHaveAttribute(REORDERING);
    detach();
    expect(drag.isActive()).toBe(false);
    expect(area).not.toHaveAttribute(REORDERING);
    expect(report).not.toHaveBeenCalled();
  });

  it('cancels a drag whose handle leaves the page', () => {
    vi.useFakeTimers({
      toFake: [
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
      ],
    });
    const area = document.createElement('div');
    area.innerHTML =
      '<table><thead><tr><th data-column-key="a"><button>a</button></th>' +
      '<th data-column-key="b"><button>b</button></th></tr></thead></table>';
    document.body.append(area);
    let offset = 0;
    Object.defineProperties(area, {
      scrollLeft: {
        configurable: true,
        get: () => offset,
        set: (value: number) => {
          offset = value;
        },
      },
      scrollWidth: {configurable: true, value: 2000},
      clientWidth: {configurable: true, value: 300},
    });
    area.getBoundingClientRect = () => box(0, 300);
    const table = area.querySelector('table') as HTMLTableElement;
    table.getBoundingClientRect = () => box(0, 2000);
    const [first, second] = Array.from(area.querySelectorAll('th'));
    first.getBoundingClientRect = () => box(0 - offset, 100 - offset);
    second.getBoundingClientRect = () => box(100 - offset, 200 - offset);
    const handle = first.querySelector('button') as HTMLButtonElement;
    const report = vi.fn();
    const drag = createColumnDrag({
      keys: () => ['a', 'b'],
      headerOf: key => (key === 'a' ? first : second),
      handleAt: target =>
        target instanceof Node && handle.contains(target)
          ? {key: 'a', handle}
          : null,
      scrollArea: () => area,
      rangeFrom: () => ({start: 0, end: 1}),
      showLine: () => {},
      hideLine: () => {},
      endMode: () => {},
      announce: () => {},
      messages: () => ({
        place: () => '',
        refused: () => '',
        itemAt: () => '',
        modeDone: () => '',
        pickedUp: () => '',
        dropped: () => '',
        cancelled: () => '',
      }),
      report,
    });
    const detach = drag.attach(area, false);
    const mouse = {pointerType: 'mouse', pointerId: 1, button: 0, clientY: 20};
    fireEvent.pointerDown(handle, {...mouse, clientX: 50});
    fireEvent.pointerMove(area, {...mouse, clientX: 60});
    expect(drag.isActive()).toBe(true);
    handle.remove();
    drag.release(handle);
    expect(drag.isActive()).toBe(false);
    detach();
    expect(drag.isActive()).toBe(false);
    expect(report).not.toHaveBeenCalled();
  });

  it('keeps the drag mark for the click a release raises, and drops it a task later or at a key when none comes', () => {
    vi.useFakeTimers({
      toFake: [
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
      ],
    });
    const area = document.createElement('div');
    area.innerHTML =
      '<table><thead><tr><th data-column-key="a"><button>a</button></th>' +
      '<th data-column-key="b"><button>b</button></th></tr></thead></table>';
    document.body.append(area);
    let offset = 0;
    Object.defineProperties(area, {
      scrollLeft: {
        configurable: true,
        get: () => offset,
        set: (value: number) => {
          offset = value;
        },
      },
      scrollWidth: {configurable: true, value: 2000},
      clientWidth: {configurable: true, value: 300},
    });
    area.getBoundingClientRect = () => box(0, 300);
    const table = area.querySelector('table') as HTMLTableElement;
    table.getBoundingClientRect = () => box(0, 2000);
    const [first, second] = Array.from(area.querySelectorAll('th'));
    first.getBoundingClientRect = () => box(0 - offset, 100 - offset);
    second.getBoundingClientRect = () => box(100 - offset, 200 - offset);
    const handle = first.querySelector('button') as HTMLButtonElement;
    const report = vi.fn();
    const drag = createColumnDrag({
      keys: () => ['a', 'b'],
      headerOf: key => (key === 'a' ? first : second),
      handleAt: target =>
        target instanceof Node && handle.contains(target)
          ? {key: 'a', handle}
          : null,
      scrollArea: () => area,
      rangeFrom: () => ({start: 0, end: 1}),
      showLine: () => {},
      hideLine: () => {},
      endMode: () => {},
      announce: () => {},
      messages: () => ({
        place: () => '',
        refused: () => '',
        itemAt: () => '',
        modeDone: () => '',
        pickedUp: () => '',
        dropped: () => '',
        cancelled: () => '',
      }),
      report,
    });
    const detach = drag.attach(area, false);
    const mouse = {pointerType: 'mouse', pointerId: 1, button: 0, clientY: 20};
    fireEvent.pointerDown(handle, {...mouse, clientX: 50});
    fireEvent.pointerMove(area, {...mouse, clientX: 60});
    fireEvent.pointerMove(area, {...mouse, clientX: 160});
    // Released over column b, away from the handle: no click follows.
    fireEvent.pointerUp(area, {...mouse, clientX: 160});
    expect(drag.isActive()).toBe(false);
    vi.runAllTimers();
    // The next Enter, Space or tap on the handle is no drag's click.
    expect(drag.takeDrag(handle)).toBe(false);
    // A release whose click comes in its own task still keeps the mark.
    fireEvent.pointerDown(handle, {...mouse, clientX: 50});
    fireEvent.pointerMove(area, {...mouse, clientX: 60});
    fireEvent.pointerUp(handle, {...mouse, clientX: 60});
    expect(drag.takeDrag(handle)).toBe(true);
    // A key drops the mark at once, ahead of any task: Enter after a drag
    // whose release raised no click is no drag's click.
    fireEvent.pointerDown(handle, {...mouse, clientX: 50});
    fireEvent.pointerMove(area, {...mouse, clientX: 60});
    fireEvent.pointerUp(area, {...mouse, clientX: 60});
    fireEvent.keyDown(handle, {key: 'Enter'});
    expect(drag.takeDrag(handle)).toBe(false);
    detach();
    expect(report).toHaveBeenCalledTimes(1);
  });

  it("measures from the scroll area's content, inside a scrollbar on its left", () => {
    const area = document.createElement('div');
    area.innerHTML =
      '<table><thead><tr><th data-column-key="a"><button>a</button></th>' +
      '<th data-column-key="b"><button>b</button></th></tr></thead></table>';
    document.body.append(area);
    // A 15 px scrollbar on the area's left, as in right-to-left.
    Object.defineProperties(area, {
      scrollLeft: {configurable: true, value: 0, writable: true},
      scrollWidth: {configurable: true, value: 300},
      clientWidth: {configurable: true, value: 300},
      clientLeft: {configurable: true, value: 15},
    });
    area.getBoundingClientRect = () => box(0, 315);
    const table = area.querySelector('table') as HTMLTableElement;
    table.getBoundingClientRect = () => box(15, 315);
    const [first, second] = Array.from(area.querySelectorAll('th'));
    first.getBoundingClientRect = () => box(15, 115);
    second.getBoundingClientRect = () => box(115, 215);
    const handle = first.querySelector('button') as HTMLButtonElement;
    const lines: number[] = [];
    const drag = createColumnDrag({
      keys: () => ['a', 'b'],
      headerOf: key => (key === 'a' ? first : second),
      handleAt: target =>
        target instanceof Node && handle.contains(target)
          ? {key: 'a', handle}
          : null,
      scrollArea: () => area,
      rangeFrom: () => ({start: 0, end: 1}),
      showLine: x => lines.push(x),
      hideLine: () => {},
      endMode: () => {},
      announce: () => {},
      messages: () => ({
        place: () => '',
        refused: () => '',
        itemAt: () => '',
        modeDone: () => '',
        pickedUp: () => '',
        dropped: () => '',
        cancelled: () => '',
      }),
      report: () => {},
    });
    const detach = drag.attach(area, false);
    const mouse = {pointerType: 'mouse', pointerId: 1, button: 0, clientY: 20};
    fireEvent.pointerDown(handle, {...mouse, clientX: 60});
    fireEvent.pointerMove(area, {...mouse, clientX: 65});
    // Column a's centre over b's: the line after b, at b's end edge, 200 px
    // into the content.
    fireEvent.pointerMove(area, {...mouse, clientX: 165});
    expect(lines.at(-1)).toBe(200);
    expect(area).toHaveAttribute(REORDERING);
    fireEvent.pointerCancel(area, {...mouse, clientX: 165});
    expect(area).not.toHaveAttribute(REORDERING);
    detach();
  });

  it('keeps the line inside the table at its end edge, so the scroll area keeps its width', () => {
    const area = document.createElement('div');
    area.innerHTML =
      '<table><thead><tr><th data-column-key="a"><button>a</button></th>' +
      '<th data-column-key="b"><button>b</button></th></tr></thead></table>';
    document.body.append(area);
    // A 15 px scrollbar on the area's left, as in right-to-left.
    Object.defineProperties(area, {
      scrollLeft: {configurable: true, value: 0, writable: true},
      scrollWidth: {configurable: true, value: 300},
      clientWidth: {configurable: true, value: 300},
      clientLeft: {configurable: true, value: 15},
    });
    area.getBoundingClientRect = () => box(0, 315);
    const table = area.querySelector('table') as HTMLTableElement;
    table.getBoundingClientRect = () => box(15, 215);
    const [first, second] = Array.from(area.querySelectorAll('th'));
    first.getBoundingClientRect = () => box(15, 115);
    second.getBoundingClientRect = () => box(115, 215);
    const handle = first.querySelector('button') as HTMLButtonElement;
    const lines: number[] = [];
    const drag = createColumnDrag({
      keys: () => ['a', 'b'],
      headerOf: key => (key === 'a' ? first : second),
      handleAt: target =>
        target instanceof Node && handle.contains(target)
          ? {key: 'a', handle}
          : null,
      scrollArea: () => area,
      rangeFrom: () => ({start: 0, end: 1}),
      showLine: x => lines.push(x),
      hideLine: () => {},
      endMode: () => {},
      announce: () => {},
      messages: () => ({
        place: () => '',
        refused: () => '',
        itemAt: () => '',
        modeDone: () => '',
        pickedUp: () => '',
        dropped: () => '',
        cancelled: () => '',
      }),
      report: () => {},
    });
    const detach = drag.attach(area, false);
    const mouse = {pointerType: 'mouse', pointerId: 1, button: 0, clientY: 20};
    fireEvent.pointerDown(handle, {...mouse, clientX: 60});
    fireEvent.pointerMove(area, {...mouse, clientX: 65});
    // Column a past b, the last column: b's end edge is the table's, at
    // 200 px, so the 2 px line centres 1 px inside it.
    fireEvent.pointerMove(area, {...mouse, clientX: 165});
    expect(lines.at(-1)).toBe(199);
    fireEvent.pointerCancel(area, {...mouse, clientX: 165});
    detach();
  });
});
