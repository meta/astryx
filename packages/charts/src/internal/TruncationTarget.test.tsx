// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TruncationTarget.test.tsx
 * @input TruncationTarget beside its anchor, mouse hovers and a touch tap
 * @output Unit tests for the target's anchored box, its hidden and
 *   unfocusable span, and the full text in the undescribed truncation tooltip
 * @position Colocated test for TruncationTarget.tsx
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {SvgTruncationTarget, TruncationTarget} from './TruncationTarget';

const TEXT = 'Monthly recurring revenue per active customer';

let showPopover: ReturnType<typeof vi.fn<() => void>>;
const saved = {
  show: window.HTMLElement.prototype.showPopover,
  hide: window.HTMLElement.prototype.hidePopover,
};

beforeEach(() => {
  showPopover = vi.fn<() => void>();
  window.HTMLElement.prototype.showPopover = showPopover;
  window.HTMLElement.prototype.hidePopover = vi.fn();
});

afterEach(() => {
  window.HTMLElement.prototype.showPopover = saved.show;
  window.HTMLElement.prototype.hidePopover = saved.hide;
});

function renderTarget() {
  const utils = render(
    <div>
      <TruncationTarget
        anchorName="--plot"
        box={{x: 10, y: 120, width: 96, height: 24}}
        text={TEXT}
      />
    </div>,
  );
  const span = utils.container.querySelector('span')!;
  return {...utils, span};
}

describe('TruncationTarget', () => {
  it('covers its box, placed on the anchor that draws the text', () => {
    const {span} = renderTarget();
    expect(getComputedStyle(span).position).toBe('absolute');
    // Its dynamic StyleX style sets each value as a CSS variable.
    const value = (name: string) => span.style.getPropertyValue(`--x-${name}`);
    expect(value('positionAnchor')).toBe('--plot');
    expect(value('left')).toBe('calc(anchor(left) + 10px)');
    expect(value('top')).toBe('calc(anchor(top) + 120px)');
    expect(value('width')).toBe('96px');
    expect(value('height')).toBe('24px');
  });

  it('is hidden from assistive technology and takes no focus', () => {
    const {span} = renderTarget();
    expect(span).toHaveAttribute('aria-hidden', 'true');
    expect(span).not.toHaveAttribute('tabindex');
    expect(span).not.toHaveAttribute('title');
    span.focus();
    expect(document.activeElement).not.toBe(span);
  });

  it('shows the full text in an undescribed tooltip on hover', async () => {
    const {span} = renderTarget();
    fireEvent.pointerEnter(span, {pointerType: 'mouse'});
    fireEvent.mouseEnter(span);
    fireEvent.pointerMove(span, {pointerType: 'mouse'});
    await waitFor(() => expect(showPopover).toHaveBeenCalled(), {
      timeout: 3000,
    });
    const tooltip = screen.getByRole('tooltip', {hidden: true});
    expect(tooltip).toHaveTextContent(TEXT);
    expect(tooltip.querySelector('[aria-hidden="true"]')).toHaveTextContent(
      TEXT,
    );
    expect(document.querySelector('[aria-describedby]')).toBeNull();
  });

  it('shows the full text on a touch tap', async () => {
    const {span} = renderTarget();
    fireEvent.pointerDown(span, {pointerType: 'touch', pointerId: 1});
    fireEvent.pointerUp(span, {pointerType: 'touch', pointerId: 1});
    fireEvent.click(span);
    await waitFor(() => expect(showPopover).toHaveBeenCalled(), {
      timeout: 3000,
    });
    expect(screen.getByRole('tooltip', {hidden: true})).toHaveTextContent(TEXT);
  });
});

describe('SvgTruncationTarget', () => {
  function renderInSvg() {
    const utils = render(
      <svg>
        <SvgTruncationTarget
          box={{x: 10, y: 120, width: 96, height: 24}}
          text={TEXT}
        />
      </svg>,
    );
    const frame = utils.container.querySelector('foreignObject')!;
    return {...utils, frame, span: frame.querySelector('span')!};
  }

  it('covers its box inside the svg', () => {
    const {frame} = renderInSvg();
    expect(frame).toHaveAttribute('x', '10');
    expect(frame).toHaveAttribute('y', '120');
    expect(frame).toHaveAttribute('width', '96');
    expect(frame).toHaveAttribute('height', '24');
  });

  it('is hidden from assistive technology and takes no focus', () => {
    const {span} = renderInSvg();
    expect(span).toHaveAttribute('aria-hidden', 'true');
    expect(span).not.toHaveAttribute('tabindex');
    span.focus();
    expect(document.activeElement).not.toBe(span);
  });

  it('shows the full text on hover, in an HTML tooltip', async () => {
    const {span} = renderInSvg();
    fireEvent.pointerEnter(span, {pointerType: 'mouse'});
    fireEvent.mouseEnter(span);
    fireEvent.pointerMove(span, {pointerType: 'mouse'});
    await waitFor(() => expect(showPopover).toHaveBeenCalled(), {
      timeout: 3000,
    });
    const tooltip = screen.getByRole('tooltip', {hidden: true});
    expect(tooltip).toHaveTextContent(TEXT);
    // Rendered from inside the svg, the tooltip is still an HTML element.
    expect(tooltip.namespaceURI).toBe('http://www.w3.org/1999/xhtml');
  });
});
