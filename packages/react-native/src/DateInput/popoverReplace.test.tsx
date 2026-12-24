// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A date field's drawn calendar popover never covers its field: it is placed for the tallest month (six week rows at
 * the current text size) from the start, so paging never outgrows its side; and when its room changes while it is open
 * it chooses again (a side that fits, else the bottom sheet on a compact window, keeping the month it shows and the
 * value). Render-model facts (layout events are driven by hand).
 */
import React from 'react';
import {Dimensions, StyleSheet, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme, themedElement} from '../../test/render';
import {findAllByRole} from '../../test/tree';
import {CalendarView} from '../Calendar/internal/CalendarView';
import {FloatingReserveContext} from '../internal/floatingReserve';
import {LayerFrameContext} from '../Layer/internal/context';
import {LayerProvider} from '../Layer/LayerProvider';
import {FloatingSurface} from '../Popover/internal/anchored';
import {fitPanel} from '../Popover/internal/fit';
import {DateInput} from './DateInput';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;

const trees: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => {
    for (const tree of trees.splice(0)) {
      tree.unmount();
    }
  });
});
beforeEach(() => {
  jest.setSystemTime(new Date(2026, 2, 15, 12));
});

const FRAME = {
  window: {x: 0, y: 0, width: 400, height: 800},
  safe: {x: 0, y: 0, width: 400, height: 800},
};

/** A FloatingSurface at `anchor` in a layer frame, its content `children`; `frame` swaps the layer frame. */
function surface(
  anchor: {x: number; y: number; width: number; height: number},
  children: React.ReactNode,
  onNoSideFits?: () => void,
) {
  const element = (frame: typeof FRAME) =>
    themedElement(
      <LayerFrameContext.Provider value={frame}>
        <FloatingSurface
          anchor={anchor}
          inLayer
          placement="below"
          alignment="start"
          padding={8}
          testID="surface"
          capsContent
          keepsSide
          a11y={{}}
          onTouchStart={() => undefined}
          {...(onNoSideFits ? {onNoSideFits} : null)}>
          {children}
        </FloatingSurface>
      </LayerFrameContext.Provider>,
    );
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(element(FRAME));
  });
  trees.push(tree);
  const host = () =>
    tree.root.findAll(
      node => typeof node.type === 'string' && node.props.testID === 'surface',
    )[0]!;
  return {
    layout: (height: number) =>
      act(() =>
        host().props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height}},
        }),
      ),
    frame: (frame: typeof FRAME) => act(() => tree.update(element(frame))),
    style: () => StyleSheet.flatten(host().props.style),
  };
}

/** Content that reports `extra` dp of reserve to its surface (a calendar's week rows not shown yet). */
function Reserving({extra}: {extra: number}) {
  const report = React.useContext(FloatingReserveContext);
  React.useEffect(() => {
    report?.(extra);
  }, [report, extra]);
  return <Text>Calendar</Text>;
}

const nextMonth = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.props.onClick === 'function' &&
      /^Next, /.test(String(node.props.label)),
  )[0]!;

