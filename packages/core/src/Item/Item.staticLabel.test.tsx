// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Item.staticLabel.test.tsx
 * @input Uses vitest, @testing-library/react, StaticLabelItem and Item
 * @output Tests that StaticLabelItem renders the same DOM as Item for a row
 *   with only a string label, and that it renders Item under an edge control
 *   or where a control needs the row's label
 * @position Testing; validates StaticLabelItem against Item
 */

import * as stylex from '@stylexjs/stylex';
import {describe, expect, it} from 'vitest';
import {cleanup, render} from '@testing-library/react';
import {Item} from './Item';
import {StaticLabelItem, type StaticLabelItemProps} from './StaticLabelItem';
import {ItemLabelNeededContext} from './ItemLabelContext';
import {ItemTrailingContext} from './ItemTrailingContext';

const callerStyles = stylex.create({
  row: {
    paddingInline: 8,
  },
});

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

const LABEL = 'Africa/Bamako';

describe('StaticLabelItem', () => {
  it.each<[string, Omit<StaticLabelItemProps, 'label'>]>([
    ['the defaults', {}],
    ['compact density', {density: 'compact'}],
    ['spacious density', {density: 'spacious'}],
    ['start alignment', {align: 'start'}],
    ['first-line alignment', {align: 'first-line'}],
    ['a class and a style', {className: 'caller', style: {color: 'red'}}],
    ['an xstyle', {xstyle: callerStyles.row}],
  ])('renders the same DOM as Item with %s', (_name, props) => {
    expect(markupOf(<StaticLabelItem label={LABEL} {...props} />)).toBe(
      markupOf(<Item label={LABEL} {...props} />),
    );
  });

  it('renders Item under an edge control, so the row shows the control', () => {
    const edge = {
      control: <button type="button">Move</button>,
      edge: 'end',
    } as const;
    const markup = markupOf(
      <ItemTrailingContext value={edge}>
        <StaticLabelItem label={LABEL} />
      </ItemTrailingContext>,
    );
    expect(markup).toContain('Move');
    expect(markup).toBe(
      markupOf(
        <ItemTrailingContext value={edge}>
          <Item label={LABEL} />
        </ItemTrailingContext>,
      ),
    );
  });

  it('renders Item where a control needs the label, so the label has an id', () => {
    const markup = markupOf(
      <ItemLabelNeededContext value>
        <StaticLabelItem label={LABEL} />
      </ItemLabelNeededContext>,
    );
    expect(markup).toContain(' id="');
    expect(withoutIds(markup)).toBe(
      withoutIds(
        markupOf(
          <ItemLabelNeededContext value>
            <Item label={LABEL} />
          </ItemLabelNeededContext>,
        ),
      ),
    );
  });
});
