// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file StackItem.test.tsx
 * @input Uses vitest, @testing-library/react, StyleX, the declaredValue test
 *   helper, StackItem component
 * @output Unit tests for StackItem component behavior
 * @position Testing; validates StackItem.tsx implementation
 *
 * SYNC: When StackItem.tsx changes, update tests to match new behavior
 */

import {describe, it, expect, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import * as stylex from '@stylexjs/stylex';
import {createRef} from 'react';
import {StackItem} from './StackItem';
import {declaredValue} from '../__tests__/stylexDeclarations';

const callerStyles = stylex.create({
  caller: {
    flexGrow: 3,
    alignSelf: 'baseline',
    minWidth: '7px',
    overflow: 'hidden',
  },
});

describe('StackItem', () => {
  it('renders children correctly', () => {
    render(<StackItem>Test content</StackItem>);
    expect(screen.getByText('Test content')).toBeInTheDocument();
  });

  it('renders as div by default', () => {
    render(<StackItem data-testid="stack-item">Content</StackItem>);
    const element = screen.getByTestId('stack-item');
    expect(element.tagName).toBe('DIV');
  });

  it('renders with polymorphic as prop', () => {
    render(
      <StackItem as="section" data-testid="stack-item">
        Content
      </StackItem>,
    );
    const element = screen.getByTestId('stack-item');
    expect(element.tagName).toBe('SECTION');
  });

  it('renders with size prop', () => {
    render(<StackItem size="fill">Content</StackItem>);
    expect(screen.getByText('Content')).toBeInTheDocument();
  });

  it('renders with static size', () => {
    render(<StackItem size="static">Content</StackItem>);
    expect(screen.getByText('Content')).toBeInTheDocument();
  });

  it('renders with crossAlignSelf prop', () => {
    render(<StackItem crossAlignSelf="center">Content</StackItem>);
    expect(screen.getByText('Content')).toBeInTheDocument();
  });

  it('forwards ref correctly', () => {
    const ref = vi.fn();
    render(
      <StackItem ref={ref}>
        <div>Test</div>
      </StackItem>,
    );
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLDivElement));
  });

  it('forwards ref with polymorphic as', () => {
    const ref = vi.fn();
    render(
      <StackItem as="section" ref={ref}>
        <div>Test</div>
      </StackItem>,
    );
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLElement));
  });

  it('passes through additional props', () => {
    render(
      <StackItem data-testid="stack-item" aria-label="Stack item">
        Content
      </StackItem>,
    );
    const element = screen.getByTestId('stack-item');
    expect(element).toHaveAttribute('aria-label', 'Stack item');
  });

  it('applies an overflow class when isScrollable is set', () => {
    const {rerender} = render(
      <StackItem data-testid="stack-item">Content</StackItem>,
    );
    const withoutScroll = screen.getByTestId('stack-item').className;
    rerender(
      <StackItem isScrollable data-testid="stack-item">
        Content
      </StackItem>,
    );
    const withScroll = screen.getByTestId('stack-item').className;
    expect(withScroll).not.toBe(withoutScroll);
  });

  it('composes isScrollable with size="fill"', () => {
    render(
      <StackItem size="fill" isScrollable data-testid="stack-item">
        Content
      </StackItem>,
    );
    expect(screen.getByTestId('stack-item').className).not.toBe('');
  });

  describe('flex contract', () => {
    const item = () => screen.getByTestId('stack-item');

    it('carries the stack-item target and reflects size', () => {
      render(
        <StackItem size="fill" data-testid="stack-item">
          Content
        </StackItem>,
      );
      expect(item()).toHaveClass('astryx-stack-item');
      expect(item()).toHaveAttribute('data-size', 'fill');
    });

    it('reflects its default size, static, so a theme can select it', () => {
      render(<StackItem data-testid="stack-item">Content</StackItem>);
      expect(item()).toHaveAttribute('data-size', 'static');
    });

    it('resets its minimum width and height to zero', () => {
      render(<StackItem data-testid="stack-item">Content</StackItem>);
      expect(declaredValue(item(), 'min-width')).toBe('0');
      expect(declaredValue(item(), 'min-height')).toBe('0');
    });

    it('neither grows nor shrinks by default or when static', () => {
      const {rerender} = render(
        <StackItem data-testid="stack-item">Content</StackItem>,
      );
      expect(declaredValue(item(), 'flex-grow')).toBe('0');
      expect(declaredValue(item(), 'flex-shrink')).toBe('0');
      rerender(
        <StackItem size="static" data-testid="stack-item">
          Content
        </StackItem>,
      );
      expect(declaredValue(item(), 'flex-grow')).toBe('0');
      expect(declaredValue(item(), 'flex-shrink')).toBe('0');
    });

    it('grows to share the remaining space when fill', () => {
      render(
        <StackItem size="fill" data-testid="stack-item">
          Content
        </StackItem>,
      );
      expect(declaredValue(item(), 'flex-grow')).toBe('1');
    });

    it.each([
      ['start', 'flex-start'],
      ['center', 'center'],
      ['end', 'flex-end'],
      ['stretch', 'stretch'],
    ] as const)('maps crossAlignSelf %s to align-self %s', (value, css) => {
      render(
        <StackItem crossAlignSelf={value} data-testid="stack-item">
          Content
        </StackItem>,
      );
      expect(declaredValue(item(), 'align-self')).toBe(css);
    });

    it('leaves the stack cross alignment alone without crossAlignSelf', () => {
      render(<StackItem data-testid="stack-item">Content</StackItem>);
      expect(declaredValue(item(), 'align-self')).toBeNull();
    });

    it('sets overflow auto when scrollable', () => {
      render(
        <StackItem isScrollable size="fill" data-testid="stack-item">
          Content
        </StackItem>,
      );
      expect(declaredValue(item(), 'overflow')).toBe('auto');
    });
  });

  describe('ref and styling inputs', () => {
    const item = () => screen.getByTestId('stack-item');

    it.each([
      ['a default item', {}],
      ['an item rendered as another element', {as: 'section'}],
      ['a scrollable item', {isScrollable: true}],
    ] as const)('passes the ref to the rendered element of %s', (_, props) => {
      const ref = createRef<HTMLElement>();
      render(
        <StackItem {...props} ref={ref} data-testid="stack-item">
          Content
        </StackItem>,
      );
      expect(ref.current).toBe(item());
    });

    it('lets xstyle win over component styles, and keeps className and style', () => {
      render(
        <StackItem
          size="static"
          crossAlignSelf="center"
          isScrollable
          xstyle={callerStyles.caller}
          className="app-item"
          style={{flexShrink: 2}}
          data-testid="stack-item">
          Content
        </StackItem>,
      );
      expect(declaredValue(item(), 'flex-grow')).toBe('3');
      expect(declaredValue(item(), 'align-self')).toBe('baseline');
      expect(declaredValue(item(), 'min-width')).toBe('7px');
      expect(declaredValue(item(), 'overflow')).toBe('hidden');
      expect(item()).toHaveClass('app-item', 'astryx-stack-item');
      expect(item()).toHaveStyle({flexShrink: '2'});
    });
  });

  it('adds no role, name or tab stop', () => {
    render(
      <StackItem size="fill" crossAlignSelf="center" data-testid="stack-item">
        Content
      </StackItem>,
    );
    const item = screen.getByTestId('stack-item');
    expect(item).not.toHaveAttribute('role');
    expect(item).not.toHaveAccessibleName();
    expect(item).not.toHaveAttribute('tabindex');
  });
});

