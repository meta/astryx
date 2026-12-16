// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TextInput.authoring.test.tsx
 * @input The published TextInput API and the authoring examples
 * @output Accessible names, real table associations, editing and compatibility checks
 * @position Unit evidence for TextInput authoring
 */

import {render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it, vi} from 'vitest';
import {TextInput} from '../TextInput';
import {
  EditableNoteColumn,
  PlaceholderInput,
  VisibleLabelInput,
} from './TextInput.authoring.examples';

it('uses a visible label without requiring a placeholder', () => {
  render(<VisibleLabelInput />);
  const input = screen.getByRole('textbox', {name: 'Full name'});
  expect(screen.getByText('Full name')).toBeVisible();
  expect(input).toHaveValue('');
  expect(input).not.toHaveAttribute('placeholder');
});

it('keeps the accessible name separate from the visible placeholder', () => {
  render(<PlaceholderInput />);
  const input = screen.getByRole('textbox', {name: 'Email address'});
  expect(input).toHaveValue('');
  expect(input).toHaveAttribute('placeholder', 'Enter your email address');
});

it('names and edits each table cell using the column and its row', async () => {
  const user = userEvent.setup();
  render(<EditableNoteColumn />);
  const table = within(screen.getByRole('table', {name: 'Delivery routes'}));
  const column = table.getByRole('columnheader', {name: 'Delivery note'});
  expect(column).toHaveAttribute('scope', 'col');
  const north = table.getByRole('rowheader', {name: 'North'});
  expect(north).toHaveAttribute('scope', 'row');
  const northInput = table.getByRole('textbox', {
    name: 'Edit Delivery note North',
  });
  const southInput = table.getByRole('textbox', {
    name: 'Edit Delivery note South',
  });
  expect(northInput.getAttribute('aria-labelledby')?.split(/\s+/)).toEqual(
    expect.arrayContaining([column.id, north.id]),
  );
  expect(northInput).not.toHaveAttribute('placeholder');
  expect(northInput.closest('td')?.querySelector('svg')).toBeInTheDocument();
  await user.type(northInput, 'Leave at the front desk');
  expect(northInput).toHaveValue('Leave at the front desk');
  expect(southInput).toHaveValue('');
});

it('preserves the legacy hidden-label form without a runtime warning', async () => {
  const warn = vi.spyOn(console, 'warn');
  const error = vi.spyOn(console, 'error');
  try {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TextInput
        label="Legacy field"
        isLabelHidden
        value=""
        onChange={onChange}
      />,
    );
    const input = screen.getByRole('textbox', {name: 'Legacy field'});
    await user.type(input, 'X');
    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledWith('X', expect.anything());
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  } finally {
    warn.mockRestore();
    error.mockRestore();
  }
});
