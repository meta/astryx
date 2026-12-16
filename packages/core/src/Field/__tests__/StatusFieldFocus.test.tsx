// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file StatusFieldFocus.test.tsx
 * @input TextInput and TextArea status placements and their compiled styles
 * @output Assertions for cue selection and primary focus ownership
 * @position DOM wiring tests; visual paint is covered in the Chromium spec
 */

import {render, screen} from '@testing-library/react';
import * as stylex from '@stylexjs/stylex';
import {expect, it} from 'vitest';
import {DateInput} from '../../DateInput/DateInput';
import {InputGroup} from '../../InputGroup/InputGroup';
import {focusWithinOwnerStatusEdge} from '../../privateAttributes/focusOwner.stylex';
import {TextArea} from '../../TextArea/TextArea';
import {TextInput} from '../../TextInput/TextInput';
import type {FieldStatusPlacement} from '../fieldStatusPlacement';

const OWNED = 'data-astryx-focus-owner';
const edgeOutlineClass = stylex
  .props(focusWithinOwnerStatusEdge)
  .className!.split(' ')
  .at(-1)!;

const placements: [FieldStatusPlacement, string | undefined, boolean][] = [
  ['attached', undefined, true],
  ['tooltip', 'Check the value', true],
  ['detached', 'Check the value', true],
  ['detached', undefined, false],
];

for (const [name, Editor] of [
  ['TextInput', TextInput],
  ['TextArea', TextArea],
] as const) {
  it.each(placements)(
    `${name} chooses the edge from %s placement and message %s`,
    (placement, message, showsCue) => {
      render(
        <Editor
          label="Value"
          value=""
          status={{type: 'warning', message}}
          statusVariant={placement}
        />,
      );
      const control = screen.getByRole('textbox', {name: 'Value'});
      const shell = control.closest('.astryx-text-input, .astryx-text-area');
      expect(control).toHaveAttribute(OWNED);
      expect(shell?.classList.contains(edgeOutlineClass)).toBe(showsCue);
      if (placement === 'tooltip') {
        expect(screen.getByRole('button')).not.toHaveAttribute(OWNED);
      }
    },
  );
}

it('does not attach the field indicator to the Clear button', () => {
  render(
    <TextInput
      label="Email"
      value="bad"
      hasClear
      status={{type: 'error', message: 'Enter an email address'}}
    />,
  );
  expect(screen.getByRole('textbox')).toHaveAttribute(OWNED);
  expect(screen.getByRole('button', {name: 'Clear Email'})).not.toHaveAttribute(
    OWNED,
  );
});

it('assigns the pointer DateInput ring to the typed combobox, not the calendar button', () => {
  render(
    <DateInput
      label="Event date"
      value={undefined}
      status={{type: 'warning', message: 'Check the date'}}
    />,
  );
  const input = screen.getByRole('combobox', {name: 'Event date'});
  expect(input).toHaveAttribute(OWNED);
  expect(input.closest('.astryx-date-input')).toHaveClass(edgeOutlineClass);
  expect(
    screen.getByRole('button', {name: 'Open calendar'}),
  ).not.toHaveAttribute(OWNED);
});

it('leaves grouped, disabled and status-free inputs on their previous focus paths', () => {
  render(
    <>
      <InputGroup label="Group">
        <TextInput label="Grouped" value="" status={{type: 'warning'}} />
      </InputGroup>
      <TextInput
        label="Disabled"
        value=""
        isDisabled
        status={{type: 'warning'}}
      />
      <TextArea label="Plain" value="" />
    </>,
  );
  expect(screen.getAllByRole('textbox')).toHaveLength(3);
  for (const input of screen.getAllByRole('textbox')) {
    expect(input).not.toHaveAttribute(OWNED);
  }
});