/**
 * `minWidth` (issue #2623): the floor for a `size="fill"` column, so a
 * multi-pane strip holds each pane at its minimum and scrolls instead of
 * squeezing it.
 */
describe('StackItem minWidth', () => {
  it('floors a fill item at minWidth', () => {
    render(
      <StackItem size="fill" minWidth={320} data-testid="stack-item">
        Content
      </StackItem>,
    );
    const computed = getComputedStyle(screen.getByTestId('stack-item'));
    expect(computed.flexGrow).toBe('1');
    expect(computed.minWidth).toBe('320px');
  });

  it('accepts a string minWidth', () => {
    render(
      <StackItem minWidth="50%" data-testid="stack-item">
        Content
      </StackItem>,
    );
    expect(getComputedStyle(screen.getByTestId('stack-item')).minWidth).toBe(
      '50%',
    );
  });

  it('keeps the flex min-height reset when minWidth is set', () => {
    // minWidth replaces only the min-width half of the flex min-size reset;
    // the item must still be able to shrink (and scroll) on the cross axis.
    render(
      <StackItem size="fill" minWidth={320} data-testid="stack-item">
        Content
      </StackItem>,
    );
    expect(getComputedStyle(screen.getByTestId('stack-item')).minHeight).toBe(
      '0',
    );
  });

  it('keeps the flex min-width reset when minWidth is unset', () => {
    render(<StackItem data-testid="stack-item">Content</StackItem>);
    expect(getComputedStyle(screen.getByTestId('stack-item')).minWidth).toBe(
      '0',
    );
  });

  it('does not leak minWidth to the DOM', () => {
    render(
      <StackItem minWidth={320} data-testid="stack-item">
        Content
      </StackItem>,
    );
    expect(screen.getByTestId('stack-item').hasAttribute('minwidth')).toBe(
      false,
    );
  });
});
