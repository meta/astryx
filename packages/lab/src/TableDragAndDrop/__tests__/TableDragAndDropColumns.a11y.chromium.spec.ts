// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableDragAndDropColumns.a11y.chromium.spec.ts
 * @input The Lab/TableDragAndDropColumns stories in a built Storybook, driven
 *   by a real Chromium mouse, keyboard and touch input (CDP)
 * @output Browser evidence that a column drags sideways by its header's
 *   handle, under a finger after a hold: its cells dim, a preview of those in
 *   the window follows the pointer, a line marks the drop, and the columns
 *   move once, at the drop. Its moves read no box or scroll offset, and a
 *   pinned header cell takes the drop and the line where it shows. A drag
 *   ends reorder mode and takes no second pointer. A drag near the scroll
 *   area's edge scrolls it and drops past the columns mounted at its start.
 *   Reorder mode moves a column by keyboard, mirrored in right-to-left,
 *   keeps the focus on its handle and in view, shows the hint's buttons and
 *   announces each place. A pinned, kept column bounds the moves, and
 *   windowed columns stay windowed
 * @position Chromium proof for Lab's useTableDragAndDropColumns
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {
  DEFAULT_STORYBOOK_DIR,
  serveStorybook,
  type StaticServer,
} from '@astryxdesign/a11y-spec/storybook';

let storybook: StaticServer;
test.beforeAll(async () => {
  storybook = await serveStorybook(
    process.env.ASTRYX_STORYBOOK_DIR ?? DEFAULT_STORYBOOK_DIR,
  );
});
test.afterAll(async () => {
  await storybook?.close();
});

test.use({viewport: {width: 1000, height: 700}});

const ROOT = '#storybook-root';

async function openStory(page: Page, id: string, globals = '') {
  await page.goto(
    `${storybook.origin}/iframe.html?id=${id}&viewMode=story${globals}`,
  );
  await expect(
    page.locator(`${ROOT} button[aria-label^="Reorder "]`).first(),
  ).toBeVisible();
}

const handleOf = (page: Page, name: string) =>
  page.locator(`${ROOT} button[aria-label="Reorder ${name}"]`);

/** Everything the page's live regions say right now. */
const announced = async (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('[aria-live], [role="status"]'))
      .map(region => region.textContent ?? '')
      .join(' | '),
  );

/** The header cells' text and inline edges, in the DOM's order. */
const headers = async (page: Page) =>
  page.evaluate(
    root =>
      Array.from(document.querySelectorAll(`${root} thead th`)).map(cell => {
        const box = cell.getBoundingClientRect();
        return {
          text: cell.textContent?.trim() ?? '',
          left: Math.round(box.left),
          right: Math.round(box.right),
        };
      }),
    ROOT,
  );

/** The insertion line's inline position, or null while it is hidden. */
const lineAt = async (page: Page) =>
  page.evaluate(root => {
    const line = document.querySelector(`${root} table`)
      ?.previousElementSibling as HTMLElement | null;
    if (line == null || line.hidden) {
      return null;
    }
    const box = line.getBoundingClientRect();
    return {center: Math.round(box.left + box.width / 2), height: box.height};
  }, ROOT);

const scrollAreaOf = (page: Page) => page.locator(`${ROOT} [role="group"]`);

