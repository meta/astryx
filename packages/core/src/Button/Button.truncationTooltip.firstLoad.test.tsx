// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Button.truncationTooltip.firstLoad.test.tsx
 * @input Uses vitest, @testing-library/react, and fresh copies of Button and
 *   Tooltip
 * @output Tests that a cut Button label yields to the app's Tooltip on that
 *   Button when that Tooltip is the first on the page, before any tooltip
 *   layer code has loaded
 * @position Testing. The shared test setup loads the tooltip layer code before
 *   each file; this file imports fresh modules so the code starts unloaded.
 */

import type {ComponentType, ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type * as RtlModule from '@testing-library/react';

const LABEL = 'Save and continue to the next step';
const OTHER = 'Saves your draft';

let rtl: typeof RtlModule;
let Button: ComponentType<{label: string}>;
let Tooltip: ComponentType<{
  content: ReactNode;
  delay?: number;
  isEnabled?: boolean;
  children: ReactNode;
}>;
let isTooltipLayerLoaded: () => boolean;
let restoreWidths: (() => void) | null = null;

/**
 * Makes an element whose text is the long label report content wider than its
 * box, as a cut label is. Other labels fit.
 */
function cutTheLongLabel(): () => void {
  const proto = window.HTMLElement.prototype;
  const scrollWidth = Object.getOwnPropertyDescriptor(proto, 'scrollWidth');
  const offsetWidth = Object.getOwnPropertyDescriptor(proto, 'offsetWidth');
  Object.defineProperty(proto, 'scrollWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.textContent?.includes(LABEL) === true ? 400 : 100;
    },
  });
  Object.defineProperty(proto, 'offsetWidth', {
    configurable: true,
    get: () => 100,
  });
  return () => {
    if (scrollWidth) {
      Object.defineProperty(proto, 'scrollWidth', scrollWidth);
    }
    if (offsetWidth) {
      Object.defineProperty(proto, 'offsetWidth', offsetWidth);
    }
  };
}

beforeEach(async () => {
  vi.resetModules();
  rtl = await import('@testing-library/react');
  ({Button} = await import('./Button'));
  ({Tooltip} = await import('../Tooltip/Tooltip'));
  ({isTooltipLayerLoaded} = await import('../Tooltip/tooltipTrigger'));
  restoreWidths = cutTheLongLabel();
  // Focus counts as keyboard focus only after a key press.
  rtl.fireEvent.keyDown(document.body, {key: 'Tab'});
  const realMatches = Element.prototype.matches;
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
    this: Element,
    selector: string,
  ) {
    return selector === ':focus-visible'
      ? true
      : realMatches.call(this, selector);
  });
});

afterEach(() => {
  rtl.cleanup();
  restoreWidths?.();
  restoreWidths = null;
  vi.restoreAllMocks();
});

/**
 * Renders a Button whose label fits beside the case, and keyboard-focuses it
 * first. That focus loads the cut-text code but no tooltip layer code, so the
 * cut Button's focus decides at once, before any layer code can load.
 */
async function renderAfterAFittingButton(ui: ReactNode): Promise<void> {
  rtl.render(
    <>
      <Button label="OK" />
      {ui}
    </>,
  );
  rtl.act(() => {
    rtl.screen.getByRole('button', {name: 'OK'}).focus();
  });
  await rtl.act(async () => {
    await vi.dynamicImportSettled();
  });
  expect(isTooltipLayerLoaded()).toBe(false);
}

/** Focuses the cut Button from the keyboard and lets every tooltip appear. */
async function focusCutButton(): Promise<HTMLElement[]> {
  rtl.fireEvent.keyDown(document.body, {key: 'Tab'});
  rtl.act(() => {
    rtl.screen.getByRole('button', {name: LABEL}).focus();
  });
  await rtl.act(async () => {
    await vi.dynamicImportSettled();
    await new Promise(resolve => setTimeout(resolve, 600));
  });
  return rtl.screen.queryAllByRole('tooltip', {hidden: true});
}

describe('a cut Button label and the first tooltip on the page', () => {
  it("yields to the app's Tooltip that repeats the label, before the layer code loads", async () => {
    await renderAfterAFittingButton(
      <Tooltip content={LABEL} delay={0}>
        <Button label={LABEL} />
      </Tooltip>,
    );
    const tooltips = await focusCutButton();
    // The app's tooltip shows; the cut label adds no second one.
    expect(tooltips).toHaveLength(1);
    expect(tooltips[0]).toHaveTextContent(LABEL);
  });

  it("yields to the app's Tooltip with other text, before the layer code loads", async () => {
    await renderAfterAFittingButton(
      <Tooltip content={OTHER} delay={0}>
        <Button label={LABEL} />
      </Tooltip>,
    );
    const tooltips = await focusCutButton();
    expect(tooltips).toHaveLength(1);
    expect(tooltips[0]).toHaveTextContent(OTHER);
  });

  it("shows the cut label when the app's Tooltip is turned off, before the layer code loads", async () => {
    await renderAfterAFittingButton(
      <Tooltip content={OTHER} isEnabled={false}>
        <Button label={LABEL} />
      </Tooltip>,
    );
    const tooltips = await focusCutButton();
    expect(tooltips).toHaveLength(1);
    expect(tooltips[0]).toHaveTextContent(LABEL);
  });
});
