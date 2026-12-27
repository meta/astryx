// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file touchFieldFrames.test.tsx
 * @input Vitest, Testing Library, and each Core field on every surface a
 *   coarse pointer can show
 * @output Checks that a finger's tap on the box a person sees around each
 *   field's entry stays the field's: the touch press check
 *   (utils/touchHitArea.ts) keeps a neighbour's band from taking it
 *   (spec:AST-094 FR42)
 * @position Coverage of the field-frame mark across Core's fields; the press
 *   check's behavior on a marked box is in utils/touchHitArea.test.tsx
 */

import type {ReactElement} from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import * as stylex from '@stylexjs/stylex';
import {cleanup, render, screen} from '@testing-library/react';
import {ChatComposer} from '../../Chat/ChatComposer';
import {DateInput} from '../../DateInput/DateInput';
import {DateRangeInput} from '../../DateRangeInput/DateRangeInput';
import {DateTimeInput} from '../../DateTimeInput/DateTimeInput';
import {PanelSearchInput} from '../../Field/PanelSearchInput';
import {FileInput} from '../../FileInput/FileInput';
import {NumberInput} from '../../NumberInput/NumberInput';
import {PowerSearch} from '../../PowerSearch/PowerSearch';
import {TextArea} from '../../TextArea/TextArea';
import {TextInput} from '../../TextInput/TextInput';
import {TimeInput} from '../../TimeInput/TimeInput';
import {Tokenizer} from '../../Tokenizer/Tokenizer';
import {touchHitAreaStyles} from '../../internal/touchHitArea.stylex';
import {useTouchHitArea} from '../touchHitArea';

const MARK = '[data-astryx-field-frame]';
const noop = () => {};

const coarse = (media: string) =>
  ({
    media,
    matches: media.includes('pointer: coarse'),
    onchange: null,
    addEventListener: noop,
    removeEventListener: noop,
    addListener: noop,
    removeListener: noop,
    dispatchEvent: () => false,
  }) as unknown as MediaQueryList;

class NoResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Under a coarse pointer, PowerSearch and Tokenizer's sheet load their sheet's
// chunk without waiting for it. Loaded here first, the chunk is never still
// loading when the test environment closes.
beforeAll(async () => {
  await Promise.all([
    import('../../PowerSearch/PowerSearchBottomSheet'),
    import('../../Tokenizer/TokenizerBottomSheet'),
  ]);
  // A tap on a bottom-sheet field opens its sheet, a <dialog>, and jsdom's
  // <dialog> has no showModal or close.
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.open = true;
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.open = false;
  });
});

afterAll(() => {
  delete (HTMLDialogElement.prototype as {showModal?: unknown}).showModal;
  delete (HTMLDialogElement.prototype as {close?: unknown}).close;
});

