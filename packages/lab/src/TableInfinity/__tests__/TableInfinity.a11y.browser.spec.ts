// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/lab/(src/TableInfinity/|blocks/InfinityTableShowcase)|apps/storybook/stories/InfinityTable\.stories\.tsx)

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
import {openStory, withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

test('replaces both windows while keeping the header aligned with the visible body', async ({
  page,
}) => {
  await openStory(page, storybook(), 'lab-infinitytable--archive');
  const jump = page.getByRole('button', {name: 'Middle'});
  await jump.press('Enter');
  const viewport = page.getByRole('group', {name: 'Table viewport'});
  await expect(
    page.getByText('R500000001 C500001', {exact: true}),
  ).toBeInViewport({ratio: 0.99});
  await expect(jump).toBeFocused();
  await viewport.hover();

  const readPosition = () =>
    viewport.evaluate(node => {
      const table = node.querySelector('table');
      const head = table?.tHead?.rows[0];
      const body = table?.tBodies[0];
      if (!head || !body) {
        return null;
      }
      const top = head.getBoundingClientRect().bottom;
      const left = node.getBoundingClientRect().left;
      const row = [...body.rows].find(
        item => item.getBoundingClientRect().bottom > top,
      );
      const cell =
        row &&
        [...row.cells].find(item => item.getBoundingClientRect().right > left);
      const column = cell?.getAttribute('aria-colindex');
      const heading = [...head.cells].find(
        item => item.getAttribute('aria-colindex') === column,
      );
      if (!row || !cell || !heading) {
        return null;
      }
      const rect = cell.getBoundingClientRect();
      return {
        y:
          (Number(row.getAttribute('aria-rowindex')) - 2) * 32 +
          top -
          row.getBoundingClientRect().top,
        x: (Number(column) - 1) * 184 + left - rect.left,
        alignment: heading.getBoundingClientRect().left - rect.left,
        native: [node.scrollLeft, node.scrollTop],
      };
    });
  let x = 92_000_000;
  let y = 16_000_000_000;
  for (const [dx, dy] of [
    [23, 19],
    [743, 275],
    [-79, -37],
    [-790, -301],
  ] as const) {
    await page.mouse.wheel(dx, dy);
    x += dx;
    y += dy;
    await expect
      .poll(readPosition)
      .toEqual({x, y, alignment: 0, native: [0, 0]});
  }
  expect(await viewport.locator('tbody td').count()).toBeLessThanOrEqual(228);
  await page.getByRole('button', {name: 'Last'}).click();
  await expect(
    page.getByText('R1000000000 C1000000', {exact: true}),
  ).toBeInViewport({ratio: 0.99});
});

test('inherits RTL for keyboard, wheel, and scrollbar drag', async ({page}) => {
  await openStory(page, storybook(), 'lab-infinitytable--rtl');
  const viewport = page.getByRole('group', {name: 'Table viewport'});
  await expect(viewport).toHaveCSS('direction', 'rtl');
  const horizontal = page.getByRole('scrollbar', {name: 'Scroll columns'});
  await horizontal.press('ArrowLeft');
  await expect(horizontal).toHaveAttribute('aria-valuenow', '1');
  await expect(
    page.getByRole('scrollbar', {name: 'Scroll rows'}),
  ).toHaveAttribute('aria-valuenow', '0');
  await horizontal.press('End');
  await expect(
    page.getByRole('columnheader', {name: 'Column 1000000'}),
  ).toBeInViewport({ratio: 0.99});
  await expect(horizontal).toBeFocused();
  await horizontal.press('Home');
  await expect(
    page.getByRole('columnheader', {name: 'Column 1', exact: true}),
  ).toBeInViewport({ratio: 0.99});
  await viewport.hover();
  await page.mouse.wheel(-184, 0);
  await expect(horizontal).toHaveAttribute('aria-valuenow', '1');
  const thumb = await horizontal.boundingBox();
  if (!thumb) {
    throw new Error('The horizontal scrollbar thumb is not visible.');
  }
  await page.mouse.move(thumb.x + thumb.width / 2, thumb.y + thumb.height / 2);
  await page.mouse.down();
  await page.mouse.move(thumb.x - 552, thumb.y + thumb.height / 2);
  await page.mouse.up();
  await expect(
    page.getByRole('columnheader', {name: 'Column 1000000'}),
  ).toBeInViewport({ratio: 0.99});
  await expect(horizontal).toBeFocused();
});

test('sizes rows and columns by index or by a measured column, keeping the header aligned', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await openStory(page, storybook(), 'lab-infinitytable--sizes');
  const viewport = page.getByRole('group', {name: 'Table viewport'});
  // Each visible row's height must match its mode: 32 px, its index's size, or its measured copy.
  const readLayout = (sizing = 'By index') =>
    viewport.evaluate((node, mode) => {
      const table = node.querySelector('table');
      const head = table?.tHead?.rows[0];
      if (!table || !head) {
        return null;
      }
      const box = node.getBoundingClientRect();
      const headBottom = head.getBoundingClientRect().bottom;
      let alignment = 0;
      let misfit = 0;
      const heights: string[] = [];
      // Rows with an empty or one-line note must be one line plus padding tall.
      let lineMismatch = 0;
      for (const row of table.tBodies[0].rows) {
        const rect = row.getBoundingClientRect();
        if (rect.bottom <= headBottom || rect.top >= box.bottom) {
          continue;
        }
        const index = Number(row.getAttribute('aria-rowindex')) - 2;
        heights.push(`${index + 2}:${Math.round(rect.height)}`);
        const copy = row.cells[row.cells.length - 1];
        if (mode === 'Measured') {
          if (copy.getAttribute('aria-hidden') !== 'true') {
            misfit++;
          }
          const note = copy.textContent ?? '';
          if (note === '' || /(Short note|Two words)\.$/.test(note)) {
            const style = getComputedStyle(copy);
            const oneLine =
              parseFloat(style.lineHeight) +
              parseFloat(style.paddingTop) +
              parseFloat(style.paddingBottom) +
              parseFloat(style.borderTopWidth) +
              parseFloat(style.borderBottomWidth);
            if (Math.abs(rect.height - Math.max(16, oneLine)) > 1) {
              lineMismatch++;
            }
          }
        }
        const expected =
          mode === 'Fixed'
            ? 32
            : mode === 'By index'
              ? [32, 48, 72][index % 3]
              : Math.max(16, copy.getBoundingClientRect().height);
        if (Math.abs(rect.height - expected) > 1) {
          misfit++;
        }
        for (const cell of row.cells) {
          const cellRect = cell.getBoundingClientRect();
          if (
            cell.getAttribute('aria-hidden') === 'true' ||
            cellRect.right <= box.left ||
            cellRect.left >= box.right
          ) {
            continue;
          }
          const heading = head.querySelector(
            `[aria-colindex="${cell.getAttribute('aria-colindex')}"]`,
          );
          if (heading) {
            const headingRect = heading.getBoundingClientRect();
            alignment = Math.max(
              alignment,
              Math.abs(headingRect.left - cellRect.left),
              Math.abs(headingRect.width - cellRect.width),
            );
          }
        }
      }
      return {alignment, misfit: misfit + lineMismatch, heights};
    }, sizing);

  await page.getByRole('radio', {name: 'By index'}).click();
  await expect
    .poll(async () => (await readLayout())?.heights.slice(0, 3))
    .toEqual(['2:32', '3:48', '4:72']);

  for (const sizing of ['By index', 'Measured', 'Fixed']) {
    await page.getByRole('radio', {name: sizing}).click();
    await viewport.hover();
    for (const [dx, dy] of [
      [0, 137],
      [233, 0],
      [-40, -95],
    ] as const) {
      await page.mouse.wheel(dx, dy);
    }
    await expect
      .poll(async () => {
        const layout = await readLayout(sizing);
        return layout && {alignment: layout.alignment, misfit: layout.misfit};
      })
      .toEqual({alignment: 0, misfit: 0});
    await page.getByRole('button', {name: 'Middle'}).click();
    await expect
      .poll(async () => {
        const layout = await readLayout(sizing);
        return layout && {alignment: layout.alignment, misfit: layout.misfit};
      })
      .toEqual({alignment: 0, misfit: 0});
  }
  expect(errors).toEqual([]);
});

test('paints the header over the rows that scroll under it', async ({page}) => {
  await openStory(page, storybook(), 'lab-infinitytable--archive');
  const viewport = page.getByRole('group', {name: 'Table viewport'});
  await viewport.hover();
  await page.mouse.wheel(0, 150);
  await expect(page.getByText('R1 C1', {exact: true})).not.toBeInViewport();
  // A point inside each visible header cell hits that cell, not a body row
  // drawn under it.
  const hits = await viewport.evaluate(node => {
    const head = node.querySelector('thead tr');
    const box = node.getBoundingClientRect();
    return Array.from(head?.children ?? [])
      .map(cell => cell.getBoundingClientRect())
      .filter(rect => rect.left >= box.left && rect.right <= box.right)
      .map(rect => {
        const hit = document.elementFromPoint(
          rect.left + 8,
          rect.top + rect.height / 2,
        );
        return hit?.closest('th, td')?.tagName ?? null;
      });
  });
  expect(hits.length).toBeGreaterThan(0);
  expect(hits.every(tag => tag === 'TH')).toBe(true);
});
