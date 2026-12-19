// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NumberInput.hitArea.test.tsx
 * @input NumberInput and the shared hit area (mocked)
 * @output Tests that each stepper of an editable field watches its touch hit
 *   area and writes the insets it gets, and that a disabled or read-only
 *   field's steppers watch none
 * @position Unit test of NumberInput's stepper touch targets
 *   (`spec:AST-094` FR42); the real-browser growth is in
 *   NumberInput.coarse-pointer.a11y.chromium.spec.ts
 */

import {describe, expect, it, vi} from 'vitest';
import {act, render, screen} from '@testing-library/react';
import type * as HitAreaModule from '../utils/hitArea';
import type {HitInsets} from '../utils/hitArea';
import {NumberInput} from './NumberInput';

// Here the shared hit area reports what it was asked to watch, and each test
// answers for it.
const hitAreaWatches = vi.hoisted(
  () => [] as {element: Element; onInsets: (insets: HitInsets) => void}[],
);
vi.mock('../utils/hitArea', async importOriginal => ({
  ...(await importOriginal<typeof HitAreaModule>()),
  watchHitArea: (element: Element, onInsets: (insets: HitInsets) => void) => {
    const watch = {element, onInsets};
    hitAreaWatches.push(watch);
    return () => {
      hitAreaWatches.splice(hitAreaWatches.indexOf(watch), 1);
    };
  },
}));

function steppers() {
  return [
    screen.getByRole('button', {name: 'Increment Quantity', hidden: true}),
    screen.getByRole('button', {name: 'Decrement Quantity', hidden: true}),
  ];
}

describe('NumberInput stepper touch targets (AST-094 FR42)', () => {
  it('grows each stepper of an editable field as far as the shared hit area allows', () => {
    render(
      <NumberInput
        label="Quantity"
        value={2}
        onChange={() => {}}
        hasNumberSteppers
      />,
    );
    for (const stepper of steppers()) {
      const watch = hitAreaWatches.find(entry => entry.element === stepper);
      expect(watch).toBeDefined();
      act(() => watch?.onInsets({top: 0, right: 14, bottom: 6, left: 0}));
      expect(stepper.style.getPropertyValue('--astryx-hit-inset-right')).toBe(
        '14px',
      );
    }
  });

  it.each([
    ['disabled', {isDisabled: true}],
    ['read-only', {isReadOnly: true}],
  ])('watches no hit area for the steppers of a %s field', (_state, props) => {
    render(
      <NumberInput
        label="Quantity"
        value={2}
        onChange={() => {}}
        hasNumberSteppers
        {...props}
      />,
    );
    for (const stepper of steppers()) {
      expect(hitAreaWatches.some(entry => entry.element === stepper)).toBe(
        false,
      );
    }
  });
});
