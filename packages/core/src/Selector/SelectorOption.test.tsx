// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectorOption.test.tsx
 * @input Uses SelectorOption, Testing Library
 * @output Tests the SelectorOption row: its icon, label, description and end
 *   content, the `selector-option` target with the caller's class and style,
 *   the caller's `xstyle` applied after the row's base reset,
 *   that the row has no role, no tabindex and nothing focusable inside, that
 *   its `ref` and DOM props reach the row, and that a prop the option row
 *   owns, or an Item prop, does not, and that an option with only a
 *   string label renders as Item renders it
 * @position Colocated behavior test for SelectorOption
 */

import {createRef, forwardRef, type SVGProps} from 'react';
import * as stylex from '@stylexjs/stylex';
import {describe, it, expect, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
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

const callerStyles = stylex.create({
  row: {
    paddingInline: 8,
    borderRadius: 4,
  },
});

/** The atomic StyleX classes on an element, without debug or target names. */
function classesOf(element: HTMLElement): Set<string> {
  return new Set(
    element.className.split(/\s+/).filter(name => /^x[a-z0-9]+$/.test(name)),
  );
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

  it('connects its ref to the row', () => {
    const ref = createRef<HTMLElement>();
    render(<SelectorOption ref={ref} label="Alice" />);
    expect(ref.current).toBe(rowOf('Alice'));
  });

  it('passes DOM, data, ARIA and event props to the row', () => {
    const onPointerDown = vi.fn();
    const onMouseEnter = vi.fn();
    render(
      <SelectorOption
        label="Alice"
        id="alice-row"
        part="option-row"
        data-testid="alice"
        aria-describedby="alice-note"
        onPointerDown={onPointerDown}
        onMouseEnter={onMouseEnter}
      />,
    );
    const row = rowOf('Alice');
    expect(row).toHaveAttribute('id', 'alice-row');
    expect(row).toHaveAttribute('part', 'option-row');
    expect(row).toHaveAttribute('data-testid', 'alice');
    expect(row).toHaveAttribute('aria-describedby', 'alice-note');
    fireEvent.pointerDown(row);
    fireEvent.mouseEnter(row);
    expect(onPointerDown).toHaveBeenCalledTimes(1);
    expect(onMouseEnter).toHaveBeenCalledTimes(1);
  });

  it('keeps the role, the selected state and the press for the option row', () => {
    const onClick = vi.fn();
    // A caller using the props from JavaScript, past the type, with Item's own
    // props too.
    const callerProps = {
      role: 'button',
      'aria-selected': true,
      'aria-disabled': true,
      'aria-current': 'true',
      onClick,
      tabIndex: 0,
      href: '/alice',
      isSelected: true,
      isDisabled: true,
    } as unknown as Record<string, never>;
    render(<SelectorOption label="Alice" {...callerProps} />);
    const row = rowOf('Alice');
    expect(row).not.toHaveAttribute('role');
    expect(row).not.toHaveAttribute('aria-selected');
    expect(row).not.toHaveAttribute('aria-disabled');
    expect(row).not.toHaveAttribute('aria-current');
    expect(row).not.toHaveAttribute('tabindex');
    expect(row).not.toHaveAttribute('data-selected');
    expect(row).not.toHaveAttribute('data-disabled');
    // One press target: no invisible action button inside the row.
    expect(row.querySelector('button, a[href], [tabindex]')).toBeNull();
    fireEvent.click(row);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("applies the caller's xstyle after the row's base reset", () => {
    const {unmount} = render(<SelectorOption label="Alice" />);
    const base = classesOf(rowOf('Alice'));
    unmount();
    render(<SelectorOption label="Alice" xstyle={callerStyles.row} />);
    const styled = classesOf(rowOf('Alice'));
    const caller = classesOf({
      className: stylex.props(callerStyles.row).className ?? '',
    } as HTMLElement);
    expect(caller.size).toBeGreaterThan(0);
    // The caller's padding and radius reach the row.
    for (const name of caller) {
      expect(styled).toContain(name);
    }
    // They replace the base reset's padding and radius, not sit beside them.
    const replaced = [...base].filter(name => !styled.has(name));
    expect(replaced.length).toBeGreaterThanOrEqual(caller.size);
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

  it('renders an option with only a string label as Item renders it', () => {
    const props = {
      label: 'Alice',
      className: 'caller',
      style: {color: 'red'},
      xstyle: callerStyles.row,
    };
    // Tests compile StyleX in dev mode, which adds one `File__styles.key`
    // class per style; the package build does not. The atomic classes stay.
    const withoutDevClassNames = (markup: string) =>
      markup.replace(/ ?\b[A-Za-z][\w$]*__[\w$.]+/g, '');
    const fast = render(<SelectorOption {...props} />).container.innerHTML;
    cleanup();
    // `description={false}` renders nothing, but the row goes through Item.
    const throughItem = render(
      <SelectorOption {...props} description={false} />,
    ).container.innerHTML;
    expect(withoutDevClassNames(fast)).toBe(withoutDevClassNames(throughItem));
  });
});
