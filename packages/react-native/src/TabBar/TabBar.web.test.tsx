// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TabBar's web shape (lab TabBar's): `<TabBarItem>` children with `value` / `onChange` / `onReselect` / `moreValue`. The
 * earlier `items` form and FloatingTabBar stay (deprecated) and draw exactly the same host tree, on iOS and Android.
 */
import React from 'react';
import {Platform, Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {
  BottomAccessory,
  useBottomAccessoryPlacement,
} from '../BottomAccessory/BottomAccessory';
import {FloatingTabBar} from '../FloatingTabBar/FloatingTabBar';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {createChromeScroll, type ChromeScroll} from '../platform/chromeScroll';
import {InsetsProvider} from '../platform/insets';
import {TabBar, TabBarItem, type TabBarProps} from './TabBar';
import type {TabBarItemData} from './TabBar.contract';

const ITEMS: TabBarItemData[] = [
  {key: 'listen', label: 'Listen', icon: 'play', id: 'tab-listen'},
  {
    key: 'library',
    label: 'Library',
    icon: 'folder',
    badge: 3,
    badgeLabel: '3 new',
    badgeId: 'badge-library',
  },
  {
    key: 'activity',
    label: 'Activity',
    icon: 'bell',
    badge: 'dot',
    badgeColor: '#123456',
    badgeTextColor: '#ffffff',
  },
  {
    key: 'search',
    label: 'Search',
    icon: 'search',
    isDisabled: true,
    accessibilityLabel: 'Search everything',
  },
];

/** The same tabs as `<TabBarItem>` children. */
const CHILDREN = [
  <TabBarItem
    key="listen"
    value="listen"
    label="Listen"
    icon="play"
    id="tab-listen"
  />,
  <TabBarItem
    key="library"
    value="library"
    label="Library"
    icon="folder"
    badge={3}
    badgeLabel="3 new"
    badgeId="badge-library"
  />,
  <TabBarItem
    key="activity"
    value="activity"
    label="Activity"
    icon="bell"
    badge="dot"
    badgeColor="#123456"
    badgeTextColor="#ffffff"
  />,
  <TabBarItem
    key="search"
    value="search"
    label="Search"
    icon="search"
    aria-disabled
    accessibilityLabel="Search everything"
  />,
];

function wrap(bar: React.ReactElement): ReactTestRenderer {
  return renderWithTheme(
    <AstryxCapabilitiesProvider
      isPlatformEnabled={false}
      isHapticsEnabled={false}>
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        {bar}
      </InsetsProvider>
    </AstryxCapabilitiesProvider>,
  );
}

/** The host tree without functions (handlers differ by identity, never by what draws). */
const drawn = (tree: ReactTestRenderer) => JSON.stringify(tree.toJSON());
const tabLabels = (root: ReactTestInstance) =>
  root
    .findAll(
      node =>
        typeof node.type === 'string' && node.props.accessibilityRole === 'tab',
    )
    .map(node => node.props.accessibilityLabel as string);
const selectedTab = (root: ReactTestInstance) =>
  root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityRole === 'tab' &&
        node.props.accessibilityState?.selected === true,
    )
    .map(node => node.props.accessibilityLabel as string);

