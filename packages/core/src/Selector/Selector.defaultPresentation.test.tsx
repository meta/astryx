// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Selector.defaultPresentation.test.tsx
 * @input Selector with no `presentation`, a device-aware matchMedia stub,
 *   and React server rendering and hydration
 * @output Proves the default opens the bottom sheet only on a compact
 *   coarse-pointer screen, that `presentation="popover"` keeps the anchored
 *   popover there, and that the server and hydrating renders stay anchored
 * @position Default-presentation acceptance test for Selector
 */

import {act} from 'react';
import {hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Selector} from './Selector';

const OPTIONS = ['Apple', 'Banana', 'Cherry'];

interface Device {
  readonly width: number;
  readonly height: number;
  readonly pointer: 'coarse' | 'fine';
}

// Answers one media feature for the device. A feature this file does not
// model (motion, contrast) answers false.
function matchesFeature(feature: string, device: Device): boolean {
  const text = feature.trim().replace(/^\(/, '').replace(/\)$/, '').trim();
  const size = /^(width|height)\s*(<|>=)\s*(\d+(?:\.\d+)?)px$/.exec(text);
  if (size != null) {
    const actual = size[1] === 'width' ? device.width : device.height;
    const limit = Number(size[3]);
    return size[2] === '<' ? actual < limit : actual >= limit;
  }
  const pointer = /^pointer:\s*(coarse|fine)$/.exec(text);
  if (pointer != null) {
    return device.pointer === pointer[1];
  }
  const hover = /^hover:\s*(hover|none)$/.exec(text);
  if (hover != null) {
    return (hover[1] === 'hover') === (device.pointer === 'fine');
  }
  return false;
}

// Evaluates the resolver's own query string, so a change to the shared
// compact definition reaches these cases.
function matchesQuery(query: string, device: Device): boolean {
  return query
    .split(',')
    .some(part =>
      part.split(/\band\b/).every(feature => matchesFeature(feature, device)),
    );
}

function stubDevice(device: Device): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: matchesQuery(query, device),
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

const PHONE_PORTRAIT: Device = {width: 390, height: 844, pointer: 'coarse'};

beforeAll(async () => {
  // The sheet loads through React.lazy. Load it once up front, so each
  // sheet case waits only on the open.
  await import('../BottomSheet/BottomSheet');
  await import('./SelectorBottomSheet');
  await import('./SelectorBottomSheetFrame');
});

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    this.setAttribute('popover-open', '');
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    this.removeAttribute('popover-open');
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('Selector default presentation', () => {
  it('on a compact touch screen, opens a modal bottom sheet, moves focus into it, and returns focus on close', async () => {
    stubDevice(PHONE_PORTRAIT);
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Selector label="Fruit" options={OPTIONS} onChange={onChange} />);

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');

    trigger.focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', {name: 'Fruit'});
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('listbox')).toHaveFocus());

    await user.click(screen.getByRole('option', {name: /Banana/}));
    expect(onChange).toHaveBeenCalledWith('Banana');
    const panel = dialog.querySelector<HTMLElement>('.astryx-bottom-sheet');
    expect(panel).not.toBeNull();
    fireEvent.transitionEnd(panel!, {propertyName: 'transform'});
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it.each([
    {
      device: {width: 844, height: 390, pointer: 'coarse'},
      surface: 'bottom sheet',
      reason: 'a phone in landscape is compact by its height',
    },
    {
      device: {width: 768, height: 1024, pointer: 'coarse'},
      surface: 'popover',
      reason: 'a touch screen exactly at the md width point is not compact',
    },
    {
      device: {width: 820, height: 1180, pointer: 'coarse'},
      surface: 'popover',
      reason: 'a tablet is not compact',
    },
    {
      device: {width: 390, height: 844, pointer: 'fine'},
      surface: 'popover',
      reason: 'a mouse in a narrow window has a fine pointer',
    },
  ] as const)('opens the $surface when $reason', async ({device, surface}) => {
    stubDevice(device);
    const user = userEvent.setup();
    render(<Selector label="Fruit" options={OPTIONS} />);

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    await user.click(trigger);

    if (surface === 'bottom sheet') {
      expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
      expect(
        await screen.findByRole('dialog', {name: 'Fruit'}),
      ).toBeInTheDocument();
      expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
    } else {
      expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
      expect(HTMLElement.prototype.showPopover).toHaveBeenCalledOnce();
      expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
    }
  });

  it('keeps the anchored popover on a compact touch screen with presentation="popover"', async () => {
    stubDevice(PHONE_PORTRAIT);
    const user = userEvent.setup();
    render(<Selector label="Fruit" options={OPTIONS} presentation="popover" />);

    const trigger = screen.getByRole('combobox', {name: 'Fruit'});
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    await user.click(trigger);
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalledOnce();
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
  });

  it('renders the popover trigger on the server and hydrates on a compact touch screen without an error', async () => {
    stubDevice(PHONE_PORTRAIT);
    const tree = (
      <Selector label="Fruit" options={OPTIONS} onChange={() => {}} />
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(tree);
    document.body.appendChild(container);
    expect(
      container
        .querySelector('[role="combobox"]')
        ?.getAttribute('aria-haspopup'),
    ).toBe('listbox');

    const logged = vi.spyOn(console, 'error');
    const recoverableErrors: unknown[] = [];
    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, tree, {
        onRecoverableError: error => recoverableErrors.push(error),
      });
    });

    expect(recoverableErrors).toEqual([]);
    expect(logged).not.toHaveBeenCalled();
    expect(
      container
        .querySelector('[role="combobox"]')
        ?.getAttribute('aria-haspopup'),
    ).toBe('dialog');
    await act(async () => {
      root.unmount();
    });
  });
});
