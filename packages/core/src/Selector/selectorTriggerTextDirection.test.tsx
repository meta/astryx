// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file selectorTriggerTextDirection.test.tsx
 * @input Selector, MultiSelector and ComplexSelector triggers on a
 *   right-to-left page
 * @output Proves the text a trigger cuts with an ellipsis takes its own
 *   direction: a Latin placeholder or value is `ltr`, a Hebrew one is `rtl`
 *   (design:bidirectionality DR2)
 * @position Unit test for the selector family's trigger text; the visual order
 *   is checked in Chromium
 */

import {describe, expect, it} from 'vitest';
import {render, screen, within} from '@testing-library/react';
import {Selector} from './Selector';
import {MultiSelector} from '../MultiSelector/MultiSelector';
import {ComplexSelector} from '../ComplexSelector/ComplexSelector';

const OPTIONS = [
  {value: 'apple', label: 'Apple'},
  {value: 'banana', label: 'Banana'},
];

function textElement(text: string) {
  return screen.getByText(text, {exact: true});
}

describe('selector trigger text on a right-to-left page', () => {
  it('lays a Latin Selector placeholder out left to right', () => {
    render(
      <div dir="rtl">
        <Selector
          label="Fruit"
          options={OPTIONS}
          placeholder="Select a fruit..."
        />
      </div>,
    );
    expect(textElement('Select a fruit...')).toHaveAttribute('dir', 'ltr');
  });

  it('lays a Latin Selector value out left to right', () => {
    render(
      <div dir="rtl">
        <Selector
          label="Fruit"
          options={OPTIONS}
          value="banana"
          onChange={() => {}}
        />
      </div>,
    );
    // The listbox keeps its own copy of each label, so read the trigger's.
    expect(
      within(screen.getByRole('combobox')).getByText('Banana', {exact: true}),
    ).toHaveAttribute('dir', 'ltr');
  });

  it('keeps a Hebrew Selector placeholder right to left on a left-to-right page', () => {
    render(
      <Selector label="Fruit" options={OPTIONS} placeholder="בחר פרי..." />,
    );
    expect(textElement('בחר פרי...')).toHaveAttribute('dir', 'rtl');
  });

  it('lays a Latin MultiSelector placeholder out left to right', () => {
    render(
      <div dir="rtl">
        <MultiSelector
          label="Fruit"
          options={OPTIONS}
          value={[]}
          onChange={() => {}}
          placeholder="Select fruits..."
        />
      </div>,
    );
    expect(textElement('Select fruits...')).toHaveAttribute('dir', 'ltr');
  });

  it('lays a Latin ComplexSelector placeholder out left to right', () => {
    render(
      <div dir="rtl">
        <ComplexSelector
          label="Fruit blend"
          value={null}
          onChange={() => {}}
          placeholder="Pick a blend...">
          {() => null}
        </ComplexSelector>
      </div>,
    );
    expect(textElement('Pick a blend...')).toHaveAttribute('dir', 'ltr');
  });
});
