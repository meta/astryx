// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectorOption.test.tsx
 * @input Uses SelectorOption, Item, Testing Library
 * @output Tests the SelectorOption row: its icon, label, description and end
 *   content, the caller's layout outside an InputGroup, the `selector-option`
 *   target with the caller's class and style, and that the row adds no role
 *   or tab stop
 * @position Colocated behavior test for SelectorOption
 */

import {describe, it, expect} from 'vitest';
import {render, screen} from '@testing-library/react';
import {Item} from '../Item';
import {SelectorOption} from './SelectorOption';

function rowOf(label: string): HTMLElement {
  const row = screen
    .getByText(label)
    .closest<HTMLElement>('.astryx-selector-option');
  if (row == null) {
    throw new Error(`no selector-option row holds ${label}`);
  }
  return row;
}

function labelClasses(label: string): Set<string> {
  return new Set(
    (screen.getByText(label).parentElement?.className ?? '').split(' '),
  );
}

describe('SelectorOption', () => {
  it('draws an icon component as a small secondary decorative Icon before the label', () => {
    function Glyph(props: React.SVGProps<SVGSVGElement>) {
      return <svg data-testid="glyph" {...props} />;
    }
    render(<SelectorOption icon={Glyph} label="Alice" description="Admin" />);
    const icon = screen.getByTestId('glyph').closest('.astryx-icon');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute('data-size', 'sm');
    expect(icon).toHaveAttribute('data-color', 'secondary');
    expect(icon?.closest('[aria-hidden="true"]')).not.toBeNull();
    const label = screen.getByText('Alice');
    expect(
      icon!.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('Admin')).toBeInTheDocument();
  });

  it('renders other icon content as the caller gave it', () => {
    render(
      <SelectorOption icon={<span data-testid="mark">A</span>} label="Alice" />,
    );
    const mark = screen.getByTestId('mark');
    expect(mark.closest('.astryx-icon')).toBeNull();
    expect(rowOf('Alice')).toContainElement(mark);
  });

  it('renders end content after the label and description', () => {
    render(
      <SelectorOption
        label="Alice"
        description="Admin"
        endContent={<span data-testid="end">3</span>}
      />,
    );
    const end = screen.getByTestId('end');
    expect(rowOf('Alice')).toContainElement(end);
    expect(
      screen.getByText('Admin').compareDocumentPosition(end) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("keeps the caller's inline layout outside an InputGroup", () => {
    const stacked = render(<Item label="Private" description="Why" />);
    const stackedClasses = labelClasses('Private');
    stacked.unmount();
    const inline = render(
      <Item label="Private" description="Why" layout="inline" />,
    );
    const inlineOnly = [...labelClasses('Private')].filter(
      name => name !== '' && !stackedClasses.has(name),
    );
    inline.unmount();
    expect(inlineOnly.length).toBeGreaterThan(0);

    render(
      <SelectorOption label="Private" description="Why" layout="inline" />,
    );
    const classes = labelClasses('Private');
    expect(inlineOnly.every(name => classes.has(name))).toBe(true);
  });

  it('passes className and style to the row', () => {
    render(
      <SelectorOption
        label="Alice"
        className="caller-row"
        style={{color: 'rgb(1, 2, 3)'}}
      />,
    );
    const row = rowOf('Alice');
    expect(row).toHaveClass('caller-row');
    expect(row.style.color).toBe('rgb(1, 2, 3)');
  });

  it('adds no role and no tab stop to the row', () => {
    render(<SelectorOption label="Alice" description="Admin" />);
    const row = rowOf('Alice');
    expect(row).not.toHaveAttribute('role');
    expect(row).not.toHaveAttribute('tabindex');
  });
});
