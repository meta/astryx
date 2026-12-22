// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn date popover's layout (DateInput, DateTimeInput and DateRangeInput with `presentation="popover"`): the
 * popover keeps the side it opened on while it grows (FloatingSurface `keepsSide`, fitPanel `keepsPreferred`), anchors
 * to the whole field in a layer (PopoverAnchorContext), sizes the calendar to the month's own week rows, centres the
 * calendar toggle in the field row, and the range field keeps the row's width. Render-model facts (layout events are
 * driven by hand); what a device draws is the captures' evidence.
 */
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import type {HostInstance} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme, themedElement} from '../../test/render';
import {findAllByRole, pointWithMouse, press} from '../../test/tree';
import {useCalendarStyles} from '../Calendar/Calendar.styles';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {DateRangeInput} from '../DateRangeInput/DateRangeInput';
import {DateTimeInput} from '../DateTimeInput/DateTimeInput';
import type {LayerContextValue} from '../Layer/internal/context';
import {LayerFrameContext} from '../Layer/internal/context';
import {FloatingSurface, useAnchor} from '../Popover/internal/anchored';
import {fitPanel} from '../Popover/internal/fit';
import {DateInput} from './DateInput';

beforeEach(() => {
  jest.setSystemTime(new Date(2026, 2, 15, 12));
});

const FRAME = {
  window: {x: 0, y: 0, width: 400, height: 800},
  safe: {x: 0, y: 0, width: 400, height: 800},
};
// Room below: 800 - 8 - (450 + 40 + 4) = 298; above: 450 - 4 - 8 = 438.
const LOW_FIELD = {x: 16, y: 450, width: 368, height: 40};

function surface(keepsSide: boolean) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      themedElement(
        <LayerFrameContext.Provider value={FRAME}>
          <FloatingSurface
            anchor={LOW_FIELD}
            inLayer
            placement="below"
            alignment="start"
            padding={8}
            testID="surface"
            capsContent
            keepsSide={keepsSide}
            a11y={{}}
            onTouchStart={() => undefined}>
            <Text>Calendar</Text>
          </FloatingSurface>
        </LayerFrameContext.Provider>,
      ),
    );
  });
  const host = () =>
    tree.root.findAll(
      node => typeof node.type === 'string' && node.props.testID === 'surface',
    )[0]!;
  const layout = (height: number) =>
    act(() =>
      host().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height}},
      }),
    );
  return {
    tree,
    layout,
    style: () => StyleSheet.flatten(host().props.style),
  };
}

