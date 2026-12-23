// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file inputDisabledFocus.test.tsx
 * @input vitest (jsdom), React Testing Library, TextInput, TextArea,
 *   NumberInput and TimeInput
 * @output Checks that a press marks a disabled field's box so its focus ring
 *   stays off; that a key, focus leaving the box, or a press that focused
 *   nothing clears the mark, so keyboard focus rings again. The ring itself is
 *   checked in a real browser (DisabledFieldPointerRing.a11y.chromium.spec.ts).
 * @position Testing; validates inputDisabledPointerFocusProps
 *   (privateAttributes/pointerFocus.stylex.ts) through the fields that spread
 *   it
 */

import {describe, expect, it} from 'vitest';
import type {ReactNode} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {TextInput} from '../TextInput/TextInput';
import {TextArea} from '../TextArea/TextArea';
import {NumberInput} from '../NumberInput/NumberInput';
import {TimeInput} from '../TimeInput/TimeInput';

const MARK = 'data-astryx-pointer-focus';

function markedBox(): Element | null {
  return document.querySelector(`[${MARK}]`);
}

const FIELDS: [string, () => ReactNode, () => HTMLElement][] = [
  [
    'TextInput',
    () => <TextInput label="Name" isDisabled value="" onChange={() => {}} />,
    () => screen.getByRole('textbox'),
  ],
  [
    'TextArea',
    () => <TextArea label="Notes" isDisabled value="" onChange={() => {}} />,
    () => screen.getByRole('textbox'),
  ],
  [
    'NumberInput',
    () => (
      <NumberInput label="Count" isDisabled value={1} onChange={() => {}} />
    ),
    () => screen.getByRole('spinbutton'),
  ],
  [
    'TimeInput',
    () => <TimeInput label="Time" isDisabled onChange={() => {}} />,
    () => screen.getByRole('textbox'),
  ],
];

describe.each(FIELDS)('a disabled %s', (_name, renderField, control) => {
  it('draws no focus ring for a press, and rings again for a key', () => {
    render(renderField());
    const input = control();
    fireEvent.pointerDown(input);
    input.focus();
    const box = markedBox();
    expect(box).not.toBeNull();
    expect(box?.contains(input)).toBe(true);
    fireEvent.keyDown(input, {key: 'Tab'});
    expect(markedBox()).toBeNull();
  });

  it('leaves no mark for the next Tab after a press that focuses nothing', () => {
    render(renderField());
    const input = control();
    const box = input.closest('[data-astryx-focus-owner~="field-box"]');
    expect(box).not.toBeNull();
    // A press on the box's padding: a disabled field takes no focus from it.
    fireEvent.pointerDown(box as Element);
    fireEvent.pointerUp(box as Element);
    expect(markedBox()).toBeNull();
    input.focus();
    expect(markedBox()).toBeNull();
  });

  it('clears the mark when focus leaves the field', () => {
    render(
      <>
        {renderField()}
        <button type="button">Next</button>
      </>,
    );
    const input = control();
    fireEvent.pointerDown(input);
    input.focus();
    expect(markedBox()).not.toBeNull();
    screen.getByRole('button', {name: 'Next'}).focus();
    expect(markedBox()).toBeNull();
  });
});