beforeEach(() => {
  vi.spyOn(window, 'matchMedia').mockImplementation(coarse);
  // The touch sheets observe their size; jsdom has no ResizeObserver.
  vi.stubGlobal('ResizeObserver', NoResizeObserver);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const cases: ReadonlyArray<[string, () => ReactElement, number]> = [
  ['TextInput', () => <TextInput label="Name" value="" onChange={noop} />, 1],
  ['TextArea', () => <TextArea label="Notes" value="" onChange={noop} />, 1],
  [
    'NumberInput',
    () => <NumberInput label="Count" value={null} onChange={noop} />,
    1,
  ],
  [
    'DateInput, popover',
    () => <DateInput label="Date" presentation="popover" onChange={noop} />,
    1,
  ],
  [
    'DateInput, bottom sheet',
    () => (
      <DateInput label="Date" presentation="bottom-sheet" onChange={noop} />
    ),
    1,
  ],
  [
    'DateInput, native',
    () => <DateInput label="Date" presentation="native" onChange={noop} />,
    1,
  ],
  [
    'TimeInput, popover',
    () => <TimeInput label="Time" presentation="popover" onChange={noop} />,
    1,
  ],
  [
    'TimeInput, bottom sheet',
    () => (
      <TimeInput label="Time" presentation="bottom-sheet" onChange={noop} />
    ),
    1,
  ],
  [
    'TimeInput, native',
    () => <TimeInput label="Time" presentation="native" onChange={noop} />,
    1,
  ],
  [
    'DateTimeInput, popover (date and time parts)',
    () => (
      <DateTimeInput label="Starts" presentation="popover" onChange={noop} />
    ),
    2,
  ],
  [
    'DateTimeInput, bottom sheet (date and time parts)',
    () => (
      <DateTimeInput
        label="Starts"
        presentation="bottom-sheet"
        onChange={noop}
      />
    ),
    2,
  ],
  [
    'DateTimeInput, native (date and time parts)',
    () => (
      <DateTimeInput label="Starts" presentation="native" onChange={noop} />
    ),
    2,
  ],
  [
    'DateRangeInput',
    () => <DateRangeInput label="Range" value={null} onChange={noop} />,
    1,
  ],
  [
    'Tokenizer',
    () => (
      <Tokenizer
        label="People"
        searchSource={{search: () => [], bootstrap: () => []}}
        value={[]}
        onChange={noop}
      />
    ),
    1,
  ],
  [
    'Tokenizer, sheet field',
    () => (
      <Tokenizer
        label="People"
        presentation="bottom-sheet"
        searchSource={{search: () => [], bootstrap: () => []}}
        value={[]}
        onChange={noop}
      />
    ),
    1,
  ],
  [
    'Tokenizer, unfocused-layer field',
    () => (
      <Tokenizer
        label="People"
        tokenOverflowBehavior="unfocusedLayer"
        searchSource={{search: () => [], bootstrap: () => []}}
        value={[]}
        onChange={noop}
      />
    ),
    1,
  ],
  [
    'PowerSearch',
    () => (
      <PowerSearch
        config={{
          name: 'Search',
          fields: [
            {
              key: 'title',
              label: 'Title',
              defaultOperator: 'contains',
              operators: [
                {key: 'contains', label: 'contains', value: {type: 'string'}},
              ],
            },
          ],
        }}
        filters={[]}
        onChange={noop}
      />
    ),
    1,
  ],
  [
    'PanelSearchInput, with its field box',
    () => (
      <PanelSearchInput
        label="Search"
        clearLabel="Clear"
        value=""
        onValueChange={noop}
        hasInputBox
      />
    ),
    1,
  ],
  ['ChatComposer', () => <ChatComposer onSubmit={noop} />, 1],
  [
    'FileInput (its drop zone forwards the tap)',
    () => <FileInput label="Resume" value={null} onChange={noop} />,
    1,
  ],
  [
    'A field’s description that focuses the field (FieldLabel)',
    () => (
      <TextInput
        label="Name"
        description="As on your passport"
        value=""
        onChange={noop}
      />
    ),
    2,
  ],
];

/** A control with a touch band, the neighbour whose band reaches the field. */
function BandHost({onClick}: {onClick: () => void}) {
  const ref = useTouchHitArea(true);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      {...stylex.props(touchHitAreaStyles.layer)}>
      Neighbour
    </button>
  );
}

function rect(left: number, top: number, width: number, height: number) {
  const box = {left, top, right: left + width, bottom: top + height};
  return {...box, x: left, y: top, width, height, toJSON: () => box} as DOMRect;
}

/** A finger's tap at `x` on `target`; whether the press check gave it away. */
function tap(target: Element, x: number): boolean {
  const press = new Event('pointerdown', {bubbles: true});
  Object.assign(press, {pointerType: 'touch', clientX: x, clientY: 112});
  target.dispatchEvent(press);
  const click = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    detail: 1,
  });
  target.dispatchEvent(click);
  return click.defaultPrevented;
}

describe('the field box under a coarse pointer (spec:AST-094 FR42)', () => {
  let elementsAtPoint: Element[] = [];

  beforeEach(() => {
    elementsAtPoint = [];
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: vi.fn(() => elementsAtPoint),
    });
  });

  afterEach(() => {
    delete (document as {elementsFromPoint?: unknown}).elementsFromPoint;
  });

  it.each(cases)(
    '%s keeps a tap on its field box from a neighbour’s band',
    (_name, element, count) => {
      const onNeighbour = vi.fn();
      render(
        <div data-testid="container">
          <BandHost onClick={onNeighbour} />
          {element()}
        </div>,
      );
      const neighbour = screen.getByRole('button', {name: 'Neighbour'});
      const container = screen.getByTestId('container');
      const boxes = [...document.querySelectorAll(MARK)];
      expect(boxes).toHaveLength(count);
      neighbour.getBoundingClientRect = () => rect(100, 100, 24, 24);
      for (const box of boxes) {
        // 6 px past the neighbour, 2 px inside the field's visible box.
        box.getBoundingClientRect = () => rect(128, 100, 160, 32);
        elementsAtPoint = [neighbour, box, container, document.body];
        expect(tap(neighbour, 130)).toBe(true);
      }
      expect(onNeighbour).not.toHaveBeenCalled();
    },
  );
});
