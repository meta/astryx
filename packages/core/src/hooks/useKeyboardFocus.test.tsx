// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input vitest (jsdom), React Testing Library, useKeyboardFocus
 * @output Checks that focus from the keyboard sets isKeyboardFocus, focus
 *   after a pointer press does not, and blur clears it
 * @position Testing; the field rings that use the hook are checked in their
 *   own tests
 */

import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {useKeyboardFocus} from './useKeyboardFocus';
import {
  __resetInteractionModalityForTest,
  __startInteractionModalityTrackingForTest,
} from '../utils/interactionModality';

function Field() {
  const keyboardFocus = useKeyboardFocus();
  return (
    <div
      data-testid="box"
      ref={keyboardFocus.ref}
      data-keyboard={keyboardFocus.isKeyboardFocus ? 'yes' : 'no'}
      onFocus={keyboardFocus.onFocus}
      onBlur={keyboardFocus.onBlur}>
      <input aria-label="Name" />
    </div>
  );
}

describe('useKeyboardFocus', () => {
  beforeEach(() => {
    __startInteractionModalityTrackingForTest();
    __resetInteractionModalityForTest();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('reports keyboard focus for focus that follows a key', () => {
    render(<Field />);
    fireEvent.keyDown(document, {key: 'Tab'});
    fireEvent.focus(screen.getByRole('textbox', {name: 'Name'}));
    expect(screen.getByTestId('box')).toHaveAttribute('data-keyboard', 'yes');
  });

  it('reports no keyboard focus for focus that follows a pointer press', () => {
    render(<Field />);
    fireEvent.pointerDown(document);
    fireEvent.focus(screen.getByRole('textbox', {name: 'Name'}));
    expect(screen.getByTestId('box')).toHaveAttribute('data-keyboard', 'no');
  });

  it('clears keyboard focus when focus leaves', () => {
    render(<Field />);
    fireEvent.keyDown(document, {key: 'Tab'});
    const input = screen.getByRole('textbox', {name: 'Name'});
    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(screen.getByTestId('box')).toHaveAttribute('data-keyboard', 'no');
  });
});