test('a mouse drags a column by its handle: a line marks the drop between two header cells, and the columns move once, at the drop', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  const before = await headers(page);
  expect(before.map(cell => cell.text)).toEqual([
    'Task',
    'Owner',
    'Status',
    'Due',
    'Points',
  ]);
  const box = await handleOf(page, 'Owner').boundingBox();
  if (box == null) {
    throw new Error('The Owner handle must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 12, y, {steps: 3});
  await page.mouse.move(x + 300, y, {steps: 10});
  // The line stands at the end edge of Due, the column the drop passes.
  const line = await lineAt(page);
  expect(line?.center).toBeGreaterThanOrEqual(before[3].right - 2);
  expect(line?.center).toBeLessThanOrEqual(before[3].right + 2);
  expect(line?.height).toBeGreaterThan(150);
  // Nothing moves until the drop.
  await expect(page.getByTestId('order')).toHaveText(
    'title owner status due points',
  );
  await page.mouse.up();
  await expect(page.getByTestId('order')).toHaveText(
    'title status due owner points',
  );
  expect((await headers(page)).map(cell => cell.text)).toEqual([
    'Task',
    'Status',
    'Due',
    'Owner',
    'Points',
  ]);
  expect(await lineAt(page)).toBeNull();
  await expect
    .poll(() => announced(page))
    .toContain('Dropped, position 4 of 5');
});

test('a mouse drag shows the grabbing hand until the drop, from the handle that holds the pointer, and the open hand after it', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  // The handle itself, not a copy of it in an inert preview.
  const cursorOf = (name: string) =>
    page
      .locator(`${ROOT} button[aria-label="Reorder ${name}"]:not([inert] *)`)
      .evaluate(element => getComputedStyle(element).cursor);
  await page.evaluate(() => {
    const record = window as unknown as {captured: string | null};
    record.captured = null;
    document.addEventListener(
      'gotpointercapture',
      event => {
        record.captured =
          (event.target as Element).getAttribute('aria-label') ?? null;
      },
      true,
    );
  });
  expect(await cursorOf('Owner')).toBe('grab');
  const box = await handleOf(page, 'Owner').boundingBox();
  if (box == null) {
    throw new Error('The Owner handle must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  // A press alone is no drag yet.
  expect(await cursorOf('Owner')).toBe('grab');
  await page.mouse.move(x + 12, y, {steps: 3});
  await page.mouse.move(x + 300, y + 80, {steps: 10});
  // The handle holds the pointer for the drag, so the browser shows its
  // cursor over the whole table, as during a List row's drag.
  expect(
    await page.evaluate(
      () => (window as unknown as {captured: string | null}).captured,
    ),
  ).toBe('Reorder Owner');
  expect(await cursorOf('Owner')).toBe('grabbing');
  expect(await cursorOf('Due')).toBe('grabbing');
  await page.mouse.up();
  await expect(page.getByTestId('order')).toHaveText(
    'title status due owner points',
  );
  expect(await cursorOf('Owner')).toBe('grab');
  expect(await cursorOf('Due')).toBe('grab');
});

test('a drag reads the header cells as it begins, and no box or scroll offset on each move', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  const box = await handleOf(page, 'Owner').boundingBox();
  if (box == null) {
    throw new Error('The handle must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 12, y, {steps: 3});
  // Counts the boxes read while the page handles each pointer move.
  await page.evaluate(() => {
    const reads = {count: 0, isMoving: false};
    (window as unknown as {reads: typeof reads}).reads = reads;
    window.addEventListener(
      'pointermove',
      () => {
        reads.isMoving = true;
      },
      true,
    );
    window.addEventListener('pointermove', () => {
      reads.isMoving = false;
    });
    const read = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      if (reads.isMoving) {
        reads.count += 1;
      }
      return read.call(this);
    };
    const offset = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'scrollLeft',
    );
    Object.defineProperty(Element.prototype, 'scrollLeft', {
      ...offset,
      get(this: Element) {
        if (reads.isMoving) {
          reads.count += 1;
        }
        return offset?.get?.call(this);
      },
    });
  });
  await page.mouse.move(x + 120, y, {steps: 10});
  expect(
    await page.evaluate(
      () => (window as unknown as {reads: {count: number}}).reads.count,
    ),
  ).toBe(0);
  await page.mouse.up();
});

test('a pinned header cell takes the drop where it shows after the table scrolls under it', async ({
  page,
}) => {
  await page.setViewportSize({width: 520, height: 800});
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  const task = page.locator(`${ROOT} thead th[data-column-key="title"]`);
  // Pins the Task column's header cell, as a pinned column's sticks.
  await task.evaluate(cell => {
    Object.assign((cell as HTMLElement).style, {
      position: 'sticky',
      insetInlineStart: '0px',
      zIndex: '2',
    });
  });
  const box = await handleOf(page, 'Owner').boundingBox();
  if (box == null) {
    throw new Error('The handle must render.');
  }
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 12, y, {steps: 3});
  // Owner scrolls under the pinned Task header cell.
  await scrollAreaOf(page).evaluate(area => {
    area.scrollLeft = 240;
  });
  const pinned = await task.boundingBox();
  if (pinned == null) {
    throw new Error('The pinned header cell must render.');
  }
  await page.mouse.move(pinned.x + 200, y, {steps: 5});
  const line = await lineAt(page);
  expect(line?.center).toBeGreaterThanOrEqual(pinned.x - 2);
  expect(line?.center).toBeLessThanOrEqual(pinned.x + 2);
  await page.mouse.up();
  await expect(page.getByTestId('order')).toHaveText(
    'owner title status due points',
  );
});

