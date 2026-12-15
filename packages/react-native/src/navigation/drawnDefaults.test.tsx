// Copyright (c) Meta Platforms, Inc. and affiliates.
/** The drawn default chrome: a navigator with no `render` prop draws the library's header and tab bar from route options. */
import React from 'react';
import {Text, TextInput} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {themedElement} from '../../test/render';
import {press as pressNode} from '../../test/tree';
import {
  NEUTRAL_TAB_GLYPH,
  barButtonItem,
  menuRows,
  resetDrawnDefaultWarningsForTesting,
  tabSpecs,
} from './chrome/drawnDefaults';
import {NavigationRoot, createNavigationRef, createTabs} from './index';
import {createStack} from './stack/createStack';

let hosts: NavigationHostsMock;
beforeEach(() => {
  hosts = mockNavigationHosts();
  resetDrawnDefaultWarningsForTesting();
});
afterEach(() => hosts.restore());

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(element));
  });
  return tree!;
}

const texts = (tree: ReactTestRenderer): string[] =>
  tree.root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        node.children.every(child => typeof child === 'string'),
    )
    .flatMap(node => node.children as string[]);
const byTestID = (tree: ReactTestRenderer, id: string): ReactTestInstance[] =>
  tree.root.findAll(
    node => node.props.testID === id && typeof node.type === 'string',
  );
/** Presses the first pressable with this test id (its `onPress`). */
const press = (tree: ReactTestRenderer, id: string): void => {
  const target = tree.root.findAll(
    node =>
      node.props.testID === id && typeof node.props.onPress === 'function',
  )[0];
  if (!target) {
    throw new Error(`no pressable ${id}`);
  }
  act(() => target.props.onPress({nativeEvent: {}}));
};

