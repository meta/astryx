// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TruncationTarget.test.tsx
 * @input TruncationTarget beside its anchor, mouse hovers and a touch tap
 * @output Unit tests for the target's anchored box, its turn for text drawn
 *   at an angle, its hidden and unfocusable span, and the full text in the
 *   undescribed truncation tooltip
 * @position Colocated test for TruncationTarget.tsx
 */

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {SvgTruncationTarget, TruncationTarget} from './TruncationTarget';

const TEXT = 'Monthly recurring revenue per active customer';

// The target loads Core's Tooltip module when it mounts. Load that module
// once here, so these tests check the tap wiring apart from how long the
// module takes to load. They do not check a tap that comes before the load.
beforeAll(async () => {
  await import('@astryxdesign/core/Tooltip');
});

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
  it('turns with text drawn at an angle, about the given center', async () => {
    const {container} = render(
      <TruncationTarget
        anchorName="--plot"
        box={{x: 10, y: 120, width: 96, height: 14}}
        rotation={{angle: -45, originX: 96, originY: 7}}
        text={TEXT}
      />,
    );
    const span = container.querySelector('span')!;
    const value = (name: string) => span.style.getPropertyValue(`--x-${name}`);
    expect(value('transform')).toBe('rotate(-45deg)');
    expect(value('transformOrigin')).toBe('96px 7px');
    // Let Core's tooltip module settle inside act.
    await act(() => new Promise(resolve => setTimeout(resolve, 20)));
  });

  it('does not turn without a rotation', () => {
    const {span} = renderTarget();
    expect(span.style.getPropertyValue('--x-transform')).toBe('');
  });

  it('shows the full text on a touch tap', async () => {
    const {span} = renderTarget();
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));
    fireEvent.pointerDown(span, {pointerType: 'touch'});
    fireEvent.pointerUp(span, {pointerType: 'touch'});
    fireEvent.click(span);
    await waitFor(() => expect(showPopover).toHaveBeenCalled(), {
      timeout: 10_000,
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

  it('turns its frame about the given center', async () => {
    const {container} = render(
      <svg>
        <SvgTruncationTarget
          box={{x: 10, y: 120, width: 96, height: 14}}
          rotation={{angle: 45, originX: 96, originY: 7}}
          text={TEXT}
        />
      </svg>,
    );
    expect(container.querySelector('foreignObject')).toHaveAttribute(
      'transform',
      'rotate(45 106 127)',
    );
    await act(() => new Promise(resolve => setTimeout(resolve, 20)));
  });

  it('shows the full text on hover, in an HTML tooltip', async () => {
    const {span} = renderInSvg();
    fireEvent.pointerEnter(span, {pointerType: 'mouse'});
    fireEvent.mouseEnter(span);
    fireEvent.pointerMove(span, {pointerType: 'mouse'});
    await waitFor(() => expect(showPopover).toHaveBeenCalled(), {
      timeout: 10_000,
    });
    const tooltip = screen.getByRole('tooltip', {hidden: true});
    expect(tooltip).toHaveTextContent(TEXT);
    // Rendered from inside the svg, the tooltip is still an HTML element.
    expect(tooltip.namespaceURI).toBe('http://www.w3.org/1999/xhtml');
  });
});
