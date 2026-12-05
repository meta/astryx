// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectorStaticLabelRow.test.tsx
 * @input Uses vitest, @testing-library/react, SelectorStaticLabelRow, Item,
 *   and Item's edge-control and label-needed seams
 * @output Tests that SelectorStaticLabelRow renders the same DOM and atomic
 *   classes as Item for a row with only a string label, also in a row that
 *   sets both seams
 * @position Testing; validates SelectorStaticLabelRow against Item
 */

import {describe, expect, it} from 'vitest';
import {cleanup, render} from '@testing-library/react';
import {Item} from '../Item/Item';
import {ItemLabelNeededContext} from '../Item/ItemLabelContext';
import {ItemTrailingContext} from '../Item/ItemTrailingContext';
import {SelectorStaticLabelRow} from './SelectorStaticLabelRow';

/** The markup of a render, which is then removed. */
function markupOf(element: React.ReactElement): string {
  const markup = render(element).container.innerHTML;
  cleanup();
  return markup;
}

/** The markup with each `useId` id replaced by one name. */
function withoutIds(markup: string): string {
  return markup.replace(/ id="[^"]*"/g, ' id="ID"');
}

/**
 * The markup without StyleX's dev class names. Tests compile StyleX in dev
 * mode, which adds one `File__styles.key` class per style; the package build
 * does not. The atomic classes, which carry the styles, stay.
 */
function withoutDevClassNames(markup: string): string {
  return markup.replace(/ ?\b[A-Za-z][\w$]*__[\w$.]+/g, '');
}

const LABEL = 'Africa/Bamako';

describe('SelectorStaticLabelRow', () => {
  it('renders the same DOM as Item', () => {
    expect(
      withoutDevClassNames(markupOf(<SelectorStaticLabelRow label={LABEL} />)),
    ).toBe(withoutDevClassNames(markupOf(<Item label={LABEL} />)));
  });

  it('renders the same DOM as Item inside a row that sets both seams', () => {
    // Item resets the edge-control and label-needed seams for what it
    // renders, so an option row in an Item's slot never sees them.
    const edge = {
      control: <button type="button">Move</button>,
      edge: 'end',
    } as const;
    const inRow = (row: React.ReactElement) =>
      withoutDevClassNames(
        withoutIds(
          markupOf(
            <ItemTrailingContext value={edge}>
              <ItemLabelNeededContext value>
                <Item label="Time zone" endContent={row} />
              </ItemLabelNeededContext>
            </ItemTrailingContext>,
          ),
        ),
      );
    const markup = inRow(<SelectorStaticLabelRow label={LABEL} />);
    expect(markup).toContain('Move');
    expect(markup).toBe(inRow(<Item label={LABEL} />));
  });
});
