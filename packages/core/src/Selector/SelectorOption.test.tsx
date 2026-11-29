// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectorOption.test.tsx
 * @input Uses SelectorOption, Testing Library
 * @output Tests the SelectorOption row: its icon, label, description and end
 *   content, the `selector-option` target with the caller's class and style,
 *   and that the row has no role, no tabindex and nothing focusable inside
 * @position Colocated behavior test for SelectorOption
 */

import {forwardRef, type SVGProps} from 'react';
import {describe, it, expect} from 'vitest';
import {render, screen} from '@testing-library/react';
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

function Glyph(props: SVGProps<SVGSVGElement>) {
  return <svg data-testid="glyph" {...props} />;
}

// Heroicons are forwardRef components; this case takes their icon path.
// eslint-disable-next-line @eslint-react/no-forward-ref
const ForwardGlyph = forwardRef<SVGSVGElement, SVGProps<SVGSVGElement>>(
  (props, ref) => <svg ref={ref} data-testid="glyph" {...props} />,
);
ForwardGlyph.displayName = 'ForwardGlyph';

describe('SelectorOption', () => {
  it.each([
    ['a function component', Glyph],
    ['a forwardRef component', ForwardGlyph],
    ['a semantic name', 'search'],
  ] as const)(
    'draws %s as a small secondary decorative Icon before the label',
    (_kind, glyph) => {
      render(<SelectorOption icon={glyph} label="Alice" description="Admin" />);
      const icon = rowOf('Alice').querySelector('.astryx-icon');
      expect(icon).not.toBeNull();
      expect(icon).toHaveAttribute('data-size', 'sm');
      expect(icon).toHaveAttribute('data-color', 'secondary');
      expect(icon?.closest('[aria-hidden="true"]')).not.toBeNull();
      const label = screen.getByText('Alice');
      expect(
        icon!.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(screen.getByText('Admin')).toBeInTheDocument();
    },
  );

  it('renders other icon content as the caller gave it', () => {
    render(
      <SelectorOption icon={<span data-testid="mark">A</span>} label="Alice" />,
    );
    const mark = screen.getByTestId('mark');
    expect(mark.closest('.astryx-icon')).toBeNull();
    expect(mark.closest('[aria-hidden="true"]')).toBeNull();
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

  it('gives the row no role, no tabindex and nothing focusable inside', () => {
    render(<SelectorOption label="Alice" description="Admin" />);
    const row = rowOf('Alice');
    expect(row).not.toHaveAttribute('role');
    expect(row).not.toHaveAttribute('tabindex');
    expect(
      row.querySelector('button, a[href], input, select, textarea, [tabindex]'),
    ).toBeNull();
  });
});
