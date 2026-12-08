// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DropdownMenuSubMenu.hitArea.test.tsx
 * @input Vitest, Testing Library, a compact touch screen stubbed through
 *   matchMedia, and utils/hitArea.ts with `watchHitArea` spied (the rest real)
 * @output Checks that the drill-in Back row keeps its touch hit insets live:
 *   it is watched while the drilled-in view shows, its measured insets reach
 *   it, it carries the shared hit band, and the watch stops when the view
 *   closes. The caller's rows are not watched.
 * @position Test for DropdownMenuSubMenu's Back row hit area wiring.
 */

import * as stylex from '@stylexjs/stylex';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as HitAreaModule from '../utils/hitArea';
import type {HitInsets} from '../utils/hitArea';
import {COMPACT_TOUCH_PRESENTATION_QUERY} from '../hooks/useAdaptivePresentation';
import {touchHitAreaStyles} from '../internal/touchHitArea.stylex';

const watches = vi.hoisted(
  () =>
    [] as {
      element: Element;
      onInsets: (insets: HitInsets) => void;
      stop: ReturnType<typeof vi.fn>;
    }[],
);

vi.mock('../utils/hitArea', async importOriginal => {
  const actual = await importOriginal<typeof HitAreaModule>();
  return {
    ...actual,
    watchHitArea: (element: Element, onInsets: (insets: HitInsets) => void) => {
      const stop = vi.fn();
      watches.push({element, onInsets, stop});
      return stop;
    },
  };
});

import {DropdownMenu} from './DropdownMenu';
import {DropdownMenuItem} from './DropdownMenuItem';
import {DropdownMenuSubMenu} from './DropdownMenuSubMenu';

function stubCompactTouch() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: query === COMPACT_TOUCH_PRESENTATION_QUERY,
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

function PhoneMenu() {
  return (
    <DropdownMenu button={{label: 'Actions'}}>
      <DropdownMenuItem label="Rename" onClick={() => {}} />
      <DropdownMenuSubMenu label="Move to">
        <DropdownMenuItem label="Folder A" onClick={() => {}} />
      </DropdownMenuSubMenu>
    </DropdownMenu>
  );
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
    watches.length = 0;
    vi.unstubAllGlobals();
  });

  // The trigger is a Button, which keeps its own hit area. Only menu rows count.
  const rowWatches = () =>
    watches.filter(watch => watch.element.getAttribute('role') === 'menuitem');

  async function drillIn() {
    stubCompactTouch();
    const user = userEvent.setup();
    render(<PhoneMenu />);
    await user.click(screen.getByRole('button', {name: /Actions/}));
    await user.click(shownRow('Move to'));
    const back = await waitFor(() => shownRow('Back to Actions'));
    return {user, back};
  }

  it('watches the Back row, and none of the caller rows', async () => {
    const {back} = await drillIn();
    expect(rowWatches().map(watch => watch.element)).toEqual([back]);
  });

  it('puts the measured insets on the Back row, where its band reads them', async () => {
    const {back} = await drillIn();
    rowWatches()[0].onInsets({top: 4, right: 0, bottom: 1, left: 0});
    expect(back.style.getPropertyValue('--astryx-hit-inset-top')).toBe('4px');
    expect(back.style.getPropertyValue('--astryx-hit-inset-bottom')).toBe(
      '1px',
    );
    const band = (stylex.props(touchHitAreaStyles.layer).className ?? '')
      .split(/\s+/)
      .filter(Boolean);
    expect(band.length).toBeGreaterThan(0);
    for (const name of band) {
      expect(back.classList.contains(name)).toBe(true);
    }
  });

  it('stops watching when the drilled-in view closes', async () => {
    const {user, back} = await drillIn();
    const [watch] = rowWatches();
    await user.click(back);
    await waitFor(() => expect(watch.stop).toHaveBeenCalledTimes(1));
  });
});