describe('drawn date popover layout', () => {
  it('fitPanel keepsPreferred stays on the preferred side and caps there instead of flipping', () => {
    const input = {
      anchor: LOW_FIELD,
      height: 400,
      bounds: FRAME.window,
      gap: 4,
      margin: 8,
    };
    expect(fitPanel({...input, preferred: 'below'})).toEqual({
      side: 'above',
      top: 450 - 4 - 400,
      maxHeight: undefined,
    });
    expect(
      fitPanel({...input, preferred: 'below', keepsPreferred: true}),
    ).toEqual({side: 'below', top: 494, maxHeight: 298});
    // A height that fits keeps no cap.
    expect(
      fitPanel({
        ...input,
        height: 250,
        preferred: 'below',
        keepsPreferred: true,
      }),
    ).toEqual({side: 'below', top: 494, maxHeight: undefined});
  });

  it('a surface that keeps its side stays below when it grows past the room there (capped, scrolls); without it, it jumps above', () => {
    const kept = surface(true);
    kept.layout(250);
    expect(kept.style()).toMatchObject({top: 494});
    expect(kept.style().maxHeight).toBeUndefined();
    kept.layout(400);
    expect(kept.style()).toMatchObject({top: 494, maxHeight: 298});
    act(() => kept.tree.unmount());

    const free = surface(false);
    free.layout(250);
    expect(free.style()).toMatchObject({top: 494});
    free.layout(400);
    expect(free.style().maxHeight).toBeUndefined();
    expect(free.style().top).not.toBe(494);
    act(() => free.tree.unmount());
  });

  it('useAnchor measures the target it is given (the whole field) instead of the trigger', () => {
    const measured: Array<{
      x: number;
      y: number;
      width: number;
      height: number;
    }> = [];
    const target = {
      current: {
        measureInWindow: (
          callback: (x: number, y: number, w: number, h: number) => void,
        ) => callback(16, 450, 368, 40),
      } as unknown as HostInstance,
    };
    function Probe() {
      const anchor = useAnchor(true, {} as LayerContextValue, target);
      if (anchor.windowAnchor) {
        measured.push(anchor.windowAnchor);
      }
      return null;
    }
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Probe />);
    });
    expect(measured.at(-1)).toEqual(LOW_FIELD);
    act(() => tree.unmount());
  });

  const toggleOf = (root: ReactTestInstance) =>
    findAllByRole(root, 'button').find(node =>
      /^Choose date/.test(String(node.props.accessibilityLabel)),
    )!;
  // Opens through the Popover's own request (a touch on its wrapper asks the owner the same way).
  const openPopover = (root: ReactTestInstance) => {
    const popover = root.findAll(
      node => (node.type as {name?: string}).name === 'Popover',
    )[0]!;
    act(() => popover.props.onOpenChange(true));
  };
  const dayButtons = (root: ReactTestInstance) =>
    findAllByRole(root, 'button').filter(node =>
      /^\w+day, \w+ \d+, 2026/.test(String(node.props.accessibilityLabel)),
    );

  it('DateInput popover: the calendar shows only the month’s week rows (March 2026: five); with a mouse the typed field’s toggle is centred in the field row', () => {
    const tree = renderWithTheme(
      <DateInput
        label="Due date"
        value="2026-03-21"
        onChange={() => undefined}
        presentation="popover"
      />,
    );
    // Touch: the field is the press target and the popover's anchor.
    openPopover(tree.root);
    expect(dayButtons(tree.root)).toHaveLength(5 * 7);
    act(() =>
      tree.root
        .findAll(node => (node.type as {name?: string}).name === 'Popover')[0]!
        .props.onOpenChange(false),
    );
    // A mouse turns it into the typed field: the toggle's slot centres it (the Popover's wrapper alone hugs the top).
    pointWithMouse(tree.root);
    let slot: ReactTestInstance | null = toggleOf(tree.root);
    let centred = false;
    while (slot) {
      if (StyleSheet.flatten(slot.props.style)?.alignSelf === 'center') {
        centred = true;
        break;
      }
      slot = slot.parent;
    }
    expect(centred).toBe(true);
    openPopover(tree.root);
    expect(dayButtons(tree.root)).toHaveLength(5 * 7);
  });

  it('DateInput bottom sheet keeps six week rows (the sheet never changes height between months)', () => {
    const tree = renderWithTheme(
      <DateInput
        label="Due date"
        value="2026-03-21"
        onChange={() => undefined}
        presentation="bottom-sheet"
      />,
    );
    press(
      findAllByRole(tree.root, 'button').find(
        node => node.props.accessibilityLabel === 'Due date',
      )!,
    );
    expect(dayButtons(tree.root)).toHaveLength(6 * 7);
  });

  it('DateTimeInput popover: the date part opens the same content-sized calendar', () => {
    const tree = renderWithTheme(
      <DateTimeInput
        label="Starts"
        value="2026-03-21T09:30"
        onChange={() => undefined}
        presentation="popover"
      />,
    );
    openPopover(tree.root);
    expect(dayButtons(tree.root)).toHaveLength(5 * 7);
  });

  it('calendar rows: the header is an arrow tall (arrows keep the floor by hit slop), the weekday row does not grow with the text size', () => {
    const read: Array<ReturnType<typeof useCalendarStyles>> = [];
    function Probe() {
      read.push(useCalendarStyles());
      return null;
    }
    renderWithTheme(<Probe />);
    renderWithTheme(<Probe />, {textScale: 2});
    const [regular, large] = [read[0]!, read.at(-1)!];
    expect(regular.header.minHeight).toBe(36);
    expect(regular.header.minHeight).toBeLessThan(MIN_TOUCH_TARGET);
    expect(large.header.minHeight).toBeGreaterThan(36);
    expect(regular.weekdayCell.minHeight).toBe(40);
    expect(large.weekdayCell.minHeight).toBe(40);
    // Day cells keep the touch floor.
    expect(regular.cell.minHeight).toBe(MIN_TOUCH_TARGET);
  });

  it('DateRangeInput popover: the field keeps the row’s width (no wrapper between the row and the field box hugs it)', () => {
    const tree = renderWithTheme(
      <DateRangeInput
        label="Stay"
        value={{start: '2026-03-09', end: '2026-03-13'}}
        onChange={() => undefined}
        presentation="popover"
      />,
    );
    // The field box: the control box's Pressable (it hears the pointer and the box tap).
    const fieldBox = tree.root.findAll(
      node =>
        typeof node.type !== 'string' &&
        typeof node.props.onPointerDown === 'function' &&
        typeof node.props.onPress === 'function',
    )[0]!;
    // Up to the Popover: the Popover's wrapper hugs (`flex-start`) unless the field asks it to fill.
    const hugging: string[] = [];
    let node: ReactTestInstance | null = fieldBox.parent;
    while (node && (node.type as {name?: string}).name !== 'Popover') {
      if (
        typeof node.type === 'string' &&
        StyleSheet.flatten(node.props.style)?.alignSelf === 'flex-start'
      ) {
        hugging.push(String(node.type));
      }
      node = node.parent;
    }
    expect(node).not.toBeNull();
    expect(hugging).toEqual([]);
  });

  it('date popover calendar: the header keeps room for the month arrows’ top hit slop inside the scroll body; the sheet does not add it', () => {
    const headerTop = (presentation: 'popover' | 'bottom-sheet') => {
      const tree = renderWithTheme(
        <DateInput
          label="Due date"
          value="2026-03-21"
          onChange={() => undefined}
          presentation={presentation}
        />,
      );
      if (presentation === 'popover') {
        openPopover(tree.root);
      } else {
        press(
          findAllByRole(tree.root, 'button').find(
            n => n.props.accessibilityLabel === 'Due date',
          )!,
        );
      }
      const previous = findAllByRole(tree.root, 'button').find(n =>
        /^Previous/.test(String(n.props.accessibilityLabel)),
      )!;
      // The header row: the nearest host View above the arrow's wrapper that lays its children in a row.
      let row: ReactTestInstance | null = previous.parent;
      while (
        row &&
        !(
          typeof row.type === 'string' &&
          StyleSheet.flatten(row.props.style)?.flexDirection === 'row' &&
          StyleSheet.flatten(row.props.style)?.marginBottom !== undefined
        )
      ) {
        row = row.parent;
      }
      return StyleSheet.flatten(row!.props.style)?.paddingTop ?? 0;
    };
    // (44 − 36) / 2 on iOS (the test platform).
    expect(headerTop('popover')).toBe(Math.ceil((MIN_TOUCH_TARGET - 36) / 2));
    expect(headerTop('bottom-sheet')).toBe(0);
  });
});
