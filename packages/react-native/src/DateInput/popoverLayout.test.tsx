// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn date popover's layout (DateInput, DateTimeInput and DateRangeInput with `presentation="popover"`): the
 * popover prefers the side it took last and moves across only when its whole content fits there alone (FloatingSurface
 * `keepsSide`, fitPanel), anchors
 * to the whole field in a layer (PopoverAnchorContext), sizes the calendar to the month's own week rows, centres the
 * calendar toggle in the field row, and the range field keeps the row's width. Render-model facts (layout events are
 * driven by hand); what a device draws is the captures' evidence.
 */
import React from 'react';
import {Dimensions, Platform, StyleSheet, Text} from 'react-native';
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
import {LayerProvider} from '../Layer/LayerProvider';
import {Popover} from '../Popover/Popover';
import {FloatingSurface, useAnchor} from '../Popover/internal/anchored';
import {fitPanel} from '../Popover/internal/fit';
import {DateInput} from './DateInput';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;
/** Makes the view a host node belongs to report `rect` from measureInWindow (React Native's mocks never call back). */
function stubWindowRect(
  host: ReactTestInstance,
  rect: {x: number; y: number; width: number; height: number},
): void {
  const owner = host.instance ? host : host.parent;
  (owner?.instance as {measureInWindow: Measure}).measureInWindow = callback =>
    callback(rect.x, rect.y, rect.width, rect.height);
}
const firstHost = (node: ReactTestInstance) =>
  typeof node.type === 'string'
    ? node
    : node.findAll(child => typeof child.type === 'string')[0]!;
/** The placed surfaces in the layer host (absolute, with a top or bottom). */
const layerSurfaces = (root: ReactTestInstance) =>
  root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.testID === 'astryx-layer-host',
    )[0]!
    .findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function' &&
        typeof node.props.onTouchStart === 'function' &&
        StyleSheet.flatten(node.props.style)?.position === 'absolute' &&
        StyleSheet.flatten(node.props.style)?.borderRadius !== undefined,
    );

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
  const element = (frame: typeof FRAME) =>
    themedElement(
      <LayerFrameContext.Provider value={frame}>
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
    );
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
    frame: (frame: typeof FRAME) => act(() => tree.update(element(frame))),
    style: () => StyleSheet.flatten(host().props.style),
  };
}

