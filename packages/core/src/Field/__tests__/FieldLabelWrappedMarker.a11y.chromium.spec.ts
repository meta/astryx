// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^(packages/core/src/Field/|apps/storybook/stories/(Switch|Field)\.stories)

/**
 * @file FieldLabelWrappedMarker.a11y.chromium.spec.ts
 * @input Storybook stories core-switch--required and core-field--required-field
 *   with a long label, in a 220 px viewport, left-to-right and right-to-left
 * @output A wrapped label keeps its "∙ Required" marker on one line, on the
 *   label text's last line and after it, and the control's accessible name
 *   keeps a space between the label and the marker.
 * @position Real-browser check: jsdom lays out no lines.
 */

import {expect, test} from '@astryxdesign/a11y-spec/playwright';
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

test.afterAll(async () => storybook?.close());

const cases = [
  {
    story: 'core-switch--required',
    label: 'Accept the terms and conditions',
    role: 'switch',
    direction: 'ltr',
  },
  {
    story: 'core-field--required-field',
    label: 'Username for your team workspace',
    role: 'textbox',
    direction: 'ltr',
  },
  {
    story: 'core-switch--required',
    label: 'Accept the terms and conditions',
    role: 'switch',
    direction: 'rtl',
  },
] as const;

for (const item of cases) {
  test(`${item.story}, ${item.direction}: a wrapped label keeps its marker after the last word`, async ({
    page,
  }) => {
    await page.setViewportSize({width: 220, height: 400});
    const args = `label:${item.label.replaceAll(' ', '+')}`;
    await page.goto(
      `${storybook.origin}/iframe.html?id=${item.story}&viewMode=story&args=${args}&globals=direction:${item.direction}`,
    );
    await expect(page.getByRole(item.role)).toHaveAccessibleName(
      `${item.label} Required`,
    );

    const measure = await page
      .locator('.astryx-field-label')
      .first()
      .evaluate((element, labelText) => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const texts: Text[] = [];
        while (walker.nextNode()) {
          texts.push(walker.currentNode as Text);
        }
        const rectsOf = (node: Text | undefined) => {
          if (node == null) {
            return [];
          }
          const range = document.createRange();
          range.selectNodeContents(node);
          return Array.from(range.getClientRects()).filter(
            rect => rect.width > 0,
          );
        };
        const labelLines = rectsOf(texts.find(t => t.data === labelText));
        const dot = rectsOf(texts.find(t => t.data.includes('∙')));
        const status = rectsOf(texts.find(t => t.data.trim() === 'Required'));
        const lastLine = labelLines.reduce<DOMRect | null>(
          (last, rect) =>
            last == null || rect.bottom > last.bottom ? rect : last,
          null,
        );
        const onLastLine = (rect: DOMRect) =>
          lastLine != null &&
          rect.top < lastLine.bottom &&
          rect.bottom > lastLine.top;
        const rtl = getComputedStyle(element).direction === 'rtl';
        return {
          labelLineCount: new Set(labelLines.map(rect => Math.round(rect.top)))
            .size,
          statusRectCount: status.length,
          markerOnLastLine:
            dot.length === 1 &&
            status.length === 1 &&
            onLastLine(dot[0]) &&
            onLastLine(status[0]),
          markerAfterText:
            lastLine != null &&
            dot.length === 1 &&
            (rtl
              ? dot[0].right <= lastLine.left + 0.5
              : dot[0].left >= lastLine.right - 0.5),
        };
      }, item.label);

    expect(measure.labelLineCount, 'the label text wraps').toBeGreaterThan(1);
    expect(measure.statusRectCount, 'the marker stays on one line').toBe(1);
    expect(
      measure.markerOnLastLine,
      'the marker sits on the label text’s last line',
    ).toBe(true);
    expect(measure.markerAfterText, 'the marker follows the text').toBe(true);
  });
}