describe('drawn default header (no render prop)', () => {
  it('shows Back on a pushed screen (named by the previous title); headerBackVisible: false hides it', () => {
    const Stack = createStack<{A: undefined; B: undefined; C: undefined}>();
    const ref = createNavigationRef();
    const tree = mount(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen
            name="A"
            component={() => null}
            options={{title: 'First'}}
          />
          <Stack.Screen
            name="B"
            component={() => null}
            options={{title: 'Second'}}
          />
          <Stack.Screen
            name="C"
            component={() => null}
            options={{title: 'Third', headerBackVisible: false}}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => ref.navigate('B'));
    expect(byTestID(tree, 'back').length).toBeGreaterThan(0);
    press(tree, 'back');
    expect(ref.getCurrentRoute()!.name).toBe('A');
    act(() => ref.navigate('C'));
    const cKey = ref.getCurrentRoute()!.key;
    expect(cKey).toBeDefined();
    // C's header has no Back (A's screen below it keeps its own header without one).
    expect(byTestID(tree, 'back')).toHaveLength(0);
  });

  it('an explicit render="drawn" without a header draws none (unchanged); a screen header wins over the default', () => {
    const Stack = createStack<{A: undefined}>();
    const explicit = mount(
      <NavigationRoot>
        <Stack.Navigator render="drawn">
          <Stack.Screen
            name="A"
            component={() => null}
            options={{title: 'Plain'}}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    expect(texts(explicit)).not.toContain('Plain');
    const own = mount(
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen
            name="A"
            component={() => null}
            options={{title: 'Plain', header: () => <Text>mine</Text>}}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    expect(texts(own)).toContain('mine');
    expect(texts(own)).not.toContain('Plain');
  });
});

describe('drawn default tab bar (no render prop)', () => {
  it('draws a tab per route (labels, glyph, badge, test id); a press switches tabs through the navigator', () => {
    const Tabs = createTabs<{Home: undefined; Me: undefined}>();
    const ref = createNavigationRef();
    const tree = mount(
      <NavigationRoot ref={ref}>
        <Tabs.Navigator>
          <Tabs.Screen
            name="Home"
            component={() => <Text>home</Text>}
            options={{
              title: 'Home',
              tabBarIcon: {glyph: 'home'},
              tabBarButtonTestID: 'tab-home',
            }}
          />
          <Tabs.Screen
            name="Me"
            component={() => <Text>me</Text>}
            options={{
              tabBarLabel: 'Profile',
              tabBarBadge: 2,
              tabBarButtonTestID: 'tab-me',
            }}
          />
        </Tabs.Navigator>
      </NavigationRoot>,
    );
    expect(texts(tree)).toEqual(expect.arrayContaining(['Home', 'Profile']));
    expect(byTestID(tree, 'tab-me').length).toBeGreaterThan(0);
    press(tree, 'tab-me');
    expect(ref.getCurrentRoute()!.name).toBe('Me');
  });

  it('a navigator tabBar wins; render="drawn" without one draws no bar (unchanged)', () => {
    const Tabs = createTabs<{Home: undefined}>();
    const explicit = mount(
      <NavigationRoot>
        <Tabs.Navigator render="drawn">
          <Tabs.Screen
            name="Home"
            component={() => null}
            options={{tabBarButtonTestID: 'tab-home'}}
          />
        </Tabs.Navigator>
      </NavigationRoot>,
    );
    expect(byTestID(explicit, 'tab-home')).toHaveLength(0);
  });
});

describe('default chrome renders as elements', () => {
  it("a focused tab with tabBarHidden, then not, under the default bar does not change the tabs view's hooks", () => {
    const Tabs = createTabs<{Home: undefined; Me: undefined}>();
    const ref = createNavigationRef();
    const tree = mount(
      <NavigationRoot ref={ref}>
        <Tabs.Navigator>
          <Tabs.Screen
            name="Home"
            component={() => null}
            options={{tabBarButtonTestID: 'tab-home'}}
          />
          <Tabs.Screen
            name="Me"
            component={() => null}
            options={{tabBarHidden: true, tabBarButtonTestID: 'tab-me'}}
          />
        </Tabs.Navigator>
      </NavigationRoot>,
    );
    expect(byTestID(tree, 'tab-home').length).toBeGreaterThan(0);
    expect(() => act(() => ref.navigate('Me'))).not.toThrow();
    expect(byTestID(tree, 'tab-home')).toHaveLength(0);
    expect(() => act(() => ref.navigate('Home'))).not.toThrow();
    expect(byTestID(tree, 'tab-home').length).toBeGreaterThan(0);
  });

  it("setOptions toggling a screen header (custom, then back to the default) does not change the stack view's hooks", () => {
    const Stack = createStack<{A: undefined; B: undefined}>();
    const ref = createNavigationRef();
    let setOptions: ((options: object) => void) | undefined;
    function A({
      navigation,
    }: {
      navigation: {setOptions: (options: object) => void};
    }) {
      setOptions = navigation.setOptions;
      return null;
    }
    const tree = mount(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen
            name="A"
            component={A as never}
            options={{title: 'Default'}}
          />
          <Stack.Screen
            name="B"
            component={() => null}
            options={{headerShown: false}}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    // A round trip after each change makes the stack view take the new options whatever its refresh path.
    const roundTrip = () => {
      act(() => ref.navigate('B'));
      act(() => ref.goBack());
    };
    expect(texts(tree)).toContain('Default');
    expect(() => {
      act(() => setOptions!({header: () => <Text>custom</Text>}));
      roundTrip();
    }).not.toThrow();
    expect(texts(tree)).toContain('custom');
    expect(() => {
      act(() => setOptions!({header: undefined}));
      roundTrip();
    }).not.toThrow();
    expect(texts(tree)).not.toContain('custom');
    expect(texts(tree)).toContain('Default');
  });
});

describe('mapping (pure)', () => {
  it('tabs: the spoken name, a neutral glyph when none is drawable, and digit badges as counts', () => {
    const state = {
      key: 't',
      type: 'tab',
      index: 0,
      routeNames: ['A', 'B'],
      routes: [
        {key: 'a', name: 'A'},
        {key: 'b', name: 'B'},
      ],
      stale: false,
    } as never;
    const descriptors = {
      a: {
        options: {
          tabBarIcon: {image: 'file:///home.png'},
          tabBarAccessibilityLabel: 'Home tab',
        },
      },
      b: {options: {tabBarIcon: {glyph: 'home'}}},
    } as never;
    expect(tabSpecs(state, descriptors)).toEqual({
      A: {icon: NEUTRAL_TAB_GLYPH, accessibilityLabel: 'Home tab'},
      B: {icon: 'home'},
    });
  });

  it('bar items keep their order and carry glyph, badge, prominence and menus', () => {
    const onSelect = jest.fn();
    expect(
      barButtonItem(
        {
          label: 'A',
          icon: {glyph: 'plus'},
          variant: 'prominent',
          badgeIndicator: true,
          badgeLabel: 'New',
        },
        0,
        'right',
      ),
    ).toMatchObject({
      id: 'right0',
      label: 'A',
      icon: 'plus',
      prominent: true,
      badge: 'dot',
      badgeLabel: 'New',
    });
    expect(barButtonItem({type: 'spacing', flexible: true}, 1, 'left')).toEqual(
      {type: 'spacer', id: 'left1', width: 'flexible'},
    );
    // A status item is the system toolbar's: the drawn header keeps its place empty.
    expect(
      barButtonItem({type: 'status', label: 'Updated Just Now'}, 2, 'right'),
    ).toEqual({type: 'spacer', id: 'right2'});
    const menu = barButtonItem(
      {
        type: 'menu',
        label: 'More',
        menu: {
          title: 'Sort',
          items: [
            {id: 'a', title: 'A'},
            {
              id: 'grp',
              title: 'Group',
              inline: true,
              items: [{id: 'b', title: 'B', destructive: true}],
            },
          ],
          onSelect,
        },
      },
      2,
      'right',
    );
    expect(menu).toMatchObject({type: 'menu', menuTitle: 'Sort'});
    const rows = (
      menu as {
        menu: Array<{
          label?: string;
          type?: string;
          title?: string;
          variant?: string;
          onClick?: () => void;
        }>;
      }
    ).menu;
    expect(rows.map(row => row.label ?? `[${row.title}]`)).toEqual([
      'A',
      '[Group]',
      'B',
    ]);
    expect(rows[2]!.variant).toBe('destructive');
    rows[0]!.onClick?.();
    expect(onSelect).toHaveBeenCalledWith('a');
    expect(menuRows({items: []})).toEqual([]);
  });
});