describe('drawn date popover layout', () => {
  it('fitPanel: the preferred side when the whole panel fits there, else the other side when it fits there, else capped on the roomier side', () => {
    const input = {
      anchor: LOW_FIELD,
      height: 250,
      bounds: FRAME.window,
      gap: 4,
      margin: 8,
    };
    expect(fitPanel({...input, preferred: 'below'})).toEqual({
      side: 'below',
      top: 494,
      maxHeight: undefined,
    });
    expect(fitPanel({...input, height: 400, preferred: 'below'})).toEqual({
      side: 'above',
      top: 450 - 4 - 400,
      maxHeight: undefined,
    });
    // Neither side holds 500: capped on the roomier side (above: 438).
    expect(fitPanel({...input, height: 500, preferred: 'below'})).toEqual({
      side: 'above',
      top: 450 - 4 - 438,
      maxHeight: 438,
    });
  });

  it('fitPanel slides: fitting neither side but the bounds, the panel moves over the anchor by its shortfall, whole; taller than the bounds it is capped', () => {
    const input = {
      anchor: LOW_FIELD,
      bounds: FRAME.window,
      gap: 4,
      margin: 8,
      preferred: 'below' as const,
      slides: true,
    };
    // 500 fits neither side (298 below, 438 above) but fits the bounds (784): above, from the top margin down, over the field.
    expect(fitPanel({...input, height: 500})).toEqual({
      side: 'above',
      top: 8,
      maxHeight: undefined,
      slid: true,
    });
    // A field high on the screen: the roomier side is below, so the panel ends at the bottom margin.
    expect(
      fitPanel({
        ...input,
        anchor: {...LOW_FIELD, y: 250},
        height: 600,
      }),
    ).toEqual({
      side: 'below',
      top: 800 - 8 - 600,
      maxHeight: undefined,
      slid: true,
    });
    // Taller than the bounds: capped on the roomier side, as before.
    expect(fitPanel({...input, height: 790})).toEqual({
      side: 'above',
      top: 450 - 4 - 438,
      maxHeight: 438,
    });
    // A side that holds it still wins.
    expect(fitPanel({...input, height: 250})).toEqual({
      side: 'below',
      top: 494,
      maxHeight: undefined,
    });
  });

  it('the band where neither side holds the month (720x1600 at 320 dpi, tab bar away, header collapsed): the popover shows whole, slid over the field', () => {
    // The layer's clear area: below the collapsed header (109.5 dp) to above the navigation bar (776 dp). The 5-row
    // popover is 354 dp; the field is 34 dp tall. Field tops at 773 px and 911 px are 386.5 dp and 455.5 dp.
    const bounds = {x: 0, y: 109.5, width: 360, height: 666.5};
    for (const fieldTop of [386.5, 455.5]) {
      const anchor = {x: 26, y: fieldTop, width: 236, height: 34};
      const room = {
        below: bounds.y + bounds.height - 8 - (fieldTop + 34 + 4),
        above: fieldTop - 4 - (bounds.y + 8),
      };
      expect(room.below).toBeLessThan(354);
      expect(room.above).toBeLessThan(354);
      const fit = fitPanel({
        anchor,
        height: 354,
        bounds,
        preferred: 'below',
        gap: 4,
        margin: 8,
        slides: true,
      });
      expect(fit.maxHeight).toBeUndefined();
      expect(fit.slid).toBe(true);
      expect(fit.top).toBeGreaterThanOrEqual(bounds.y + 8);
      expect(fit.top + 354).toBeLessThanOrEqual(bounds.y + bounds.height - 8);
      // It lies over the field.
      expect(fit.top < fieldTop + 34 && fit.top + 354 > fieldTop).toBe(true);
    }
  });

  it('a popover that grows past the room below moves above whole when it fits there (no cap), and stays above when it shrinks again', () => {
    const kept = surface(true);
    kept.layout(250);
    expect(kept.style()).toMatchObject({top: 494});
    expect(kept.style().maxHeight).toBeUndefined();
    kept.layout(400);
    expect(kept.style().maxHeight).toBeUndefined();
    expect(kept.style().top).not.toBe(494);
    // Above, it hangs by its bottom edge at the field's gap.
    const aboveBottom = kept.style().bottom;
    expect(aboveBottom).toBeDefined();
    kept.layout(250);
    expect(kept.style().bottom).toBe(aboveBottom);
    act(() => kept.tree.unmount());

    // Without it the surface returns below as soon as it fits there again.
    const free = surface(false);
    free.layout(400);
    expect(free.style().top).not.toBe(494);
    free.layout(250);
    expect(free.style()).toMatchObject({top: 494});
    act(() => free.tree.unmount());
  });

  it('when the room below shrinks while it is open (a bar returns), the popover moves above whole instead of shrinking below', () => {
    const kept = surface(true);
    kept.layout(250);
    expect(kept.style()).toMatchObject({top: 494});
    // The bottom 120 dp are covered now: 178 dp below, 438 above.
    kept.frame({
      ...FRAME,
      safe: {x: 0, y: 0, width: 400, height: 680},
    });
    expect(kept.style().maxHeight).toBeUndefined();
    expect(kept.style().top).not.toBe(494);
    act(() => kept.tree.unmount());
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

  it('typed field: the popover anchors to the whole field box in a layer, not to the calendar glyph', () => {
    const tree = renderWithTheme(
      <LayerProvider id="layers">
        <DateInput
          label="Due date"
          value="2026-03-21"
          onChange={() => undefined}
          presentation="popover"
        />
      </LayerProvider>,
    );
    pointWithMouse(tree.root);
    const fieldBox = tree.root.findAll(
      node =>
        typeof node.type !== 'string' &&
        typeof node.props.onPointerDown === 'function' &&
        typeof node.props.onPress === 'function',
    )[0]!;
    const popover = tree.root.findAll(
      node => (node.type as {name?: string}).name === 'Popover',
    )[0]!;
    // The field box at y 100..140; the glyph's Popover wrapper at y 112..128.
    stubWindowRect(firstHost(fieldBox), {
      x: 16,
      y: 100,
      width: 368,
      height: 40,
    });
    stubWindowRect(firstHost(popover), {x: 24, y: 112, width: 16, height: 16});
    act(() => popover.props.onOpenChange(true));
    const [shown] = layerSurfaces(tree.root);
    act(() =>
      shown!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 300}},
      }),
    );
    const placed = StyleSheet.flatten(layerSurfaces(tree.root)[0]!.props.style);
    // Below the field (its bottom 140 + the 4 dp gap), never over its text (below the glyph would be 132).
    expect(placed.top).toBe(144);
  });

  it('DateRangeInput popover: two month-sized calendars (March and April 2026: 70 days, not 84) with the arrows’ slop room', () => {
    const tree = renderWithTheme(
      <DateRangeInput
        label="Stay"
        value={{start: '2026-03-09', end: '2026-03-13'}}
        onChange={() => undefined}
        presentation="popover"
      />,
    );
    openPopover(tree.root);
    expect(dayButtons(tree.root)).toHaveLength(70);
    const previous = findAllByRole(tree.root, 'button').find(n =>
      /^Previous/.test(String(n.props.accessibilityLabel)),
    )!;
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
    expect(StyleSheet.flatten(row!.props.style)?.paddingTop).toBe(
      Math.ceil((MIN_TOUCH_TARGET - 36) / 2),
    );
  });
});