describe('date popover: placed for the tallest month, chosen again when its room changes', () => {
  it("a calendar with variable rows reports the week rows its months do not show as its surface's reserve", () => {
    const report = jest.fn();
    const tree = renderWithTheme(
      <FloatingReserveContext.Provider value={report}>
        <CalendarView
          value="2026-03-21"
          onChange={() => undefined}
          hasVariableRowCount
        />
      </FloatingReserveContext.Provider>,
    );
    trees.push(tree);
    const isDay = (node: ReactTestInstance) =>
      /^\w+day, \w+ \d+, 2026/.test(String(node.props.accessibilityLabel));
    const row = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function' &&
        findAllByRole(node, 'button').filter(isDay).length === 7,
    )[0];
    act(() =>
      row!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
      }),
    );
    // March 2026 shows five rows: one 44 dp row in reserve.
    expect(report).toHaveBeenLastCalledWith(44);
    // May 2026 shows six: nothing in reserve.
    act(() => nextMonth(tree.root).props.onClick());
    act(() => nextMonth(tree.root).props.onClick());
    expect(report).toHaveBeenLastCalledWith(0);
  });

  it('the surface fits its natural height plus the reserve: 250 dp fits below, 250 + 150 does not and opens above', () => {
    // Room below: 800 - 8 - (450 + 40 + 4) = 298; above: 450 - 4 - 8 = 438.
    const anchor = {x: 16, y: 450, width: 368, height: 40};
    const plain = surface(anchor, <Reserving extra={0} />);
    plain.layout(250);
    expect(plain.style()).toMatchObject({top: 494});
    const reserved = surface(anchor, <Reserving extra={150} />);
    reserved.layout(250);
    expect(reserved.style().top).toBeUndefined();
    expect(reserved.style().bottom).toBeDefined();
    expect(reserved.style().maxHeight).toBeUndefined();
  });

  it('placed below, the room shrinks (a bar returns) and no side holds it: the owner hears it and the surface leaves', () => {
    // Room below: 800 - 8 - 344 = 448; above: 300 - 4 - 8 = 288.
    const anchor = {x: 16, y: 300, width: 368, height: 40};
    const onNoSideFits = jest.fn();
    const placed = surface(anchor, <Text>Calendar</Text>, onNoSideFits);
    placed.layout(400);
    expect(placed.style()).toMatchObject({top: 344});
    expect(onNoSideFits).not.toHaveBeenCalled();
    // The bottom 120 dp are covered now: 328 below, 288 above.
    placed.frame({...FRAME, safe: {x: 0, y: 0, width: 400, height: 680}});
    expect(onNoSideFits).toHaveBeenCalledTimes(1);
    expect(placed.style().top).not.toBe(344);
  });

  it('DateInput: an open popover whose room no longer holds it on a phone switches to the bottom sheet on the month it showed, with the value kept', () => {
    const {height: H} = Dimensions.get('window');
    const fieldTop = Math.round(H / 2) - 20;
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
    trees.push(tree);
    // On touch the Popover wraps the field and anchors to its own wrapper: it reports the field mid-window.
    const popover = tree.root.findAll(
      node => (node.type as {name?: string}).name === 'Popover',
    )[0]!;
    for (const node of popover.findAll(
      candidate =>
        candidate.instance != null &&
        typeof (candidate.instance as {measureInWindow?: unknown})
          .measureInWindow === 'function',
    )) {
      (node.instance as {measureInWindow: Measure}).measureInWindow = cb =>
        cb(16, fieldTop, 300, 40);
    }
    act(() => popover.props.onOpenChange(true));
    const placedSurface = () =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function' &&
          typeof node.props.onTouchStart === 'function' &&
          StyleSheet.flatten(node.props.style)?.position === 'absolute' &&
          StyleSheet.flatten(node.props.style)?.borderRadius !== undefined,
      )[0];
    act(() =>
      placedSurface()!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 200}},
      }),
    );
    const modals = () =>
      tree.root.findAll(node => (node.type as unknown) === 'Modal');
    expect(modals()).toHaveLength(0);
    // Page to April while it is a popover.
    act(() => nextMonth(tree.root).props.onClick());
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'header' &&
          node.props.children === 'April 2026',
      ).length +
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.children === 'April 2026',
        ).length,
    ).toBeGreaterThan(0);
    // The content grows past both sides (70 % of the window): it presents as the sheet, still on April.
    act(() =>
      placedSurface()!.props.onLayout({
        nativeEvent: {
          layout: {x: 0, y: 0, width: 300, height: Math.round(H * 0.7)},
        },
      }),
    );
    expect(modals()).toHaveLength(1);
    expect(placedSurface()).toBeUndefined();
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' && node.props.children === 'April 2026',
      ).length,
    ).toBeGreaterThan(0);
    // The value stays selected in its month: back on March, 21 March is the selected day.
    act(() =>
      tree.root
        .findAll(
          node =>
            typeof node.props.onClick === 'function' &&
            /^Previous, /.test(String(node.props.label)),
        )[0]!
        .props.onClick(),
    );
    const selected = findAllByRole(tree.root, 'button').find(
      node =>
        /March 21, 2026/.test(String(node.props.accessibilityLabel)) &&
        node.props.accessibilityState?.selected === true,
    );
    expect(selected).toBeDefined();
  });

  it('a field the returning tab bar now covers counts only its part above the bar: the popover above stays clear of the bar', () => {
    // The bar covers the bottom 100 dp: the bounds end at 700; the field sits at 760-800, under the bar.
    const bounds = {x: 0, y: 0, width: 400, height: 700};
    const fit = fitPanel({
      anchor: {x: 16, y: 760, width: 368, height: 40},
      height: 400,
      bounds,
      preferred: 'below',
      gap: 4,
      margin: 8,
      slides: true,
      clipsAnchor: true,
    });
    expect(fit.side).toBe('above');
    expect(fit.maxHeight).toBeUndefined();
    // The panel ends above the bounds' bottom (less the margin), not at the hidden field's top.
    expect(fit.top + 400).toBeLessThanOrEqual(700 - 8);
    expect(fit.anchorTop).toBe(692);
  });
});
