// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file hoverSurfacePress.test.tsx
 * @input vitest (jsdom), React Testing Library, Item rows (onClick, href and
 *   delegated) holding an open Tooltip, HoverCard or Popover, the press
 *   controller
 * @output Checks Core's press rule for a press on an open Tooltip or HoverCard
 *   surface inside a row: a mouse's or a pen's turns off the row's `:active`
 *   paint until the press ends, and a finger's paints no press on the row. The
 *   row's own surface keeps its press. A Popover's content keeps the rule it
 *   has always had. The public hasInteractiveAncestor answers false for the
 *   same press (Tooltip.test.tsx, HoverCard.test.tsx)
 * @position Testing; validates the private hover-surface mark that
 *   hooks/useClickableContainer.ts reads (component:Item FR9,
 *   architecture:press-feedback INV7)
 */

import {act, fireEvent, render, screen} from '@testing-library/react';
import {useRef, type ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {PRESS_ONSET_MS} from '../utils/pressGesture';
import {PRESSED_ATTRIBUTE} from '../utils/pressFeedback';
import {Item} from '../Item/Item';
import {Tooltip} from '../Tooltip/Tooltip';
import {HoverCard} from '../HoverCard/HoverCard';
import {Popover} from '../Popover/Popover';

const PAINT = '--_nested-press-paint';

interface Surface {
  name: string;
  /** The open layer, around its trigger. */
  render: () => ReactNode;
  /** The element a press lands on. */
  target: () => HTMLElement;
}

const SURFACES: Surface[] = [
  {
    name: 'Tooltip text',
    render: () => (
      <Tooltip content="Tooltip text" isOpen>
        <span tabIndex={0}>Info</span>
      </Tooltip>
    ),
    target: () => screen.getByText('Tooltip text'),
  },
  {
    name: 'HoverCard content',
    render: () => (
      <HoverCard isOpen content={<span>Hover content</span>}>
        <span tabIndex={0}>Info</span>
      </HoverCard>
    ),
    target: () => screen.getByText('Hover content'),
  },
  {
    name: 'a padded HoverCard edge',
    render: () => (
      <HoverCard
        isOpen
        style={{padding: 24}}
        content={<span>Hover content</span>}>
        <span tabIndex={0}>Info</span>
      </HoverCard>
    ),
    // The caller's padding lands on the layer root around the content.
    target: () => {
      const root = screen.getByText('Hover content').closest('[popover]');
      if (!(root instanceof HTMLElement)) {
        throw new Error('no layer root around the card content');
      }
      return root;
    },
  },
];

function DelegatedRow({children}: {children: ReactNode}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Item
      label="Surface"
      interactiveRef={ref}
      startContent={<input ref={ref} type="checkbox" aria-label="Pick row" />}
      endContent={children}
    />
  );
}

interface Row {
  name: string;
  render: (children: ReactNode) => ReactNode;
}

const ROWS: Row[] = [
  {
    name: 'an onClick row',
    render: children => (
      <Item label="Surface" onClick={() => {}} endContent={children} />
    ),
  },
  {
    name: 'an href row',
    render: children => (
      <Item label="Surface" href="#row" endContent={children} />
    ),
  },
  {
    name: 'a delegated row',
    render: children => <DelegatedRow>{children}</DelegatedRow>,
  },
];

function rowOf(): HTMLElement {
  const row = screen.getByText('Surface').closest('.astryx-item');
  if (!(row instanceof HTMLElement)) {
    throw new Error('no row around the element');
  }
  return row;
}

afterEach(() => {
  vi.useRealTimers();
});

describe.each(ROWS)('$name', row => {
  describe.each(SURFACES)('around $name', surface => {
    it.each(['mouse', 'pen'] as const)(
      'turns off the row’s press paint for a %s press there, until the press ends',
      pointerType => {
        render(row.render(surface.render()));
        const target = surface.target();
        const container = rowOf();
        fireEvent.pointerDown(target, {pointerType, button: 0});
        expect(container.style.getPropertyValue(PAINT)).toBe(
          'var(--_nested-press-rest)',
        );
        fireEvent.pointerUp(target, {pointerType, button: 0});
        expect(container.style.getPropertyValue(PAINT)).toBe('');
      },
    );

    it('paints no press on the row for a finger there, and paints one for a finger on the row’s own surface', () => {
      vi.useFakeTimers();
      render(row.render(surface.render()));
      const target = surface.target();
      const container = rowOf();
      fireEvent.pointerDown(target, {
        pointerType: 'touch',
        pointerId: 1,
        button: 0,
      });
      act(() => {
        vi.advanceTimersByTime(PRESS_ONSET_MS * 2);
      });
      expect(container.hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
      fireEvent.pointerUp(target, {
        pointerType: 'touch',
        pointerId: 1,
        button: 0,
      });
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      const own = screen.getByText('Surface');
      fireEvent.pointerDown(own, {
        pointerType: 'touch',
        pointerId: 2,
        button: 0,
      });
      act(() => {
        vi.advanceTimersByTime(PRESS_ONSET_MS * 2);
      });
      expect(container.hasAttribute(PRESSED_ATTRIBUTE)).toBe(true);
      fireEvent.pointerUp(own, {pointerType: 'touch', pointerId: 2, button: 0});
    });
  });

  it('keeps the press rule a Popover’s content has always had: its own content is not marked', () => {
    render(
      row.render(
        <Popover isOpen label="Filter" content={<span>Popover content</span>}>
          <span tabIndex={0}>Info</span>
        </Popover>,
      ),
    );
    const target = screen.getByText('Popover content');
    const container = rowOf();
    fireEvent.pointerDown(target, {pointerType: 'mouse', button: 0});
    expect(container.style.getPropertyValue(PAINT)).toBe('');
    fireEvent.pointerUp(target, {pointerType: 'mouse', button: 0});
  });
});
