// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's sliding indicators run on the native animation driver (round 3 audit item 2): TabList's indicator,
 * PageDots, Outline's indicator and SearchField's Cancel ask for `useNativeDriver: true` (transforms and opacity only),
 * and no library source animates on the JavaScript thread. The geometry each draws is tested in its own file (with the
 * driver switched off, as the test renderer has none).
 */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import {Animated, Platform} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme, themedElement} from '../../test/render';
import {findByTestID, findByText, press} from '../../test/tree';
import {Outline} from '../Outline/Outline';
import {PageDots} from '../Pager/PageDots';
import {SearchField} from '../SearchField/SearchField';
import {Tab} from '../TabList/Tab';
import {TabList} from '../TabList/TabList';

const layout = (
  node: ReactTestInstance,
  x: number,
  y: number,
  width: number,
  height: number,
) =>
  act(() =>
    (node.props.onLayout as (event: unknown) => void)({
      nativeEvent: {layout: {x, y, width, height}},
    }),
  );

describe('native-driver animations', () => {
  let timing: jest.SpyInstance;
  beforeEach(() => {
    timing = jest.spyOn(Animated, 'timing');
  });
  afterEach(() => timing.mockRestore());
  const configs = () =>
    timing.mock.calls.map(call => call[1] as Animated.TimingAnimationConfig);

  it('TabList: the indicator slides on the native driver', () => {
    const tabs = (value: string) => (
      <TabList id="list" value={value} onChange={() => undefined}>
        <Tab id="one" value="one" label="One" />
        <Tab id="two" value="two" label="Two" />
      </TabList>
    );
    const tree = renderWithTheme(tabs('two'));
    layout(findByTestID(tree.root, 'one'), 0, 0, 80, 44);
    layout(findByTestID(tree.root, 'two'), 80, 0, 60, 44);
    act(() => tree.update(themedElement(tabs('one'))));
    expect(configs().length).toBeGreaterThan(0);
    expect(configs().every(config => config.useNativeDriver === true)).toBe(
      true,
    );
  });

  it('PageDots: the dots grow and slide on the native driver', () => {
    const tree = renderWithTheme(
      <PageDots id="dots" page={1} totalPages={3} />,
    );
    act(() =>
      tree.update(
        themedElement(<PageDots id="dots" page={2} totalPages={3} />),
      ),
    );
    expect(configs().length).toBeGreaterThan(0);
    expect(configs().every(config => config.useNativeDriver === true)).toBe(
      true,
    );
  });

  it('Outline: the indicator moves on the native driver', () => {
    const items = [
      {id: 'a', label: 'Install', level: 2},
      {id: 'b', label: 'Tokens', level: 2},
    ] as const;
    const tree = renderWithTheme(<Outline items={items} />);
    const links = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function' &&
        node.props.accessibilityRole === 'link',
    );
    links.forEach((node, index) => layout(node, 0, index * 30, 100, 30));
    press(findByText(tree.root, 'Tokens'));
    expect(configs().length).toBeGreaterThan(0);
    expect(configs().every(config => config.useNativeDriver === true)).toBe(
      true,
    );
  });

  it('SearchField (iOS): Cancel slides and the capsule narrows on the native driver', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      const tree = renderWithTheme(
        <SearchField
          id="search"
          label="Search places"
          value=""
          onChange={() => undefined}
        />,
      );
      const input = findByTestID(tree.root, 'search');
      act(() => (input.props.onFocus as () => void)());
      expect(configs().length).toBeGreaterThan(0);
      expect(configs().every(config => config.useNativeDriver === true)).toBe(
        true,
      );
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('no library source animates on the JavaScript thread (`useNativeDriver: false`)', () => {
    const src = path.resolve(__dirname, '..');
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (
          /\.(ts|tsx)$/.test(entry.name) &&
          !/\.test\.|\.typecheck\./.test(entry.name) &&
          /useNativeDriver:\s*false/.test(fs.readFileSync(full, 'utf8'))
        )
          offenders.push(path.relative(src, full));
      }
    };
    walk(src);
    expect(offenders).toEqual([]);
  });
});
