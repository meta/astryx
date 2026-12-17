// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TextInput.authoring.test.tsx
 * @input An editable TextInput with no visible label or placeholder
 * @output Compatibility coverage for editing without a runtime warning
 * @position DOM evidence for TextInput's non-enforcement of authoring guidance
 */

import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it, vi} from 'vitest';
import {TextInput} from '../TextInput';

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
