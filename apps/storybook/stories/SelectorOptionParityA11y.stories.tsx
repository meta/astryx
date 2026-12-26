// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectorOptionParityA11y.stories.tsx
 * @input Uses Selector and SelectorOption
 * @output Browser fixtures that show one label as a label-only option and as
 *   an option that renders Item, in a Selector of each size
 * @position Stable fixtures for SelectorOptionParity.a11y.chromium.spec.ts
 *
 * A label-only option renders Selector's own copy of Item's row. The other
 * option has `description={false}`, which renders nothing but sends the row
 * through Item. The spec compares the two rows in a real engine.
 */

import type {Meta, StoryObj} from '@storybook/react';
import {Selector} from '../../../packages/core/src/Selector/Selector';
import {SelectorOption} from '../../../packages/core/src/Selector/SelectorOption';

const LABEL = 'Africa/Bamako';

const OPTIONS = [
  {value: 'label-only', label: LABEL},
  {value: 'item', label: LABEL},
];

const SIZES = ['sm', 'md', 'lg'] as const;

const meta: Meta = {
  title: 'a11y/Selector option parity',
  tags: ['no-visual'],
};
export default meta;

/** One label, as a label-only option and through Item, at each size. */
export const Sizes: StoryObj = {
  name: 'sizes',
  render: () => (
    <div data-parity-fixture="">
      {SIZES.map(size => (
        <Selector
          key={size}
          label={`Time zone ${size}`}
          size={size}
          options={OPTIONS}
          renderOption={option =>
            option.value === 'item' ? (
              <SelectorOption label={option.label ?? ''} description={false} />
            ) : (
              <SelectorOption label={option.label ?? ''} />
            )
          }
        />
      ))}
    </div>
  ),
};
