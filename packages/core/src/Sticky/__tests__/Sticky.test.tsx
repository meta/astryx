// Copyright (c) Meta Platforms, Inc. and affiliates.

import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stylex from '@stylexjs/stylex';
import {describe, it, expect, vi} from 'vitest';

import {Sticky} from '../Sticky';

const customStyles = stylex.create({custom: {marginTop: 16}});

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
    expect(stickyElement).toHaveStyle('position: sticky');
    expect(stickyElement.className).toContain('dynamicStyles.top');
    expect(stickyElement.className).not.toContain(
      'dynamicStyles.insetInlineStart',
    );
  });

  it('sticks to the inline start edge when axis="inline"', () => {
    render(
      <Sticky axis="inline" data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement).toHaveStyle('position: sticky');
    expect(stickyElement.className).toContain('dynamicStyles.insetInlineStart');
    expect(stickyElement.className).not.toContain('dynamicStyles.top');
  });

  it('sticks to both start edges when axis="both"', () => {
    render(
      <Sticky axis="both" data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement).toHaveStyle('position: sticky');
    expect(stickyElement.className).toContain('dynamicStyles.top');
    expect(stickyElement.className).toContain('dynamicStyles.insetInlineStart');
  });

  it('applies the block start inset', () => {
    render(
      <Sticky axis="block" inset={{blockStart: 16}} data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement.className).toContain('dynamicStyles.top');
    expect(stickyElement.getAttribute('style')).toContain('16px');
  });

  it('pins to the block end edge only when only blockEnd is set', () => {
    render(
      <Sticky axis="block" inset={{blockEnd: 0}} data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement.className).toContain('dynamicStyles.bottom');
    expect(stickyElement.className).not.toContain('dynamicStyles.top');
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

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement.className).toContain('dynamicStyles.top');
    expect(stickyElement.className).toContain('dynamicStyles.bottom');
  });

  it('pins to the inline end edge only when only inlineEnd is set', () => {
    render(
      <Sticky axis="inline" inset={{inlineEnd: 8}} data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement.className).toContain('dynamicStyles.insetInlineEnd');
    expect(stickyElement.className).not.toContain(
      'dynamicStyles.insetInlineStart',
    );
    expect(stickyElement.getAttribute('style')).toContain('8px');
  });

  it('applies the inline start inset', () => {
    render(
      <Sticky axis="inline" inset={{inlineStart: 8}} data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement.className).toContain('dynamicStyles.insetInlineStart');
    expect(stickyElement.getAttribute('style')).toContain('8px');
  });

  it('keeps the start edge fallback on an axis with no inset set', () => {
    render(
      <Sticky
        axis="both"
        inset={{blockStart: 24, inlineEnd: 8}}
        data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement.className).toContain('dynamicStyles.top');
    expect(stickyElement.className).toContain('dynamicStyles.insetInlineEnd');
    expect(stickyElement.className).not.toContain(
      'dynamicStyles.insetInlineStart',
    );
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

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement.className).toContain('dynamicStyles.bottom');
    expect(stickyElement.className).not.toContain(
      'dynamicStyles.insetInlineEnd',
    );
    expect(stickyElement.className).not.toContain('dynamicStyles.top');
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
    expect(stickyElement).toHaveStyle('position: relative');
    expect(stickyElement.className).not.toContain('styles.sticky');
  });

  it('renders with custom className', () => {
    render(
      <Sticky className="custom-class" data-testid="sticky">
        <div data-testid="child">Test Content</div>
      </Sticky>,
    );

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement).toHaveClass('custom-class');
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

    const stickyElement = screen.getByTestId('sticky');
    expect(stickyElement.className).toContain('customStyles.custom');
  });
});
