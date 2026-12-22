// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The components' performance marks: `astryx.sheet.open` (drawn BottomSheet), `astryx.popover.open` (Popover),
 * `astryx.menu.open` (drawn DropdownMenu / ContextMenu surface) and `astryx.list.first-rows` (List), over a fake
 * `performance`. The native sheet and the system menu are covered by their hosts' tests through the same calls.
 */
import React from 'react';
import {ScrollView, Text, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../../test/render';
import {findByTestID} from '../../../test/tree';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {DropdownMenu} from '../../DropdownMenu/DropdownMenu';
import {List} from '../../List/List';
import {ListItem} from '../../List/ListItem';
import {Popover} from '../../Popover/Popover';
import {Button} from '../../Button/Button';
import {AstryxPerformance, resetPerformanceMarks} from './marks';
import type {AstryxPerformanceEntry} from './marks';

// The sheet's motion runs on the native driver in the app; the JS driver lets the test finish it with timers.
jest.mock('../../internal/nativeDriver', () => ({
  ...jest.requireActual('../../internal/nativeDriver'),
  USE_NATIVE_DRIVER: false,
}));

const globals = globalThis as {performance?: unknown};
const originalPerformance = globals.performance;
let clock = 1000;
const mounted: ReactTestRenderer[] = [];
const track = (tree: ReactTestRenderer) => {
  mounted.push(tree);
  return tree;
};
const measures = (): AstryxPerformanceEntry[] =>
  AstryxPerformance.getEntries().filter(entry => entry.entryType === 'measure');
const marks = (): AstryxPerformanceEntry[] =>
  AstryxPerformance.getEntries().filter(entry => entry.entryType === 'mark');
const layout = (node: ReactTestInstance, width = 200, height = 120) =>
  act(() =>
    node.props.onLayout({nativeEvent: {layout: {x: 0, y: 0, width, height}}}),
  );

beforeEach(() => {
  resetPerformanceMarks();
  clock = 1000;
  globals.performance = {
    now: () => clock,
    mark: () => undefined,
    measure: () => undefined,
  };
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  resetPerformanceMarks();
  globals.performance = originalPerformance;
});

describe('component performance marks', () => {
  it('BottomSheet (drawn): astryx.sheet.open still ends when the open motion RESTS (~734 ms on the smooth spring), not at its 500 ms perceptual duration', () => {
    AstryxPerformance.start();
    const tree = track(
      renderWithTheme(
        <BottomSheet
          id="s"
          label="Filters"
          isOpen={false}
          onOpenChange={() => undefined}>
          <Text>Body</Text>
        </BottomSheet>,
      ),
    );
    act(() =>
      tree.update(
        <BottomSheet
          id="s"
          label="Filters"
          isOpen
          onOpenChange={() => undefined}>
          <Text>Body</Text>
        </BottomSheet>,
      ),
    );
    // Past the spring's perceptual duration, before it rests: not measured yet (the measure keeps its meaning across builds).
    act(() => jest.advanceTimersByTime(600));
    expect(measures()).toEqual([]);
    act(() => jest.advanceTimersByTime(300));
    expect(measures().map(entry => entry.name)).toEqual(['astryx.sheet.open']);
  });

  it('BottomSheet (drawn): the open request is marked and measured to the end of its open motion', () => {
    AstryxPerformance.start();
    const tree = track(
      renderWithTheme(
        <BottomSheet
          id="s"
          label="Filters"
          isOpen={false}
          onOpenChange={() => undefined}>
          <Text>Body</Text>
        </BottomSheet>,
      ),
    );
    expect(AstryxPerformance.getEntries()).toEqual([]);
    clock = 1500;
    act(() =>
      tree.update(
        <BottomSheet
          id="s"
          label="Filters"
          isOpen
          onOpenChange={() => undefined}>
          <Text>Body</Text>
        </BottomSheet>,
      ),
    );
    expect(
      marks().map(mark => [mark.name, mark.startTime, mark.detail]),
    ).toEqual([
      [
        'astryx.sheet.open',
        1500,
        {component: 'BottomSheet', presentation: 'drawn', phase: 'start'},
      ],
    ]);
    expect(measures()).toEqual([]);
    clock = 1900;
    act(() => jest.runAllTimers());
    expect(measures()).toEqual([
      {
        name: 'astryx.sheet.open',
        entryType: 'measure',
        startTime: 1500,
        duration: 400,
        detail: {component: 'BottomSheet', presentation: 'drawn'},
      },
    ]);
    // Closing and re-opening measures again; the motion's end with nothing pending measures nothing.
    act(() => jest.runAllTimers());
    expect(measures()).toHaveLength(1);
  });

  it('Popover: the open request is measured to the surface laid out at its place', () => {
    AstryxPerformance.start();
    const tree = track(
      renderWithTheme(
        <Popover
          id="p"
          label="Recent files"
          isOpen
          content={<Text>Inside</Text>}>
          <Button label="Recent" variant="secondary" />
        </Popover>,
      ),
    );
    expect(marks().map(mark => [mark.name, mark.detail])).toEqual([
      [
        'astryx.popover.open',
        {component: 'Popover', presentation: 'drawn', phase: 'start'},
      ],
    ]);
    const surface = () => findByTestID(tree.root, 'p-surface');
    clock = 1010;
    layout(surface()); // measured
    expect(measures()).toEqual([]);
    clock = 1030;
    layout(surface()); // drawn at its position
    expect(measures()).toEqual([
      {
        name: 'astryx.popover.open',
        entryType: 'measure',
        startTime: 1000,
        duration: 30,
        detail: {component: 'Popover', presentation: 'drawn'},
      },
    ]);
    layout(surface());
    expect(measures()).toHaveLength(1);
  });

  it('DropdownMenu (drawn): the open request is measured to the menu surface laid out at its place', () => {
    AstryxPerformance.start();
    const tree = track(
      renderWithTheme(
        <DropdownMenu
          id="m"
          button={{label: 'Actions'}}
          items={[{label: 'Edit'}, {label: 'Delete', variant: 'destructive'}]}
          isMenuOpen
          onOpenChange={() => undefined}
        />,
      ),
    );
    expect(marks().map(mark => [mark.name, mark.detail])).toEqual([
      [
        'astryx.menu.open',
        {component: 'DropdownMenu', presentation: 'drawn', phase: 'start'},
      ],
    ]);
    const surface = () => findByTestID(tree.root, 'm-menu-surface');
    clock = 1020;
    layout(surface());
    clock = 1045;
    layout(surface());
    expect(measures()).toEqual([
      {
        name: 'astryx.menu.open',
        entryType: 'measure',
        startTime: 1000,
        duration: 45,
        detail: {component: 'DropdownMenu', presentation: 'drawn'},
      },
    ]);
  });

  it('List: the first render is measured to the first rows laid out, in data mode and with children', () => {
    AstryxPerformance.start();
    const data = Array.from({length: 40}, (_, index) => ({
      id: `r${index}`,
      title: `Row ${index}`,
    }));
    const tree = track(
      renderWithTheme(
        <List
          id="list"
          data={data}
          itemHeight={50}
          renderItem={item => <Text>{item.title}</Text>}
        />,
      ),
    );
    expect(marks().map(mark => [mark.name, mark.detail])).toEqual([
      [
        'astryx.list.first-rows',
        {component: 'List', mode: 'recycled', phase: 'start'},
      ],
    ]);
    clock = 1024;
    // The rows block inside the list's own scroller lays out.
    const block = tree.root
      .findByType(ScrollView)
      .findAll(
        node => node.type === View && typeof node.props.onLayout === 'function',
      )
      .pop()!;
    layout(block, 390, 2000);
    expect(measures()).toEqual([
      {
        name: 'astryx.list.first-rows',
        entryType: 'measure',
        startTime: 1000,
        duration: 24,
        detail: {component: 'List', mode: 'recycled', rows: 40},
      },
    ]);
    layout(block, 390, 2000);
    expect(measures()).toHaveLength(1);

    clock = 2000;
    const rows = track(
      renderWithTheme(
        <List id="rows">
          <ListItem id="a" label="Alpha" />
          <ListItem id="b" label="Beta" />
        </List>,
      ),
    );
    // Children mode as its own scroller runs on the same recycling engine.
    expect(
      marks()
        .slice(-1)
        .map(mark => mark.detail),
    ).toEqual([{component: 'List', mode: 'recycled', phase: 'start'}]);
    clock = 2015;
    const rowsBlock = rows.root
      .findByType(ScrollView)
      .findAll(
        node => node.type === View && typeof node.props.onLayout === 'function',
      )
      .pop()!;
    layout(rowsBlock, 390, 120);
    expect(measures().slice(-1)).toEqual([
      {
        name: 'astryx.list.first-rows',
        entryType: 'measure',
        startTime: 2000,
        duration: 15,
        detail: {component: 'List', mode: 'recycled', rows: 2},
      },
    ]);
  });

  it('off: no component attaches a measurement handler and nothing is recorded', () => {
    const data = [{id: 'r0', title: 'Row 0'}];
    const tree = track(
      renderWithTheme(
        <List
          id="list"
          data={data}
          itemHeight={50}
          renderItem={item => <Text>{item.title}</Text>}
        />,
      ),
    );
    // The scroller's own viewport onLayout stays; the rows block has none.
    const block = tree.root
      .findByType(ScrollView)
      .findAll(
        node => node.type === View && typeof node.props.onLayout === 'function',
      );
    expect(block).toHaveLength(0);
    const rows = track(
      renderWithTheme(
        <List id="rows">
          <ListItem id="a" label="Alpha" />
        </List>,
      ),
    );
    // Children mode: only the scroller's viewport and the measured rows' own slots listen (no rows-block handler).
    expect(
      rows.root
        .findByType(ScrollView)
        .findAll(
          node =>
            node.type === View &&
            typeof node.props.onLayout === 'function' &&
            node.props.style?.[1]?.height === 0,
        ),
    ).toHaveLength(0);
    track(
      renderWithTheme(
        <Popover
          id="p"
          label="Recent files"
          isOpen
          content={<Text>Inside</Text>}>
          <Button label="Recent" variant="secondary" />
        </Popover>,
      ),
    );
    expect(AstryxPerformance.getEntries()).toEqual([]);
  });
});