function onPlatform(os: 'ios' | 'android', run: () => void): void {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

function MiniPlayer(): React.JSX.Element {
  return <Text testID="placement">{useBottomAccessoryPlacement()}</Text>;
}

describe('TabBar web shape', () => {
  describe.each(['ios', 'android'] as const)('%s', os => {
    it('children draw exactly what the items form draws (badges, dot, disabled, ids, names), with the accessory circle and a bottom accessory', () => {
      onPlatform(os, () => {
        const shared: Partial<TabBarProps> = {
          id: 'bar',
          label: 'Tabs',
          scrollSource: createChromeScroll(),
        };
        const scroll = shared.scrollSource as ChromeScroll;
        const old = wrap(
          <TabBar
            {...shared}
            scrollSource={scroll}
            label="Tabs"
            items={ITEMS}
            selectedKey="library"
            onSelect={jest.fn()}
            accessory={{label: 'Create', icon: 'plus', onClick: jest.fn()}}
            accessoryEdge="start"
            bottomAccessory={
              <BottomAccessory label="Now playing">{null}</BottomAccessory>
            }
          />,
        );
        const next = wrap(
          <TabBar
            {...shared}
            scrollSource={scroll}
            label="Tabs"
            value="library"
            onChange={jest.fn()}
            accessory={
              <IconButton icon="plus" label="Create" onClick={jest.fn()} />
            }
            accessoryEdge="start"
            bottomAccessory={
              <BottomAccessory label="Now playing">{null}</BottomAccessory>
            }>
            {CHILDREN}
          </TabBar>,
        );
        expect(drawn(next)).toBe(drawn(old));
        expect(drawn(next)).toContain('bar-bottom-accessory');
        expect(drawn(next)).toContain('bar-accessory');
      });
    });

    it('FloatingTabBar (deprecated) still draws the same bar', () => {
      onPlatform(os, () => {
        const old = wrap(
          <FloatingTabBar
            id="bar"
            label="Tabs"
            items={ITEMS}
            selectedKey="listen"
            onSelect={jest.fn()}
            accessory={{label: 'Create', icon: 'plus', onClick: jest.fn()}}
          />,
        );
        const next = wrap(
          <TabBar
            id="bar"
            label="Tabs"
            value="listen"
            onChange={jest.fn()}
            accessory={
              <IconButton icon="plus" label="Create" onClick={jest.fn()} />
            }>
            {CHILDREN}
          </TabBar>,
        );
        expect(drawn(next)).toBe(drawn(old));
      });
    });
  });

  it('the accessory IconButton is the glass circle: its press, label and id; the label defaults to "Tabs"', () => {
    const onClick = jest.fn();
    const tree = wrap(
      <TabBar
        id="bar"
        value="listen"
        onChange={jest.fn()}
        accessory={
          <IconButton
            id="create"
            icon="plus"
            label="Create"
            onClick={onClick}
          />
        }>
        {CHILDREN}
      </TabBar>,
    );
    const circle = findByTestID(tree.root, 'create');
    expect(circle.props.accessibilityLabel).toBe('Create');
    press(circle);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(findByTestID(tree.root, 'bar-tabs').props.accessibilityLabel).toBe(
      'Tabs',
    );
  });

  it('an <Icon /> element draws as its icon name does (the bar sets its size and colour); selectedIcon replaces the selected glyph', () => {
    const named = wrap(
      <TabBar id="bar" label="Tabs" value="a" onChange={jest.fn()}>
        <TabBarItem value="a" label="A" icon="home" />
        <TabBarItem value="b" label="B" icon="search" />
      </TabBar>,
    );
    const element = wrap(
      <TabBar id="bar" label="Tabs" value="a" onChange={jest.fn()}>
        <TabBarItem value="a" label="A" icon={<Icon icon="home" />} />
        <TabBarItem value="b" label="B" icon={<Icon icon="search" />} />
      </TabBar>,
    );
    expect(drawn(element)).toBe(drawn(named));
    const filled = wrap(
      <TabBar id="bar" label="Tabs" value="a" onChange={jest.fn()}>
        <TabBarItem value="a" label="A" icon="search" selectedIcon="home" />
        <TabBarItem value="b" label="B" icon="search" selectedIcon="home" />
      </TabBar>,
    );
    // The selected tab draws its selectedIcon (home), the other its icon (search): the same glyphs as `named`.
    expect(drawn(filled)).toBe(drawn(named));
  });

  it('a different tab calls onChange; the selected tab again calls onReselect (never onChange)', () => {
    const onChange = jest.fn();
    const onReselect = jest.fn();
    const tree = wrap(
      <TabBar
        id="bar"
        label="Tabs"
        value="library"
        onChange={onChange}
        onReselect={onReselect}>
        {CHILDREN}
      </TabBar>,
    );
    press(findByTestID(tree.root, 'tab-listen'));
    expect(onChange).toHaveBeenLastCalledWith('listen');
    press(findByTestID(tree.root, 'bar-tab-library'));
    expect(onReselect).toHaveBeenLastCalledWith('library');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('onLongPress gets the held tab’s value', () => {
    const onLongPress = jest.fn();
    const tree = wrap(
      <TabBar
        id="bar"
        label="Tabs"
        value="library"
        onChange={jest.fn()}
        onLongPress={onLongPress}>
        {CHILDREN}
      </TabBar>,
    );
    const held = tree.root.findAll(
      node =>
        node.props.testID === 'bar-tab-library' &&
        typeof node.props.onLongPress === 'function',
    )[0]!;
    act(() => held.props.onLongPress());
    expect(onLongPress).toHaveBeenCalledWith('library');
  });

  it('past five tabs: the first four and More; More is selected while value is moreValue or a tab past the fourth', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f'].map(value => (
      <TabBarItem
        key={value}
        value={value}
        label={value.toUpperCase()}
        icon="folder"
      />
    ));
    const onChange = jest.fn();
    const onReselect = jest.fn();
    const render = (value: string) =>
      wrap(
        <TabBar
          id="bar"
          label="Tabs"
          value={value}
          onChange={onChange}
          onReselect={onReselect}
          moreValue="more-tabs">
          {six}
        </TabBar>,
      );
    const first = render('a');
    expect(tabLabels(first.root)).toEqual(['A', 'B', 'C', 'D', 'More']);
    expect(selectedTab(first.root)).toEqual(['A']);
    press(findByTestID(first.root, 'bar-tab-more-tabs'));
    expect(onChange).toHaveBeenLastCalledWith('more-tabs');
    const held = render('e');
    expect(selectedTab(held.root)).toEqual(['More']);
    // More holding a tab: choosing it again returns to the list (a reselect of More).
    press(findByTestID(held.root, 'bar-tab-more-tabs'));
    expect(onReselect).toHaveBeenLastCalledWith('more-tabs');
    expect(selectedTab(render('more-tabs').root)).toEqual(['More']);
    // Five tabs fit: no More.
    const five = wrap(
      <TabBar id="bar" label="Tabs" value="a" onChange={jest.fn()}>
        {six.slice(0, 5)}
      </TabBar>,
    );
    expect(tabLabels(five.root)).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('a string badge draws its words and reads them; an empty string or 0 shows no badge', () => {
    const tree = wrap(
      <TabBar id="bar" label="Tabs" value="a" onChange={jest.fn()}>
        <TabBarItem
          value="a"
          label="A"
          icon="folder"
          badge="!"
          badgeId="badge-a"
        />
        <TabBarItem
          value="b"
          label="B"
          icon="folder"
          badge=""
          badgeId="badge-b"
        />
        <TabBarItem
          value="c"
          label="C"
          icon="folder"
          badge={0}
          badgeId="badge-c"
        />
      </TabBar>,
    );
    expect(
      findByTestID(tree.root, 'badge-a').findAll(
        node => node.props.children === '!',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      findByTestID(tree.root, 'bar-tab-a').props.accessibilityValue,
    ).toEqual({text: '!'});
    expect(queryByTestID(tree.root, 'badge-b')).toBeNull();
    expect(queryByTestID(tree.root, 'badge-c')).toBeNull();
  });

  it('a disabled TabBarItem (aria-disabled) is dimmed and never chosen', () => {
    const onChange = jest.fn();
    const tree = wrap(
      <TabBar id="bar" label="Tabs" value="a" onChange={onChange}>
        <TabBarItem value="a" label="A" icon="folder" />
        <TabBarItem value="b" label="B" icon="folder" aria-disabled="true" />
      </TabBar>,
    );
    const b = findByTestID(tree.root, 'bar-tab-b');
    expect(b.props.accessibilityState).toEqual({
      selected: false,
      disabled: true,
    });
    press(b);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a BottomAccessory reads its placement (expanded above the bar) under the children form too', () => {
    const tree = wrap(
      <TabBar
        id="bar"
        label="Tabs"
        value="a"
        onChange={jest.fn()}
        bottomAccessory={
          <BottomAccessory label="Now playing" onClick={jest.fn()}>
            <MiniPlayer />
          </BottomAccessory>
        }>
        <TabBarItem value="a" label="A" icon="folder" />
        <TabBarItem value="b" label="B" icon="folder" />
      </TabBar>,
    );
    expect(findByTestID(tree.root, 'placement').props.children).toBe(
      'expanded',
    );
  });
});
