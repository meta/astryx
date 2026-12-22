// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file statusFieldEditor.test.tsx
 * @input Every Core field that applies the shared status focus styles, each
 *   with an error status, a status tooltip and a clear button where it has
 *   one, in its pointer, touch and native presentations
 * @output Tests that each field marks its editor, and only its editor, as
 *   the element its status focus paint follows: the clear, calendar and
 *   status buttons never carry the mark
 * @position Unit test of the editor mark that `fieldStatusFocusStyles` keys on
 */

import type {ReactElement} from 'react';
import {cleanup, render} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {DateInput} from '../DateInput/DateInput';
import {DateRangeInput} from '../DateRangeInput/DateRangeInput';
import {
  DateTimeInput,
  type ISODateTimeString,
} from '../DateTimeInput/DateTimeInput';
import {NumberInput} from '../NumberInput/NumberInput';
import {PowerSearch} from '../PowerSearch/PowerSearch';
import type {PowerSearchConfig} from '../PowerSearch/types';
import {TextArea} from '../TextArea/TextArea';
import {TextInput} from '../TextInput/TextInput';
import {TimeInput} from '../TimeInput/TimeInput';
import type {ISOTimeString} from '../utils/timeParser';
import {Tokenizer} from '../Tokenizer/Tokenizer';
import {Typeahead} from '../Typeahead/Typeahead';
import {createStaticSource} from '../Typeahead/createStaticSource';

// The touch fields' month scroller measures itself; jsdom has no
// ResizeObserver.
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const EDITOR = '[data-astryx-focus-owner="field-editor"]';
const status = {type: 'error', message: 'Check this value'} as const;
const noop = () => {};
const source = createStaticSource([{id: 'a', label: 'Apple'}]);
const config: PowerSearchConfig = {
  name: 'Issues',
  fields: [
    {
      key: 'status',
      label: 'Status',
      operators: [
        {
          key: 'is',
          label: 'is',
          value: {
            type: 'enum',
            values: [{value: 'open', label: 'Open'}],
          },
        },
      ],
    },
  ],
};

const FIELDS: [string, () => ReactElement][] = [
  [
    'TextInput',
    () => (
      <TextInput
        label="Name"
        value="Ada"
        onChange={noop}
        hasClear
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'TextArea',
    () => (
      <TextArea
        label="Notes"
        value="Ada"
        onChange={noop}
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'NumberInput',
    () => (
      <NumberInput
        label="Count"
        value={1}
        onChange={noop}
        hasClear
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'Typeahead',
    () => (
      <Typeahead
        label="Fruit"
        value={null}
        onChange={noop}
        searchSource={source}
        hasClear
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'Tokenizer',
    () => (
      <Tokenizer
        label="Fruits"
        value={[{id: 'a', label: 'Apple'}]}
        onChange={noop}
        searchSource={source}
        hasClear
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'Tokenizer as a sheet',
    () => (
      <Tokenizer
        label="Fruits"
        value={[{id: 'a', label: 'Apple'}]}
        onChange={noop}
        searchSource={source}
        presentation="bottom-sheet"
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'PowerSearch',
    () => (
      <PowerSearch
        label="Search"
        config={config}
        filters={[]}
        onChange={noop}
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'PowerSearch as a sheet',
    () => (
      <PowerSearch
        label="Search"
        config={config}
        filters={[]}
        onChange={noop}
        presentation="bottom-sheet"
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'DateInput',
    () => (
      <DateInput
        label="Date"
        value="2026-12-21"
        onChange={noop}
        presentation="popover"
        hasClear
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'DateInput as a sheet',
    () => (
      <DateInput
        label="Date"
        value="2026-12-21"
        onChange={noop}
        presentation="bottom-sheet"
        hasClear
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'DateInput, native',
    () => (
      <DateInput
        label="Date"
        value="2026-12-21"
        onChange={noop}
        presentation="native"
        hasClear
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'DateRangeInput',
    () => (
      <DateRangeInput
        label="Stay"
        value={{start: '2026-12-21', end: '2026-12-24'}}
        onChange={noop}
        hasClear
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'DateTimeInput',
    () => (
      <DateTimeInput
        label="Meeting"
        value={'2026-12-21T10:30' as ISODateTimeString}
        onChange={noop}
        presentation="popover"
        hasClear
        status={status}
      />
    ),
  ],
  [
    'DateTimeInput as a sheet',
    () => (
      <DateTimeInput
        label="Meeting"
        value={'2026-12-21T10:30' as ISODateTimeString}
        onChange={noop}
        presentation="bottom-sheet"
        hasClear
        status={status}
      />
    ),
  ],
  [
    'DateTimeInput, native',
    () => (
      <DateTimeInput
        label="Meeting"
        value={'2026-12-21T10:30' as ISODateTimeString}
        onChange={noop}
        presentation="native"
        hasClear
        status={status}
      />
    ),
  ],
  [
    'TimeInput',
    () => (
      <TimeInput
        label="Start"
        value={'10:30' as ISOTimeString}
        onChange={noop}
        presentation="popover"
        hasClear
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'TimeInput as a sheet',
    () => (
      <TimeInput
        label="Start"
        value={'10:30' as ISOTimeString}
        onChange={noop}
        presentation="bottom-sheet"
        hasClear
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
  [
    'TimeInput, native',
    () => (
      <TimeInput
        label="Start"
        value={'10:30' as ISOTimeString}
        onChange={noop}
        presentation="native"
        hasClear
        status={status}
        statusVariant="tooltip"
      />
    ),
  ],
];

function focusableIn(container: HTMLElement): HTMLElement[] {
  return [
    ...container.querySelectorAll<HTMLElement>(
      'input:not([type="hidden"]), textarea, button, [tabindex]',
    ),
  ].filter(element => element.tabIndex >= 0);
}

describe('status field editor mark', () => {
  it.each(FIELDS)('%s marks its editor', (_name, element) => {
    const {container} = render(element());
    const editors = [...container.querySelectorAll<HTMLElement>(EDITOR)];

    expect(editors.length).toBeGreaterThan(0);
    for (const editor of editors) {
      expect(editor.matches('input, textarea, button')).toBe(true);
      expect(editor.getAttribute('aria-label') ?? '').not.toMatch(
        /clear|status|calendar|clock/i,
      );
    }
  });

  it.each(FIELDS)(
    '%s leaves its clear, calendar and status buttons unmarked',
    (_name, element) => {
      const {container} = render(element());
      const editors = new Set(container.querySelectorAll(EDITOR));
      const inner = focusableIn(container).filter(
        control => !editors.has(control),
      );

      for (const control of inner) {
        expect(control.closest(EDITOR)).toBeNull();
      }
      // A field with a clear button or status tooltip has at least one
      // other tab stop, so the mark is not on every control.
      expect(inner.length + editors.size).toBeGreaterThan(editors.size);
    },
  );
});