/**
 * A Popover whose content fits neither side, on a wide window: whole, slid over its trigger and placed by its top (a
 * compact window opens the sheet instead: Popover/noSideSheet.test).
 */
function slidOverTrigger() {
  const get = Dimensions.get.bind(Dimensions);
  jest
    .spyOn(Dimensions, 'get')
    .mockImplementation(dim =>
      dim === 'window' ? {...get('window'), width: 1024} : get(dim),
    );
  const {height: H} = Dimensions.get('window');
  const tree = renderWithTheme(
    <LayerProvider id="layers">
      <Popover id="p" label="Calendar" content={<Text>Body</Text>}>
        <Text>Open</Text>
      </Popover>
    </LayerProvider>,
  );
  const popover = tree.root.findAll(
    node => (node.type as {name?: string}).name === 'Popover',
  )[0]!;
  // A little below the middle: above is the roomier side, where a fitted panel would hang by its bottom edge.
  const anchorTop = Math.round(H / 2) + 20;
  stubWindowRect(firstHost(popover), {
    x: 16,
    y: anchorTop,
    width: 80,
    height: 40,
  });
  act(() => popover.props.onOpenChange?.(true));
  if (layerSurfaces(tree.root).length === 0) {
    act(() =>
      firstHost(popover).props.onTouchStart({
        nativeEvent: {pageX: 20, pageY: anchorTop + 10, touches: [{}]},
      }),
    );
    act(() => firstHost(popover).props.onTouchEnd({nativeEvent: {}}));
  }
  const box = () => layerSurfaces(tree.root)[0]!;
  // Taller than either half, shorter than the window.
  const tall = Math.round(H * 0.7);
  act(() =>
    box().props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 200, height: tall}},
    }),
  );
  const placed = StyleSheet.flatten(box().props.style);
  expect(placed.maxHeight).toBeUndefined();
  expect(placed.bottom).toBeUndefined();
  expect(typeof placed.top).toBe('number');
  expect(Number(placed.top)).toBeLessThan(anchorTop + 40);
  expect(Number(placed.top) + tall).toBeGreaterThan(anchorTop);
}

/** A Popover whose content grows past the room below: it moves above whole (no cap, no scroll). */
function movesAboveWhole() {
  const {height: H} = Dimensions.get('window');
  const tree = renderWithTheme(
    <LayerProvider id="layers">
      <Popover id="p" label="Calendar" content={<Text>Body</Text>}>
        <Text>Open</Text>
      </Popover>
    </LayerProvider>,
  );
  const popover = tree.root.findAll(
    node => (node.type as {name?: string}).name === 'Popover',
  )[0]!;
  // The trigger 300 dp above the window's bottom: about 250 dp of room below, much more above.
  const anchorTop = H - 300;
  stubWindowRect(firstHost(popover), {
    x: 16,
    y: anchorTop,
    width: 80,
    height: 40,
  });
  act(() => popover.props.onOpenChange?.(true));
  if (layerSurfaces(tree.root).length === 0) {
    act(() =>
      firstHost(popover).props.onTouchStart({
        nativeEvent: {pageX: 20, pageY: anchorTop + 10, touches: [{}]},
      }),
    );
    act(() => firstHost(popover).props.onTouchEnd({nativeEvent: {}}));
  }
  const box = () => layerSurfaces(tree.root)[0]!;
  act(() =>
    box().props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 120}},
    }),
  );
  const first = StyleSheet.flatten(box().props.style);
  expect(first.top).toBe(anchorTop + 40 + 4);
  // The content grows to a height that fits above but not below.
  act(() =>
    box().props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 200, height: H - 420}},
    }),
  );
  const grown = StyleSheet.flatten(box().props.style);
  expect(grown.top).not.toBe(first.top);
  expect(grown.maxHeight).toBeUndefined();
}

describe.each(['ios', 'android'] as const)('Popover placement on %s', os => {
  const original = Platform.OS;
  beforeEach(() =>
    Object.defineProperty(Platform, 'OS', {value: os, configurable: true}),
  );
  afterEach(() => {
    jest.restoreAllMocks();
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  });
  it(
    'content that fits neither side shows whole, slid over its trigger and placed by its top',
    slidOverTrigger,
  );
  it(
    'content that grows past the room below moves above whole when it fits there (no cap, no scroll)',
    movesAboveWhole,
  );
});
