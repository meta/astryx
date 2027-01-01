// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DropdownMenuSubMenu.hitArea.test.tsx
 * @input Vitest, Testing Library, a compact touch screen stubbed through
 *   matchMedia, stubbed row rects and a stubbed `document.elementsFromPoint`
 * @output Checks that the drill-in Back row carries the shared touch band and
 *   that a tap on its band that lies on the next row goes to that row.
 * @position Test for DropdownMenuSubMenu's Back row hit area wiring.
 *   touchHitArea.test.tsx checks the press check itself.
 */

import * as stylex from '@stylexjs/stylex';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {COMPACT_TOUCH_PRESENTATION_QUERY} from '../hooks/useAdaptivePresentation';
import {touchHitAreaStyles} from '../internal/touchHitArea.stylex';
import {DropdownMenu} from './DropdownMenu';
import {DropdownMenuItem} from './DropdownMenuItem';
import {DropdownMenuSubMenu} from './DropdownMenuSubMenu';

function stubCompactTouch() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches:
        query === COMPACT_TOUCH_PRESENTATION_QUERY ||
        query.includes('pointer: coarse'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

function rect(top: number) {
  const box = {left: 0, top, right: 300, bottom: top + 32};
  return {...box, x: 0, y: top, width: 300, height: 32, toJSON: () => box};
}

// The popover is not open for jsdom's accessibility tree, so every query
// passes `hidden`. The rows a drilled-in view replaced sit under a `hidden`
// wrapper, which is what "shown" means here.
const h = {hidden: true} as const;
const isShown = (el: HTMLElement) => el.closest('[hidden]') == null;
const shownRow = (name: string) =>
  screen.getAllByRole('menuitem', {name, ...h}).find(isShown)!;

describe('DropdownMenuSubMenu Back row touch hit area (spec:AST-094 FR42)', () => {
  afterEach(() => {
    delete (document as {elementsFromPoint?: unknown}).elementsFromPoint;
    vi.unstubAllGlobals();
  });

  async function drillIn(onFolder = () => {}) {
    stubCompactTouch();
    const user = userEvent.setup();
    render(
      <DropdownMenu button={{label: 'Actions'}}>
        <DropdownMenuItem label="Rename" onClick={() => {}} />
        <DropdownMenuSubMenu label="Move to">
          <DropdownMenuItem label="Folder A" onClick={onFolder} />
        </DropdownMenuSubMenu>
      </DropdownMenu>,
    );
    await user.click(screen.getByRole('button', {name: /Actions/}));
    await user.click(shownRow('Move to'));
    const back = await waitFor(() => shownRow('Back to Actions'));
    return back;
  }

  it('gives the Back row the shared touch band', async () => {
    const back = await drillIn();
    const band = (stylex.props(touchHitAreaStyles.layer).className ?? '')
      .split(/\s+/)
      .filter(Boolean);
    expect(band.length).toBeGreaterThan(0);
    for (const name of band) {
      expect(back.classList.contains(name)).toBe(true);
    }
  });

  it('gives a tap on the Back row’s band that lies on the next row to that row', async () => {
    const onFolder = vi.fn();
    const back = await drillIn(onFolder);
    const folder = shownRow('Folder A');
    back.getBoundingClientRect = () => rect(0);
    folder.getBoundingClientRect = () => rect(34);
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: () => [back, folder, back.parentElement],
    });
    const press = new Event('pointerdown', {bubbles: true});
    Object.assign(press, {pointerType: 'touch', clientX: 100, clientY: 36});
    back.dispatchEvent(press);
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      detail: 1,
    });
    back.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    await waitFor(() => expect(onFolder).toHaveBeenCalledTimes(1));
  });
});
