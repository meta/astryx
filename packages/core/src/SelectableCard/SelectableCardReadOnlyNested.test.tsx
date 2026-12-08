// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectableCardReadOnlyNested.test.tsx
 * @input Uses SelectableCard, SelectableCardGroup, CheckboxInput, Testing
 *   Library
 * @output Tests that a read-only control inside a card keeps its own presses
 * @position A click or Space on a read-only checkbox or text field inside a
 *   card changes no selection, standalone or in a group (SelectableCard FR9).
 */

import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {SelectableCard} from './SelectableCard';
import {SelectableCardGroup} from '../SelectableCardGroup/SelectableCardGroup';
import {CheckboxInput} from '../CheckboxInput/CheckboxInput';

function Nested() {
  return (
    <>
      <CheckboxInput label="Pinned" value isReadOnly onChange={() => {}} />
      <input aria-label="Plan code" aria-readonly="true" readOnly value="PRO" />
    </>
  );
}

const targets = () => [
  screen.getByRole('checkbox', {name: 'Pinned'}),
  screen.getByRole('textbox', {name: 'Plan code'}),
];

describe('SelectableCard: a read-only control inside (FR9)', () => {
  it('a click on it changes no selection on a standalone card', () => {
    const onChange = vi.fn();
    render(
      <SelectableCard label="Plan" isSelected={false} onChange={onChange}>
        <Nested />
      </SelectableCard>,
    );
    for (const target of targets()) {
      fireEvent.click(target);
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a click on it picks no member in a group', () => {
    const onChange = vi.fn();
    render(
      <SelectableCardGroup
        label="Plans"
        type="single"
        value={null}
        onChange={onChange}>
        <SelectableCard value="pro" label="Pro">
          <Nested />
        </SelectableCard>
      </SelectableCardGroup>,
    );
    for (const target of targets()) {
      fireEvent.click(target);
    }
    expect(onChange).not.toHaveBeenCalled();
  });
});
