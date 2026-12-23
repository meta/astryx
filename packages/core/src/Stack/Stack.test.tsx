// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Stack.test.tsx
 * @input Uses vitest, @testing-library/react, Stack component
 * @output Unit tests for Stack component behavior
 * @position Testing; validates Stack.tsx implementation
 *
 * SYNC: When Stack.tsx changes, update tests to match new behavior
 */

import {describe, it, expect, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import * as stylex from '@stylexjs/stylex';
import {createRef} from 'react';
import {Stack} from './Stack';
import {declaredValue} from '../__tests__/stylexDeclarations';
import {spacingVars} from '../theme/tokens.stylex';
import {
  paddingBlockEndStyles,
  paddingBlockStartStyles,
} from '../Layout/padding.stylex';

/**
 * The functional class output, as an order-insensitive set. StyleX's dev
 * runtime also emits readable debug classes naming the style object a
 * declaration came from ("padding__paddingBlockStyles.2"); those record
 * provenance rather than applied CSS and survive even when the declaration
 * they name loses a merge, so they are dropped here.
 */
function classSet(el: HTMLElement): Set<string> {
  return new Set(
    el.className
      .split(' ')
      .filter(Boolean)
      .filter(c => !c.includes('__') && !c.includes('.')),
  );
}

describe('Stack', () => {
  it('defaults to vertical direction', () => {
    render(
      <Stack data-testid="stack">
        <div>Item 1</div>
        <div>Item 2</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack')).toBeInTheDocument();
  });

  it('renders children correctly', () => {
    render(
      <Stack direction="vertical">
        <div>Item 1</div>
        <div>Item 2</div>
      </Stack>,
    );
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('Item 2')).toBeInTheDocument();
  });

  it('renders as div by default', () => {
    render(
      <Stack direction="vertical" data-testid="stack">
        Content
      </Stack>,
    );
    const element = screen.getByTestId('stack');
    expect(element.tagName).toBe('DIV');
  });

  it('renders with horizontal direction', () => {
    render(
      <Stack direction="horizontal" data-testid="stack">
        <div>Item 1</div>
        <div>Item 2</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack')).toBeInTheDocument();
  });

  it('renders with vertical direction', () => {
    render(
      <Stack direction="vertical" data-testid="stack">
        <div>Item 1</div>
        <div>Item 2</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack')).toBeInTheDocument();
  });

  it('renders with polymorphic as prop', () => {
    render(
      <Stack direction="vertical" as="nav" data-testid="stack">
        Content
      </Stack>,
    );
    const element = screen.getByTestId('stack');
    expect(element.tagName).toBe('NAV');
  });

  it('renders with polymorphic as section', () => {
    render(
      <Stack direction="vertical" as="section" data-testid="stack">
        Content
      </Stack>,
    );
    const element = screen.getByTestId('stack');
    expect(element.tagName).toBe('SECTION');
  });

  it('renders with gap prop', () => {
    render(
      <Stack direction="vertical" gap={4}>
        <div>Item 1</div>
        <div>Item 2</div>
      </Stack>,
    );
    expect(screen.getByText('Item 1')).toBeInTheDocument();
  });

  it('renders with hAlign prop', () => {
    render(
      <Stack direction="vertical" hAlign="center">
        <div>Item 1</div>
      </Stack>,
    );
    expect(screen.getByText('Item 1')).toBeInTheDocument();
  });

  it('renders with vAlign prop', () => {
    render(
      <Stack direction="vertical" vAlign="center">
        <div>Item 1</div>
      </Stack>,
    );
    expect(screen.getByText('Item 1')).toBeInTheDocument();
  });

  it('renders with wrap prop', () => {
    render(
      <Stack direction="vertical" wrap="wrap">
        <div>Item 1</div>
        <div>Item 2</div>
      </Stack>,
    );
    expect(screen.getByText('Item 1')).toBeInTheDocument();
  });

  it('renders horizontal with hAlign and vAlign', () => {
    render(
      <Stack direction="horizontal" hAlign="between" vAlign="center">
        <div>Item 1</div>
        <div>Item 2</div>
      </Stack>,
    );
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('Item 2')).toBeInTheDocument();
  });

  it('renders vertical with hAlign and vAlign', () => {
    render(
      <Stack direction="vertical" hAlign="center" vAlign="between">
        <div>Item 1</div>
        <div>Item 2</div>
      </Stack>,
    );
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('Item 2')).toBeInTheDocument();
  });

  it('forwards ref correctly', () => {
    const ref = vi.fn();
    render(
      <Stack direction="vertical" ref={ref}>
        <div>Test</div>
      </Stack>,
    );
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLElement));
  });

  it('forwards ref with polymorphic as', () => {
    const ref = vi.fn();
    render(
      <Stack direction="vertical" as="section" ref={ref}>
        <div>Test</div>
      </Stack>,
    );
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLElement));
  });

  it('passes through additional props', () => {
    render(
      <Stack
        direction="vertical"
        data-testid="stack"
        aria-label="Stack container">
        <div>Item</div>
      </Stack>,
    );
    const element = screen.getByTestId('stack');
    expect(element).toHaveAttribute('aria-label', 'Stack container');
  });

  it('accepts justify as main-axis alias (horizontal)', () => {
    const {container} = render(
      <Stack direction="horizontal" justify="between">
        <div>A</div>
        <div>B</div>
      </Stack>,
    );
    expect(container.firstChild).toBeInTheDocument();
  });

  it('accepts align as cross-axis alias (horizontal)', () => {
    const {container} = render(
      <Stack direction="horizontal" align="center">
        <div>A</div>
      </Stack>,
    );
    expect(container.firstChild).toBeInTheDocument();
  });

  it('accepts justify as main-axis alias (vertical)', () => {
    const {container} = render(
      <Stack direction="vertical" justify="center">
        <div>A</div>
      </Stack>,
    );
    expect(container.firstChild).toBeInTheDocument();
  });

  it('prefers explicit hAlign/vAlign over aliases', () => {
    const {container} = render(
      <Stack direction="horizontal" hAlign="center" justify="end">
        <div>A</div>
      </Stack>,
    );
    expect(container.firstChild).toBeInTheDocument();
  });

  it('applies numeric width as pixels', () => {
    render(
      <Stack direction="vertical" width={300} data-testid="stack">
        <div>Item</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack')).toHaveStyle({width: '300px'});
  });

  it('applies string width as-is', () => {
    render(
      <Stack direction="vertical" width="100%" data-testid="stack">
        <div>Item</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack')).toHaveStyle({width: '100%'});
  });

  it('applies numeric height as pixels', () => {
    render(
      <Stack direction="horizontal" height={200} data-testid="stack">
        <div>Item</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack')).toHaveStyle({height: '200px'});
  });

  it('applies string height as-is', () => {
    render(
      <Stack direction="horizontal" height="50vh" data-testid="stack">
        <div>Item</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack')).toHaveStyle({height: '50vh'});
  });

  it('applies both width and height together', () => {
    render(
      <Stack direction="vertical" width={400} height="100%" data-testid="stack">
        <div>Item</div>
      </Stack>,
    );
    const el = screen.getByTestId('stack');
    expect(el).toHaveStyle({width: '400px', height: '100%'});
  });

  it('applies a class when padding is set', () => {
    render(
      <Stack padding={3} data-testid="stack">
        <div>Item</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack').className).not.toBe('');
  });

  it('accepts paddingInline and paddingBlock without error', () => {
    render(
      <Stack paddingInline={4} paddingBlock={2} data-testid="stack">
        <div>Item</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack')).toBeInTheDocument();
  });

  it('lets paddingInline/paddingBlock override padding on their axis', () => {
    // padding sets both axes; paddingInline overrides the inline axis. The
    // component should render without conflict and carry a class.
    render(
      <Stack padding={2} paddingInline={5} data-testid="stack">
        <div>Item</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack').className).not.toBe('');
  });

  it('applies a class when isScrollable is set', () => {
    render(
      <Stack isScrollable data-testid="stack">
        <div>Item</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack').className).not.toBe('');
  });

  it('does not set overflow class when isScrollable is false', () => {
    const {rerender} = render(
      <Stack data-testid="stack">
        <div>Item</div>
      </Stack>,
    );
    const withoutScroll = screen.getByTestId('stack').className;
    rerender(
      <Stack isScrollable data-testid="stack">
        <div>Item</div>
      </Stack>,
    );
    const withScroll = screen.getByTestId('stack').className;
    expect(withScroll).not.toBe(withoutScroll);
  });

  it('applies a class when paddingBlockStart is set on its own', () => {
    const {rerender} = render(
      <Stack data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    const baseline = screen.getByTestId('stack').className;
    rerender(
      <Stack paddingBlockStart={2} data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack').className).not.toBe(baseline);
  });

  it('lets paddingBlockStart/paddingBlockEnd override only their own edge', () => {
    const {rerender} = render(
      <Stack padding={4} paddingBlockStart={2} data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    const perEdge = classSet(screen.getByTestId('stack'));
    rerender(
      <Stack
        paddingInline={4}
        paddingBlockStart={2}
        paddingBlockEnd={4}
        data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    expect(perEdge).toEqual(classSet(screen.getByTestId('stack')));
  });

  it('gives paddingBlockEnd precedence over paddingBlock', () => {
    const {rerender} = render(
      <Stack paddingBlock={6} paddingBlockEnd={0} data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    const overridden = classSet(screen.getByTestId('stack'));
    rerender(
      <Stack paddingBlockStart={6} paddingBlockEnd={0} data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    expect(overridden).toEqual(classSet(screen.getByTestId('stack')));
  });

  it('leaves padding/paddingBlock output unchanged when no edge prop is set', () => {
    const {rerender} = render(
      <Stack padding={3} data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    const uniform = classSet(screen.getByTestId('stack'));
    rerender(
      <Stack paddingInline={3} paddingBlock={3} data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    expect(uniform).toEqual(classSet(screen.getByTestId('stack')));
  });

  it('applies a class when paddingInlineStart is set on its own', () => {
    const {rerender} = render(
      <Stack data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    const baseline = screen.getByTestId('stack').className;
    rerender(
      <Stack paddingInlineStart={2} data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    expect(screen.getByTestId('stack').className).not.toBe(baseline);
  });

  it('lets paddingInlineStart/paddingInlineEnd override only their own edge', () => {
    const {rerender} = render(
      <Stack padding={4} paddingInlineStart={2} data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    const perEdge = classSet(screen.getByTestId('stack'));
    rerender(
      <Stack
        paddingInlineStart={2}
        paddingInlineEnd={4}
        paddingBlock={4}
        data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    expect(perEdge).toEqual(classSet(screen.getByTestId('stack')));
  });

  it('gives paddingInlineEnd precedence over paddingInline', () => {
    const {rerender} = render(
      <Stack paddingInline={6} paddingInlineEnd={0} data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    const overridden = classSet(screen.getByTestId('stack'));
    rerender(
      <Stack paddingInlineStart={6} paddingInlineEnd={0} data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    expect(overridden).toEqual(classSet(screen.getByTestId('stack')));
  });

  it('resolves all four edges independently', () => {
    // One prop per edge, each a different step: the four-edge spelling and the
    // shorthand-plus-overrides spelling must agree.
    const {rerender} = render(
      <Stack
        paddingInlineStart={1}
        paddingInlineEnd={2}
        paddingBlockStart={3}
        paddingBlockEnd={4}
        data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    const explicit = classSet(screen.getByTestId('stack'));
    rerender(
      <Stack
        padding={4}
        paddingInlineStart={1}
        paddingInlineEnd={2}
        paddingBlockStart={3}
        data-testid="stack">
        <div>Content</div>
      </Stack>,
    );
    expect(explicit).toEqual(classSet(screen.getByTestId('stack')));
  });
});

const contractStyles = stylex.create({
  caller: {
    columnGap: '13px',
    marginInlineStart: '5px',
    paddingInlineStart: '9px',
    overflow: 'hidden',
  },
});

const box = () => screen.getByTestId('stack');

describe('Stack layout contract', () => {
  it('reflects a vertical direction and lays out a column', () => {
    render(<Stack data-testid="stack" />);
    expect(box()).toHaveAttribute('data-direction', 'vertical');
    expect(box()).toHaveClass('astryx-stack');
    expect(declaredValue(box(), 'display')).toBe('flex');
    expect(declaredValue(box(), 'flex-direction')).toBe('column');
  });

  it('lays out a row when horizontal', () => {
    render(<Stack direction="horizontal" data-testid="stack" />);
    expect(box()).toHaveAttribute('data-direction', 'horizontal');
    expect(declaredValue(box(), 'flex-direction')).toBe('row');
  });

  it('maps hAlign and vAlign to the axes of a horizontal stack', () => {
    render(
      <Stack
        direction="horizontal"
        hAlign="between"
        vAlign="end"
        data-testid="stack"
      />,
    );
    expect(declaredValue(box(), 'justify-content')).toBe('space-between');
    expect(declaredValue(box(), 'align-items')).toBe('flex-end');
  });

  it('maps hAlign and vAlign to the axes of a vertical stack', () => {
    render(<Stack hAlign="center" vAlign="evenly" data-testid="stack" />);
    expect(declaredValue(box(), 'align-items')).toBe('center');
    expect(declaredValue(box(), 'justify-content')).toBe('space-evenly');
  });

  it('maps justify and align to the main and cross axes of a vertical stack', () => {
    render(<Stack justify="end" align="start" data-testid="stack" />);
    expect(declaredValue(box(), 'justify-content')).toBe('flex-end');
    expect(declaredValue(box(), 'align-items')).toBe('flex-start');
  });

  it('lets hAlign and vAlign win over the aliases on a vertical stack', () => {
    render(
      <Stack
        hAlign="end"
        vAlign="center"
        justify="start"
        align="stretch"
        data-testid="stack"
      />,
    );
    expect(declaredValue(box(), 'align-items')).toBe('flex-end');
    expect(declaredValue(box(), 'justify-content')).toBe('center');
  });

  it('ignores a main-axis value on the cross axis', () => {
    render(<Stack hAlign="between" data-testid="stack" />);
    expect(declaredValue(box(), 'align-items')).toBeNull();
    expect(declaredValue(box(), 'justify-content')).toBeNull();
  });

  it('ignores a cross-axis value on the main axis', () => {
    render(<Stack vAlign="stretch" data-testid="stack" />);
    expect(declaredValue(box(), 'justify-content')).toBeNull();
    expect(declaredValue(box(), 'align-items')).toBeNull();
  });

  it('ignores off-axis values on a horizontal stack', () => {
    render(
      <Stack
        direction="horizontal"
        hAlign="stretch"
        vAlign="between"
        data-testid="stack"
      />,
    );
    expect(declaredValue(box(), 'justify-content')).toBeNull();
    expect(declaredValue(box(), 'align-items')).toBeNull();
  });

  it('lets hAlign and vAlign win over the aliases on a horizontal stack', () => {
    render(
      <Stack
        direction="horizontal"
        hAlign="center"
        vAlign="end"
        justify="start"
        align="stretch"
        data-testid="stack"
      />,
    );
    expect(declaredValue(box(), 'justify-content')).toBe('center');
    expect(declaredValue(box(), 'align-items')).toBe('flex-end');
  });

  it('leaves the browser alignment defaults when no alignment is set', () => {
    render(<Stack direction="horizontal" data-testid="stack" />);
    expect(declaredValue(box(), 'align-items')).toBeNull();
    expect(declaredValue(box(), 'justify-content')).toBeNull();
  });

  it('sets equal row and column gaps from the spacing scale', () => {
    render(<Stack gap={3} data-testid="stack" />);
    expect(declaredValue(box(), 'row-gap')).toBe(spacingVars['--spacing-3']);
    expect(declaredValue(box(), 'column-gap')).toBe(spacingVars['--spacing-3']);
  });

  it.each(['wrap', 'wrap-reverse'] as const)(
    'wraps a vertical stack with wrap="%s"',
    wrap => {
      render(<Stack wrap={wrap} data-testid="stack" />);
      expect(declaredValue(box(), 'flex-wrap')).toBe(wrap);
      expect(box()).toHaveAttribute('data-wrap', wrap);
    },
  );

  it('scrolls its overflow when isScrollable', () => {
    render(<Stack isScrollable data-testid="stack" />);
    expect(declaredValue(box(), 'overflow')).toBe('auto');
  });
});

describe('Stack padding precedence', () => {
  const blockClass = (
    styles: typeof paddingBlockStartStyles | typeof paddingBlockEndStyles,
    step: 1 | 2 | 4 | 8,
  ) => {
    const classes = (stylex.props(styles[step]).className ?? '')
      .split(' ')
      .filter(c => c !== '' && !c.includes('__') && !c.includes('.'));
    expect(classes).not.toHaveLength(0);
    return classes;
  };

  const inlineEdges = (el: HTMLElement) => ({
    inlineStart: declaredValue(el, 'padding-inline-start'),
    inlineEnd: declaredValue(el, 'padding-inline-end'),
  });

  it('lets an axis prop win over padding on both edges of its axis only', () => {
    render(<Stack padding={1} paddingInline={4} data-testid="stack" />);
    expect(inlineEdges(box())).toEqual({
      inlineStart: spacingVars['--spacing-4'],
      inlineEnd: spacingVars['--spacing-4'],
    });
    expect(box()).toHaveClass(
      ...blockClass(paddingBlockStartStyles, 1),
      ...blockClass(paddingBlockEndStyles, 1),
    );
  });

  it('lets paddingBlock win over padding on both block edges only', () => {
    render(<Stack padding={1} paddingBlock={4} data-testid="stack" />);
    expect(inlineEdges(box())).toEqual({
      inlineStart: spacingVars['--spacing-1'],
      inlineEnd: spacingVars['--spacing-1'],
    });
    expect(box()).toHaveClass(
      ...blockClass(paddingBlockStartStyles, 4),
      ...blockClass(paddingBlockEndStyles, 4),
    );
    expect(box()).not.toHaveClass(...blockClass(paddingBlockStartStyles, 1));
  });

  it('lets each start edge win over its axis prop', () => {
    render(
      <Stack
        paddingInline={2}
        paddingBlock={2}
        paddingInlineStart={6}
        paddingBlockStart={8}
        data-testid="stack"
      />,
    );
    expect(inlineEdges(box())).toEqual({
      inlineStart: spacingVars['--spacing-6'],
      inlineEnd: spacingVars['--spacing-2'],
    });
    expect(box()).toHaveClass(
      ...blockClass(paddingBlockStartStyles, 8),
      ...blockClass(paddingBlockEndStyles, 2),
    );
    expect(box()).not.toHaveClass(...blockClass(paddingBlockStartStyles, 2));
  });

  it('publishes none of its own padding, and ends the inherited padding on each padded edge', () => {
    render(<Stack padding={4} data-testid="stack" />);
    for (const name of [
      '--container-padding-inline-start',
      '--container-padding-inline-end',
      '--container-padding-block-start',
      '--container-padding-block-end',
    ]) {
      expect(declaredValue(box(), name)).toBe('initial');
      expect(box().style.getPropertyValue(name)).toBe('');
    }
    // Layout's own inset values stay, so a Layout's regions keep the
    // nearest padding container's inset.
    expect(declaredValue(box(), '--layout-padding-outer-x')).toBeNull();
    expect(declaredValue(box(), '--layout-padding-outer-y')).toBeNull();
  });

  it('leaves the inherited padding on an edge it does not pad', () => {
    render(<Stack paddingBlock={4} paddingInline={0} data-testid="stack" />);
    expect(declaredValue(box(), '--container-padding-block-start')).toBe(
      'initial',
    );
    expect(declaredValue(box(), '--container-padding-block-end')).toBe(
      'initial',
    );
    expect(declaredValue(box(), '--container-padding-inline-start')).toBeNull();
    expect(declaredValue(box(), '--container-padding-inline-end')).toBeNull();
  });
});

describe('Stack sizing, ref and styling inputs', () => {
  it('keeps its sizing props over the same properties in caller style', () => {
    render(
      <Stack
        height={120}
        maxWidth="40rem"
        minHeight={64}
        style={{height: 1, maxWidth: 1, minHeight: 1, opacity: 0.5}}
        data-testid="stack"
      />,
    );
    expect(box().style.height).toBe('120px');
    expect(box().style.maxWidth).toBe('40rem');
    expect(box().style.minHeight).toBe('64px');
    expect(box().style.opacity).toBe('0.5');
  });

  it('points the ref at the rendered element', () => {
    const ref = createRef<HTMLElement>();
    render(<Stack ref={ref} as="section" data-testid="stack" />);
    expect(ref.current).toBe(box());
  });

  it('lets xstyle win over component styles, and keeps className', () => {
    render(
      <Stack
        gap={2}
        padding={2}
        isScrollable
        xstyle={contractStyles.caller}
        className="app-stack"
        data-testid="stack"
      />,
    );
    expect(declaredValue(box(), 'column-gap')).toBe('13px');
    expect(declaredValue(box(), 'row-gap')).toBe(spacingVars['--spacing-2']);
    expect(declaredValue(box(), 'padding-inline-start')).toBe('9px');
    expect(declaredValue(box(), 'padding-inline-end')).toBe(
      spacingVars['--spacing-2'],
    );
    expect(declaredValue(box(), 'overflow')).toBe('hidden');
    expect(declaredValue(box(), 'margin-inline-start')).toBe('5px');
    expect(box()).toHaveClass('app-stack', 'astryx-stack');
  });

  it('adds no role, name or tab stop on a vertical stack', () => {
    render(<Stack data-testid="stack" />);
    expect(box()).not.toHaveAttribute('role');
    expect(box()).not.toHaveAccessibleName();
    expect(box()).not.toHaveAttribute('tabindex');
  });
});