test('the line beside a pinned header cell stands at its visible inner edge, not under it', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--windowed-columns');
  const pinned = page.locator(`${ROOT} thead th[data-column-key="m1"]`);
  // Pins Metric 1's header cell, as a pinned column's sticks.
  await pinned.evaluate(cell => {
    Object.assign((cell as HTMLElement).style, {
      position: 'sticky',
      insetInlineStart: '0px',
      zIndex: '2',
    });
  });
  // Metric 2's start edge scrolls under Metric 1.
  await scrollAreaOf(page).evaluate(area => {
    area.scrollLeft = 60;
  });
  const box = await handleOf(page, 'Metric 4').boundingBox();
  const edge = await pinned.boundingBox();
  if (box == null || edge == null) {
    throw new Error('The handle and the pinned header cell must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 12, y, {steps: 3});
  // Metric 4's centre to just past Metric 2's: the place before Metric 2.
  await page.mouse.move(x - 220, y, {steps: 10});
  const line = await lineAt(page);
  expect(line?.center).toBeGreaterThanOrEqual(edge.x + edge.width - 2);
  expect(line?.center).toBeLessThanOrEqual(edge.x + edge.width + 2);
  await page.mouse.up();
  await expect(page.getByTestId('order')).toHaveText(/^m1 m4 m2 m3 /);
});

test("the line under a pinned header cell outside the ordered columns, such as the selection column's, stands at its inner edge", async ({
  page,
}) => {
  await openStory(
    page,
    'lab-tabledraganddropcolumns--with-column-settings-selection-and-pinned-column',
  );
  const area = scrollAreaOf(page);
  const selection = page.locator(`${ROOT} thead th`).first();
  // Pins the selection column's header cell alone, and narrows the table so
  // the columns scroll under it.
  await selection.evaluate(cell => {
    Object.assign((cell as HTMLElement).style, {
      position: 'sticky',
      insetInlineStart: '0px',
      zIndex: '3',
    });
  });
  await page
    .locator(`${ROOT} thead th[data-column-key="title"]`)
    .evaluate(cell => {
      (cell as HTMLElement).style.position = 'static';
    });
  await area.evaluate(element => {
    (element as HTMLElement).style.width = '300px';
  });
  const statusLeft = await page
    .locator(`${ROOT} thead th[data-column-key="status"]`)
    .evaluate(cell => (cell as HTMLElement).offsetLeft);
  // Status's start edge scrolls under the selection column's cell.
  await area.evaluate((element, left) => {
    element.scrollLeft = left - 20;
  }, statusLeft);
  const pinned = await selection.boundingBox();
  const due = await page
    .locator(`${ROOT} thead th[data-column-key="due"]`)
    .boundingBox();
  if (pinned == null || due == null) {
    throw new Error('The pinned cell and the Due header must render.');
  }
  await page.mouse.move(due.x + due.width / 2, due.y + due.height / 2);
  const box = await handleOf(page, 'Due').boundingBox();
  if (box == null) {
    throw new Error('The Due handle must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 12, y, {steps: 3});
  // To the place before Status, whose edge the pinned cell covers.
  await page.mouse.move(x - 120, y, {steps: 10});
  const line = await lineAt(page);
  expect(line?.center).toBeGreaterThanOrEqual(pinned.x + pinned.width - 2);
  expect(line?.center).toBeLessThanOrEqual(pinned.x + pinned.width + 2);
  await page.mouse.up();
  await expect(page.getByTestId('order')).toHaveText('title due status points');
});

test("the line under a pinned run that reaches past the middle of the table stands at the run's inner edge", async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--windowed-columns');
  const area = scrollAreaOf(page);
  // Pins Metric 1 to 3 at the left, 0 to 360 px of a 560 px area, so the
  // last pinned cell's centre is past the area's middle.
  await page.evaluate(root => {
    ['m1', 'm2', 'm3'].forEach((key, index) => {
      const cell = document.querySelector<HTMLElement>(
        `${root} thead th[data-column-key="${key}"]`,
      );
      Object.assign(cell?.style ?? {}, {
        position: 'sticky',
        left: `${index * 120}px`,
        zIndex: '3',
      });
    });
  }, ROOT);
  await area.evaluate(element => {
    (element as HTMLElement).style.width = '560px';
    element.scrollLeft = 60;
  });
  const areaBox = await area.boundingBox();
  const box = await handleOf(page, 'Metric 5').boundingBox();
  if (areaBox == null || box == null) {
    throw new Error('The scroll area and the handle must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 12, y, {steps: 3});
  // To the place before Metric 4, whose start edge Metric 3 covers.
  await page.mouse.move(x - 100, y, {steps: 10});
  const line = await lineAt(page);
  expect(line?.center).toBeGreaterThanOrEqual(areaBox.x + 360 - 2);
  expect(line?.center).toBeLessThanOrEqual(areaBox.x + 360 + 2);
  await page.mouse.up();
  await expect(page.getByTestId('order')).toHaveText(/^m1 m2 m3 m5 m4 /);
});

test('after a mouse drag released away from its handle, the first Enter on the handle starts reorder mode', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  const status = handleOf(page, 'Status');
  const box = await status.boundingBox();
  if (box == null) {
    throw new Error('The Status handle must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  // Released over the next column, away from the handle.
  await page.mouse.move(x + 150, y, {steps: 10});
  await page.mouse.up();
  await expect(page.getByTestId('order')).not.toHaveText(
    'title owner status due points',
  );
  await status.focus();
  await page.keyboard.press('Enter');
  await expect(status).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(status).toHaveAttribute('aria-pressed', 'false');
});

test('a second pointer pressed or clicked on another handle during a drag leaves the drag to end and drop', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  const owner = handleOf(page, 'Owner');
  await owner.focus();
  await page.keyboard.press('Enter');
  await expect(owner).toHaveAttribute('aria-pressed', 'true');
  const box = await handleOf(page, 'Status').boundingBox();
  const due = await handleOf(page, 'Due').boundingBox();
  if (box == null || due == null) {
    throw new Error('The handles must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 12, y, {steps: 3});
  // A drag ends reorder mode, as a List's does.
  await expect(owner).toHaveAttribute('aria-pressed', 'false');
  // A pen pressed on Due's handle while the mouse drags Status.
  await page.evaluate(
    ({root, px, py}) => {
      const handle = document.querySelector(
        `${root} button[aria-label="Reorder Due"]`,
      );
      handle?.dispatchEvent(
        new PointerEvent('pointerdown', {
          pointerType: 'pen',
          pointerId: 7,
          isPrimary: false,
          button: 0,
          bubbles: true,
          clientX: px,
          clientY: py,
        }),
      );
    },
    {root: ROOT, px: due.x + due.width / 2, py: due.y + due.height / 2},
  );
  // A click on Due's handle, as a tap's, turns on no reorder mode.
  await page.evaluate(root => {
    document
      .querySelector<HTMLElement>(`${root} button[aria-label="Reorder Due"]`)
      ?.click();
  }, ROOT);
  await expect(handleOf(page, 'Due')).toHaveAttribute('aria-pressed', 'false');
  await page.mouse.move(x + 150, y, {steps: 10});
  await page.mouse.up();
  await expect(page.getByTestId('order')).toHaveText(
    'title owner due status points',
  );
  expect(await lineAt(page)).toBeNull();
});

test('a drag released back on its handle drops the column in its place and turns on no reorder mode', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  const handle = handleOf(page, 'Owner');
  const box = await handle.boundingBox();
  if (box == null) {
    throw new Error('The Owner handle must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y, {steps: 6});
  await page.mouse.move(x, y, {steps: 6});
  // The release on the handle also clicks it.
  await page.mouse.up();
  await expect
    .poll(() => announced(page))
    .toContain('Dropped, position 2 of 5');
  await expect(handle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('order')).toHaveText(
    'title owner status due points',
  );
});

test('the preview copies only the rows in the window when the table scrolls with the page', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  // The window ends inside the second body row.
  const rows = page.locator(`${ROOT} table`).first().locator('tbody tr');
  const second = await rows.nth(1).boundingBox();
  if (second == null) {
    throw new Error('The rows must render.');
  }
  await page.setViewportSize({
    width: 1280,
    height: Math.floor(second.y + second.height - 1),
  });
  const box = await handleOf(page, 'Owner').boundingBox();
  if (box == null) {
    throw new Error('The Owner handle must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y, {steps: 5});
  const copied = await page.evaluate(
    root =>
      document.querySelectorAll<HTMLTableElement>(`${root} table`)[1]?.rows
        .length ?? 0,
    ROOT,
  );
  await page.mouse.up();
  // The header and the two body rows in the window.
  expect(copied).toBe(3);
  expect(await rows.count()).toBeGreaterThan(3);
});

test("a copied cell below a row the column has no cell in, such as a group row, stands at its own row's place", async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  // A group row, one cell across every column, before the second body row.
  await page.evaluate(root => {
    const table = document.querySelector<HTMLTableElement>(`${root} table`);
    const body = table?.tBodies[0];
    const columns = table?.tHead?.rows[0].cells.length ?? 1;
    if (body == null || body.rows.length < 2) {
      throw new Error('The rows must render.');
    }
    const group = document.createElement('tr');
    const cell = group.insertCell();
    cell.colSpan = columns;
    cell.style.blockSize = '48px';
    cell.textContent = 'Group';
    body.insertBefore(group, body.rows[1]);
  }, ROOT);
  const box = await handleOf(page, 'Owner').boundingBox();
  if (box == null) {
    throw new Error('The Owner handle must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y, {steps: 5});
  const tops = await page.evaluate(root => {
    const [table, ...copies] = Array.from(
      document.querySelectorAll<HTMLTableElement>(`${root} table`),
    );
    const header = Array.from(table.tHead?.rows[0].cells ?? []).find(cell =>
      cell.textContent?.includes('Owner'),
    );
    const index = header?.cellIndex ?? -1;
    const copied = copies.flatMap(copy =>
      Array.from(copy.rows, row => ({
        text: row.textContent?.trim(),
        top: Math.round(row.getBoundingClientRect().top),
      })),
    );
    const placed = copied.map(({text}) => {
      const row = Array.from(table.rows).find(
        candidate => candidate.cells[index]?.textContent?.trim() === text,
      );
      return Math.round(row?.getBoundingClientRect().top ?? -1);
    });
    return {copied: copied.map(({top}) => top), placed, count: copied.length};
  }, ROOT);
  await page.mouse.up();
  expect(tops.count).toBeGreaterThan(2);
  expect(tops.copied).toEqual(tops.placed);
});

test('the preview keeps the leaf and its own cells under grouped headers and spanning rows', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  const source = await page.evaluate(root => {
    const table = document.querySelector<HTMLTableElement>(`${root} table`);
    if (table == null || table.tHead == null) {
      throw new Error('The source table needs a header.');
    }
    const head = table.tHead;
    const leaf = head.rows[0];
    const groupHeader = head.insertRow(0);
    const group = document.createElement('th');
    group.colSpan = 2;
    group.textContent = 'People';
    groupHeader.append(group);
    for (const label of ['Group above Status', 'Schedule', 'Effort']) {
      const cell = document.createElement('th');
      cell.textContent = label;
      groupHeader.append(cell);
    }
    const body = table.tBodies[0];
    const first = body.rows[0];
    const status = first.cells[2];
    first.cells[0].colSpan = 2;
    first.deleteCell(1);
    const groupRow = body.insertRow(1);
    groupRow.insertCell().colSpan = leaf.cells.length;
    return [leaf.cells[2].textContent?.trim(), status.textContent?.trim()];
  }, ROOT);
  const handle = await handleOf(page, 'Status').boundingBox();
  if (handle == null) {
    throw new Error('The Status handle must render.');
  }
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y, {steps: 3});
  const during = await page.evaluate(root => {
    const [table, ...copies] = Array.from(
      document.querySelectorAll<HTMLTableElement>(`${root} table`),
    );
    if (table?.tHead == null) {
      throw new Error('The drag must keep the original table header.');
    }
    const status = table.tBodies[0].rows[0].cells[1];
    return {
      copied: copies.flatMap(copy =>
        Array.from(copy.rows, row => row.textContent?.trim()),
      ),
      status: status.style.opacity,
      next:
        status.nextElementSibling instanceof HTMLElement
          ? status.nextElementSibling.style.opacity
          : null,
      group: table.tHead.rows[0].cells[2].style.opacity,
    };
  }, ROOT);
  expect(during.copied.slice(0, 2)).toEqual(source);
  expect(during).toMatchObject({status: '0.6', next: '', group: ''});
  await page.mouse.up();
  await expect(page.locator(`${ROOT} table`)).toHaveCount(1);
});

test("the drop line stands above the preview, and the preview and the line stop at the table's end, so the scroll area keeps its width", async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  const area = scrollAreaOf(page);
  const widthBefore = await area.evaluate(element => element.scrollWidth);
  const box = await handleOf(page, 'Due').boundingBox();
  if (box == null) {
    throw new Error('The Due handle must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  // Due far past Points, the last column: the line marks the table's end.
  await page.mouse.move(x + 400, y, {steps: 8});
  const during = await page.evaluate(root => {
    const [table, copy] = Array.from(
      document.querySelectorAll<HTMLTableElement>(`${root} table`),
    );
    const line = table.previousElementSibling as HTMLElement;
    const tableBox = table.getBoundingClientRect();
    const copyBox = copy.getBoundingClientRect();
    const lineBox = line.getBoundingClientRect();
    return {
      isLineShown: !line.hidden,
      lineEnd: Math.round(lineBox.right),
      lineZ: Number(getComputedStyle(line).zIndex),
      copyZ: Number(getComputedStyle(copy).zIndex),
      copyEnd: Math.round(copyBox.right),
      tableEnd: Math.round(tableBox.right),
    };
  }, ROOT);
  const widthDuring = await area.evaluate(element => element.scrollWidth);
  await page.mouse.up();
  expect(during.lineZ).toBeGreaterThan(during.copyZ);
  expect(during.copyEnd).toBeLessThanOrEqual(during.tableEnd);
  expect(during.isLineShown).toBe(true);
  expect(during.lineEnd).toBeLessThanOrEqual(during.tableEnd);
  expect(widthDuring).toBe(widthBefore);
});

test("a drag dims the column's cells and moves a preview of them, with their widths and row heights, with the pointer; the drop removes it", async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  const box = await handleOf(page, 'Owner').boundingBox();
  if (box == null) {
    throw new Error('The Owner handle must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 12, y, {steps: 3});
  const start = await page.evaluate(
    root =>
      document.querySelectorAll(`${root} table`)[1]?.getBoundingClientRect()
        .left ?? null,
    ROOT,
  );
  await page.mouse.move(x + 112, y, {steps: 10});
  const during = await page.evaluate(root => {
    const [table, preview] = Array.from(
      document.querySelectorAll<HTMLTableElement>(`${root} table`),
    );
    const header = Array.from(table.tHead?.rows[0].cells ?? []).find(cell =>
      cell.textContent?.includes('Owner'),
    );
    if (preview == null || header == null) {
      return null;
    }
    const source = Array.from(table.rows).map(
      row => row.cells[header.cellIndex],
    );
    return {
      hidden: preview.getAttribute('aria-hidden'),
      inert: preview.inert,
      opacity: getComputedStyle(preview).opacity,
      left: preview.getBoundingClientRect().left,
      text: Array.from(preview.rows).map(row => row.textContent?.trim()),
      sourceText: source.map(cell => cell.textContent?.trim()),
      widths: Array.from(preview.rows).map(row =>
        Math.round(row.cells[0].getBoundingClientRect().width),
      ),
      sourceWidths: source.map(cell =>
        Math.round(cell.getBoundingClientRect().width),
      ),
      heights: Array.from(preview.rows).map(row =>
        Math.round(row.getBoundingClientRect().height),
      ),
      sourceHeights: source.map(cell =>
        Math.round(cell.parentElement?.getBoundingClientRect().height ?? 0),
      ),
      sourceOpacity: source.map(cell => getComputedStyle(cell).opacity),
    };
  }, ROOT);
  expect(during).not.toBeNull();
  expect(during?.hidden).toBe('true');
  expect(during?.inert).toBe(true);
  expect(during?.opacity).toBe('0.6');
  expect(during?.text).toEqual(during?.sourceText);
  expect(during?.widths).toEqual(during?.sourceWidths);
  expect(during?.heights).toEqual(during?.sourceHeights);
  expect(new Set(during?.sourceOpacity)).toEqual(new Set(['0.6']));
  // It follows the pointer's 100 px.
  expect((during?.left ?? 0) - (start ?? 0)).toBeCloseTo(100, -1);
  await page.mouse.up();
  await expect(page.locator(`${ROOT} table`)).toHaveCount(1);
  const after = await page.evaluate(root => {
    const table = document.querySelector<HTMLTableElement>(`${root} table`);
    return Array.from(table?.rows ?? []).flatMap(row =>
      Array.from(row.cells).map(cell => getComputedStyle(cell).opacity),
    );
  }, ROOT);
  expect(new Set(after)).toEqual(new Set(['1']));
});

test('reorder mode moves a column by keyboard, keeps the focus on its handle, shows the hint and a line at the edge it came in through, and announces each place', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--default');
  const handle = handleOf(page, 'Owner');
  await handle.focus();
  await page.keyboard.press('Space');
  await expect(handle).toHaveAttribute('aria-pressed', 'true');
  for (const name of ['Move left', 'Move right', 'Done']) {
    await expect(page.getByRole('button', {name, exact: true})).toBeVisible();
  }
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('order')).toHaveText(
    'title status owner due points',
  );
  await expect(handle).toBeFocused();
  await expect
    .poll(() => announced(page))
    .toContain('Owner, position 3 of 5, after Status, before Due');
  const owner = (await headers(page))[2];
  expect((await lineAt(page))?.center).toBeLessThanOrEqual(owner.left + 2);
  // The hint's Move right does what the key does.
  await page.getByRole('button', {name: 'Move right', exact: true}).click();
  await expect(page.getByTestId('order')).toHaveText(
    'title status due owner points',
  );
  await expect(handle).toBeFocused();
  // A move toward the start moves the focused cell itself.
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('order')).toHaveText(
    'title status owner due points',
  );
  await expect(handle).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(handle).toHaveAttribute('aria-pressed', 'false');
  expect(await lineAt(page)).toBeNull();
  await expect
    .poll(() => announced(page))
    .toContain('Done, Owner at position 4 of 5');
});

test('in right-to-left, Left moves a column toward the end', async ({page}) => {
  await openStory(
    page,
    'lab-tabledraganddropcolumns--default',
    '&globals=direction:rtl',
  );
  const handle = handleOf(page, 'Owner');
  await handle.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('order')).toHaveText(
    'title status owner due points',
  );
  // Owner sits to the left of Status, which is before it in the order.
  const cells = await headers(page);
  const status = cells.find(cell => cell.text === 'Status');
  const owner = cells.find(cell => cell.text === 'Owner');
  expect(owner?.right).toBeLessThanOrEqual((status?.left ?? 0) + 1);
});

test("in right-to-left, the hint's Move left sits left of Move right, and Done follows the reading order", async ({
  page,
}) => {
  await openStory(
    page,
    'lab-tabledraganddropcolumns--default',
    '&globals=direction:rtl',
  );
  await handleOf(page, 'Owner').focus();
  await page.keyboard.press('Enter');
  // A button that does not show has no box, and NaN fails each comparison.
  const boxOf = async (name: string) =>
    (await page.getByRole('button', {name, exact: true}).boundingBox()) ?? {
      x: NaN,
      width: NaN,
    };
  const left = await boxOf('Move left');
  const right = await boxOf('Move right');
  const done = await boxOf('Done');
  expect(left.x + left.width).toBeLessThanOrEqual(right.x + 1);
  // Done ends the hint in the reading direction: on its left.
  expect(done.x + done.width).toBeLessThanOrEqual(left.x + 1);
});

test('with column settings, a pinned column the reorderable keeps bounds the moves and stays pinned, and the selection column takes no part', async ({
  page,
}) => {
  await openStory(
    page,
    'lab-tabledraganddropcolumns--with-column-settings-selection-and-pinned-column',
  );
  await expect(
    page.locator(`${ROOT} button[aria-label="Reorder Task"]`),
  ).toHaveCount(0);
  const handle = handleOf(page, 'Status');
  await handle.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => announced(page)).toContain("Can't move past Task");
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('order')).toHaveText('title due status points');
  await expect
    .poll(() => announced(page))
    .toContain('Status, position 3 of 4, after Due, before Points');
  await page.keyboard.press('Escape');
  const task = page.locator(`${ROOT} thead th`, {hasText: 'Task'});
  const pinnedAt = (await task.boundingBox())?.x;
  await scrollAreaOf(page).evaluate(area => {
    area.scrollLeft = 200;
  });
  await expect
    .poll(() => scrollAreaOf(page).evaluate(area => area.scrollLeft))
    .toBeGreaterThan(0);
  expect((await task.boundingBox())?.x).toBe(pinnedAt);
});

test('a handle the reorderable reveals shows while its header cell is hovered or holds the focus', async ({
  page,
}) => {
  await openStory(
    page,
    'lab-tabledraganddropcolumns--with-column-settings-selection-and-pinned-column',
  );
  const handle = handleOf(page, 'Status');
  await page.mouse.move(0, 400);
  await expect(handle).toHaveCSS('opacity', '0');
  await page.locator(`${ROOT} thead th`, {hasText: 'Status'}).hover();
  await expect(handle).toHaveCSS('opacity', '1');
  await page.mouse.move(0, 400);
  await expect(handle).toHaveCSS('opacity', '0');
  await handle.focus();
  await expect(handle).toHaveCSS('opacity', '1');
});

test('windowed columns stay windowed; reorder mode keeps a moving column in view and names unmounted neighbours, and a drag near the edge scrolls and drops past the columns mounted at its start', async ({
  page,
}) => {
  await openStory(page, 'lab-tabledraganddropcolumns--windowed-columns');
  const mounted = () => page.locator(`${ROOT} thead th`).count();
  expect(await mounted()).toBeLessThan(20);
  const handle = handleOf(page, 'Metric 2');
  await handle.focus();
  await page.keyboard.press('Enter');
  for (let move = 0; move < 9; move++) {
    await page.keyboard.press('ArrowRight');
  }
  await expect
    .poll(() => announced(page))
    .toContain(
      'Metric 2, position 11 of 60, after Metric 11, before Metric 12',
    );
  await expect(handle).toBeFocused();
  await expect(handle).toBeInViewport();
  await page.keyboard.press('Escape');
  expect(await mounted()).toBeLessThan(20);

  await scrollAreaOf(page).evaluate(area => {
    area.scrollLeft = 0;
  });
  const mountedAtStart = await mounted();
  const first = handleOf(page, 'Metric 1');
  const box = await first.boundingBox();
  const area = await scrollAreaOf(page).boundingBox();
  if (box == null || area == null) {
    throw new Error('The handle and the scroll area must render.');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 12, y, {steps: 3});
  await page.mouse.move(area.x + area.width - 8, y, {steps: 20});
  // List's autoscroll speed: past several columns mounted at the start.
  await expect
    .poll(() => scrollAreaOf(page).evaluate(element => element.scrollLeft), {
      timeout: 10_000,
    })
    .toBeGreaterThan(1600);
  await page.mouse.move(area.x + area.width / 2, y, {steps: 5});
  await page.mouse.up();
  await expect
    .poll(() => announced(page))
    .toMatch(/Dropped, position (\d+) of 60/);
  const position = Number(
    /Dropped, position (\d+) of 60/.exec(await announced(page))?.[1],
  );
  // Past the columns mounted when the drag began.
  expect(position).toBeGreaterThan(mountedAtStart);
  expect(await mounted()).toBeLessThan(20);
});

test.describe('on a touch screen', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: {width: 390, height: 844},
    deviceScaleFactor: 3,
  });

  test('a finger held still on a handle drags its column sideways and leaves the handle to start reorder mode, and a flick drags none', async ({
    context,
    page,
  }) => {
    await openStory(page, 'lab-tabledraganddropcolumns--default');
    // Replace only the header section. The scroll area and the handles stay
    // mounted, so a hold must not depend on the old thead.
    await page.locator(`${ROOT} thead`).evaluate(head => {
      const replacement = head.cloneNode(false) as HTMLTableSectionElement;
      replacement.append(...head.childNodes);
      head.replaceWith(replacement);
    });
    // The Task column scrolls away, so the drag stays clear of the edges.
    await scrollAreaOf(page).evaluate(area => {
      area.scrollLeft = 240;
    });
    const box = await handleOf(page, 'Owner').boundingBox();
    const owner = await page
      .locator(`${ROOT} thead th`, {hasText: 'Owner'})
      .boundingBox();
    const status = await page
      .locator(`${ROOT} thead th`, {hasText: 'Status'})
      .boundingBox();
    if (box == null || owner == null || status == null) {
      throw new Error('The handle and the headers must render.');
    }
    const cdp = await context.newCDPSession(page);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      points: Array<{x: number; y: number}>,
    ) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(point => ({...point, id: 1})),
      });
    // To the centre of Status, the place the drop takes.
    const distance = owner.width / 2 + status.width / 2;
    // The hold claims the drag after the content-touch delay.
    await touch('touchStart', [{x, y}]);
    await page.waitForTimeout(700);
    for (let step = 1; step <= 10; step++) {
      await touch('touchMove', [{x: x + (distance * step) / 10, y}]);
    }
    await expect(page.getByTestId('order')).toHaveText(
      'title owner status due points',
    );
    await touch('touchEnd', []);
    await expect(page.getByTestId('order')).toHaveText(
      'title status owner due points',
    );
    // After the drag, a tap on its handle turns on reorder mode, and another
    // turns it off.
    const ownerHandle = handleOf(page, 'Owner');
    await ownerHandle.evaluate(element => (element as HTMLElement).click());
    await expect(ownerHandle).toHaveAttribute('aria-pressed', 'true');
    await ownerHandle.evaluate(element => (element as HTMLElement).click());
    await expect(ownerHandle).toHaveAttribute('aria-pressed', 'false');
    // A flick that starts on a handle scrolls the table and moves no column.
    const flick = await handleOf(page, 'Owner').boundingBox();
    if (flick == null) {
      throw new Error('The handle must render.');
    }
    const from = flick.x + flick.width / 2;
    const at = flick.y + flick.height / 2;
    const before = await scrollAreaOf(page).evaluate(area => area.scrollLeft);
    await touch('touchStart', [{x: from, y: at}]);
    for (let step = 1; step <= 4; step++) {
      await touch('touchMove', [{x: from - (distance * step) / 4, y: at}]);
    }
    await touch('touchEnd', []);
    await expect
      .poll(() => scrollAreaOf(page).evaluate(area => area.scrollLeft))
      .not.toBe(before);
    await expect(page.getByTestId('order')).toHaveText(
      'title status owner due points',
    );
  });
});
