// Copyright (c) Meta Platforms, Inc. and affiliates.

import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stylex from '@stylexjs/stylex';
import {describe, it, expect, vi} from 'vitest';

import {Sticky} from '../Sticky';

const customStyles = stylex.create({custom: {marginTop: 16}});

/**
 * The computed edge for each side. The block edges are inline logical
 * properties; the inline edges come from StyleX classes, whose `var(--x-*)`
 * indirection is resolved to the value the style carries.
 */
function edgeValue(
  element: HTMLElement,
  edge: keyof ReturnType<typeof rawEdges>,
) {
  const raw = rawEdges(element)[edge];
  const match = /^var\((--[\w-]+)\)$/.exec(raw);
  const value =
    match == null ? raw : element.style.getPropertyValue(match[1]) || raw;
  return value === '0px' ? '0' : value;
}

function rawEdges(element: HTMLElement) {
  const style = getComputedStyle(element);
  return {
    blockStart: style.insetBlockStart,
    blockEnd: style.insetBlockEnd,
    inlineStart: style.insetInlineStart,
    inlineEnd: style.insetInlineEnd,
  };
}

function computedEdges(element: HTMLElement) {
  return {
    blockStart: edgeValue(element, 'blockStart'),
    blockEnd: edgeValue(element, 'blockEnd'),
    inlineStart: edgeValue(element, 'inlineStart'),
    inlineEnd: edgeValue(element, 'inlineEnd'),
  };
}

function pinToStart(element: HTMLElement) {
  expect(getComputedStyle(element).position).toBe('sticky');
  expect(parseFloat(edgeValue(element, 'blockStart'))).toBe(0);
  expect(computedEdges(element)).toEqual({
    blockStart: edgeValue(element, 'blockStart'),
    blockEnd: '',
    inlineStart: '',
    inlineEnd: '',
  });
}

describe('Sticky component', () => {
  it('renders children with default props', () => {
    render(
      <Sticky>
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    expect(screen.getByTestId('child')).toBeInTheDocument();
  });

  it('sticks to the block start edge by default', () => {
    render(
      <Sticky data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    pinToStart(stickyElement);
    expect(computedEdges(stickyElement)).toEqual({
      blockStart: '0',
      blockEnd: '',
      inlineStart: '',
      inlineEnd: '',
    });
  });

  it('sticks to the inline start edge when axis="inline"', () => {
    render(
      <Sticky axis="inline" data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(getComputedStyle(stickyElement).position).toBe('sticky');
    expect(computedEdges(stickyElement)).toEqual({
      blockStart: '',
      blockEnd: '',
      inlineStart: '0',
      inlineEnd: '',
    });
  });

  it('sticks to both start edges when axis="both"', () => {
    render(
      <Sticky axis="both" data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(getComputedStyle(stickyElement).position).toBe('sticky');
    expect(computedEdges(stickyElement)).toEqual({
      blockStart: '0',
      blockEnd: '',
      inlineStart: '0',
      inlineEnd: '',
    });
  });

  it('applies the block start inset', () => {
    render(
      <Sticky axis="block" inset={{blockStart: 16}} data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    expect(computedEdges(screen.getByTestId('sticky'))).toEqual({
      blockStart: '16px',
      blockEnd: '',
      inlineStart: '',
      inlineEnd: '',
    });
  });

  it('pins to the block end edge only when only blockEnd is set', () => {
    render(
      <Sticky axis="block" inset={{blockEnd: 0}} data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    expect(computedEdges(screen.getByTestId('sticky'))).toEqual({
      blockStart: '',
      blockEnd: '0',
      inlineStart: '',
      inlineEnd: '',
    });
  });

  it('applies both block edges when both are set', () => {
    render(
      <Sticky
        axis="block"
        inset={{blockStart: 8, blockEnd: 16}}
        data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    expect(computedEdges(screen.getByTestId('sticky'))).toEqual({
      blockStart: '8px',
      blockEnd: '16px',
      inlineStart: '',
      inlineEnd: '',
    });
  });

  it('pins to the inline end edge only when only inlineEnd is set', () => {
    render(
      <Sticky axis="inline" inset={{inlineEnd: 8}} data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    expect(computedEdges(screen.getByTestId('sticky'))).toEqual({
      blockStart: '',
      blockEnd: '',
      inlineStart: '',
      inlineEnd: '8px',
    });
  });

  it('applies the inline start inset', () => {
    render(
      <Sticky axis="inline" inset={{inlineStart: 8}} data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    expect(computedEdges(screen.getByTestId('sticky'))).toEqual({
      blockStart: '',
      blockEnd: '',
      inlineStart: '8px',
      inlineEnd: '',
    });
  });

  it('keeps the start edge fallback on an axis with no inset set', () => {
    render(
      <Sticky axis="both" inset={{blockStart: 24}} data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    expect(computedEdges(screen.getByTestId('sticky'))).toEqual({
      blockStart: '24px',
      blockEnd: '',
      inlineStart: '0',
      inlineEnd: '',
    });
  });

  it('sets the block edges as logical inline properties, not top and bottom', () => {
    render(
      <Sticky
        axis="block"
        inset={{blockStart: 8, blockEnd: 16}}
        data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement.style.getPropertyValue('inset-block-start')).toBe(
      '8px',
    );
    expect(stickyElement.style.getPropertyValue('inset-block-end')).toBe(
      '16px',
    );
    expect(getComputedStyle(stickyElement).top).toBe('');
    expect(getComputedStyle(stickyElement).bottom).toBe('');
  });

  it('ignores the inset of an axis that is not enabled', () => {
    render(
      <Sticky
        axis="block"
        inset={{blockEnd: 8, inlineEnd: 8}}
        data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    expect(computedEdges(screen.getByTestId('sticky'))).toEqual({
      blockStart: '',
      blockEnd: '8px',
      inlineStart: '',
      inlineEnd: '',
    });
  });

  it('leaves the caller position alone when disabled', () => {
    render(
      <Sticky
        isEnabled={false}
        style={{position: 'relative'}}
        data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(getComputedStyle(stickyElement).position).toBe('relative');
    expect(computedEdges(stickyElement)).toEqual({
      blockStart: '',
      blockEnd: '',
      inlineStart: '',
      inlineEnd: '',
    });
  });

  it('renders with custom className', () => {
    render(
      <Sticky className="custom-class" data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    expect(screen.getByTestId('sticky')).toHaveClass('custom-class');
  });

  it('passes through additional props', async () => {
    const handleClick = vi.fn();

    render(
      <Sticky onClick={handleClick} data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const element = screen.getByTestId('sticky');
    const user = userEvent.setup();
    await user.click(element);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('applies consumer StyleX styles', () => {
    render(
      <Sticky
        axis="block"
        inset={{blockStart: 0}}
        xstyle={customStyles.custom}
        data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    expect(getComputedStyle(screen.getByTestId('sticky')).marginTop).toBe(
      '16px',
    );
  });
});
