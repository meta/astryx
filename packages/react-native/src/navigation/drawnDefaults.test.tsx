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
import {
  NavigationRoot,
  createNavigationRef,
  createStack,
  createTabs,
} from './index';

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
  if (!target) throw new Error(`no pressable ${id}`);
  act(() => target.props.onPress({nativeEvent: {}}));
};

describe('drawn default header (no render prop)', () => {
  it('shows the title, the bar items and the search field from the route options', () => {
    const Stack = createStack<{Inbox: undefined}>();
    const onCompose = jest.fn();
    const onChangeText = jest.fn();
    function Inbox() {
      return <Text>inbox body</Text>;
    }
    const tree = mount(
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen
            name="Inbox"
            component={Inbox}
            options={{
              title: 'Inbox',
              headerLeftItems: [
                {id: 'filter', label: 'Filter', icon: {glyph: 'no-such-glyph'}},
              ],
              headerRightItems: [
                {id: 'compose', label: 'Compose', onPress: onCompose, badge: 3},
              ],
              headerSearchBarOptions: {placeholder: 'Find mail', onChangeText},
            }}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    expect(texts(tree)).toEqual(
      expect.arrayContaining(['Inbox', 'inbox body']),
    );
    expect(byTestID(tree, 'filter').length).toBeGreaterThan(0);
    expect(byTestID(tree, 'compose').length).toBeGreaterThan(0);
    press(tree, 'compose');
    expect(onCompose).toHaveBeenCalledTimes(1);
    const field = tree.root.findAll(
      node =>
        node.props.placeholder === 'Find mail' && typeof node.type === 'string',
    );
    expect(field.length).toBeGreaterThan(0);
    act(() => field[0]!.props.onChangeText('hello'));
    expect(onChangeText).toHaveBeenCalledWith('hello');
  });

  it("the search field reports focus, blur and Cancel (Cancel clears the text) to the screen's search options", () => {
    const Stack = createStack<{Inbox: undefined}>();
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const onCancelButtonPress = jest.fn();
    const onChangeText = jest.fn();
    const tree = mount(
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen
            name="Inbox"
            component={() => null}
            options={{
              title: 'Inbox',
              headerSearchBarOptions: {
                placeholder: 'Find mail',
                onFocus,
                onBlur,
                onCancelButtonPress,
                onChangeText,
              },
            }}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    const field = () =>
      tree.root.findAll(
        node =>
          node.props.placeholder === 'Find mail' &&
          typeof node.props.onFocus === 'function' &&
          typeof node.type === 'string',
      )[0]!;
    act(() => field().props.onChangeText('hel'));
    act(() => field().props.onFocus({nativeEvent: {}}));
    expect(onFocus).toHaveBeenCalledTimes(1);
    const cancel = tree.root.findAll(
      node =>
        node.props.accessibilityLabel === 'Cancel' &&
        node.props.accessibilityRole === 'button' &&
        typeof node.props.onPress === 'function',
    )[0];
    expect(cancel).toBeDefined();
    act(() => cancel!.props.onPress({nativeEvent: {}}));
    expect(onCancelButtonPress).toHaveBeenCalledTimes(1);
    expect(onChangeText).toHaveBeenLastCalledWith('');
    expect(field().props.value).toBe('');
    act(() => field().props.onBlur({nativeEvent: {}}));
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('search options: autoCapitalize (sentences by default, as UISearchBar), cancelButtonText, the Search key, and hideWhenScrolling (pinned by default: no bar circle; true adds it)', () => {
    const Stack = createStack<{Inbox: undefined}>();
    const onSearchButtonPress = jest.fn();
    const screen = (search: object) => (
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen
            name="Inbox"
            component={() => null}
            options={{
              title: 'Inbox',
              headerSearchBarOptions: {placeholder: 'Find mail', ...search},
            }}
          />
        </Stack.Navigator>
      </NavigationRoot>
    );
    const field = (tree: ReactTestRenderer) =>
      tree.root.findAll(
        node =>
          node.props.placeholder === 'Find mail' &&
          typeof node.props.onFocus === 'function' &&
          typeof node.type === 'string',
      )[0]!;
    const circles = (tree: ReactTestRenderer) =>
      tree.root.findAll(
        node =>
          node.props.accessibilityLabel === 'Find mail' &&
          typeof node.props.onPress === 'function',
      );
    const plain = mount(screen({}));
    expect(field(plain).props.autoCapitalize).toBe('sentences');
    // A search, not a credential: no AutoFill bar above the keyboard.
    expect(field(plain).props).toMatchObject({
      textContentType: 'none',
      autoComplete: 'off',
    });
    // Pinned below the bar by default: no bar circle.
    expect(circles(plain)).toHaveLength(0);
    // hideWhenScrolling true: hidden as the screen scrolls, the bar's search circle is there to take it.
    expect(
      circles(mount(screen({hideWhenScrolling: true}))).length,
    ).toBeGreaterThan(0);
    const tree = mount(
      screen({
        autoCapitalize: 'none',
        cancelButtonText: 'Done',
        onSearchButtonPress,
        hideWhenScrolling: false,
      }),
    );
    expect(field(tree).props.autoCapitalize).toBe('none');
    expect(circles(tree)).toHaveLength(0);
    act(() => field(tree).props.onChangeText('lunch'));
    act(() => field(tree).props.onSubmitEditing());
    expect(onSearchButtonPress).toHaveBeenCalledWith('lunch');
    act(() => field(tree).props.onFocus({nativeEvent: {}}));
    const cancel = tree.root.findAll(
      node =>
        node.props.accessibilityLabel === 'Done' &&
        node.props.accessibilityRole === 'button' &&
        typeof node.props.onPress === 'function',
    );
    expect(cancel.length).toBeGreaterThan(0);
  });

  it('obscureBackground (default true): a dim under the header while the field is edited and empty (gone once there is text, so results take taps); a tap or the escape gesture cancels (onCancelButtonPress); false draws none', () => {
    const Stack = createStack<{Inbox: undefined}>();
    const onCancelButtonPress = jest.fn();
    const onChangeText = jest.fn();
    const screen = (search: object) => (
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen
            name="Inbox"
            component={() => null}
            options={{
              title: 'Inbox',
              headerSearchBarOptions: {
                placeholder: 'Find mail',
                onCancelButtonPress,
                onChangeText,
                ...search,
              },
            }}
          />
        </Stack.Navigator>
      </NavigationRoot>
    );
    const field = (tree: ReactTestRenderer) =>
      tree.root.findAll(
        node =>
          node.props.placeholder === 'Find mail' &&
          typeof node.props.onFocus === 'function' &&
          typeof node.type === 'string',
      )[0]!;
    const scrims = (tree: ReactTestRenderer) =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.importantForAccessibility === 'no' &&
          node.props.accessible === false,
      );
    const tree = mount(screen({}));
    expect(scrims(tree)).toHaveLength(0);
    act(() => field(tree).props.onFocus({nativeEvent: {}}));
    expect(scrims(tree)).toHaveLength(1);
    // Typing: the results show, nothing covers them.
    act(() => field(tree).props.onChangeText('hel'));
    expect(scrims(tree)).toHaveLength(0);
    act(() => field(tree).props.onChangeText(''));
    expect(scrims(tree)).toHaveLength(1);
    pressNode(scrims(tree)[0]!);
    expect(onCancelButtonPress).toHaveBeenCalledTimes(1);
    expect(onChangeText).toHaveBeenLastCalledWith('');
    expect(field(tree).props.value).toBe('');
    expect(scrims(tree)).toHaveLength(0);
    // The screen reader's escape while editing ends the search the same way.
    act(() => field(tree).props.onFocus({nativeEvent: {}}));
    const escape = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onAccessibilityEscape === 'function',
    );
    expect(escape).toHaveLength(1);
    act(() => escape[0]!.props.onAccessibilityEscape());
    expect(onCancelButtonPress).toHaveBeenCalledTimes(2);
    const off = mount(screen({obscureBackground: false}));
    act(() => field(off).props.onFocus({nativeEvent: {}}));
    expect(scrims(off)).toHaveLength(0);
  });

  it('autoFocus focuses the drawn field once at mount (not under a screen reader)', async () => {
    const Stack = createStack<{Inbox: undefined}>();
    const tree = mount(
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen
            name="Inbox"
            component={() => null}
            options={{
              title: 'Inbox',
              headerSearchBarOptions: {
                placeholder: 'Find mail',
                autoFocus: true,
              },
            }}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    const input = tree.root.findAllByType(TextInput)[0]!.instance as {
      focus: () => void;
    };
    // React Native's TextInput mock shares one focus mock between instances: count from here.
    const focus = jest
      .spyOn(input, 'focus')
      .mockImplementation(() => undefined);
    focus.mockClear();
    await act(async () => {});
    expect(focus).toHaveBeenCalledTimes(1);
  });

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

  it('warns once per drawn-unsupported option', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const Stack = createStack<{A: undefined}>();
    const tree = mount(
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen
            name="A"
            component={() => null}
            options={{
              title: 'A',
              toolbarItems: [{label: 'Edit'}],
              headerTitleStyle: {color: 'red'},
              headerSearchBarOptions: {
                placeholder: 'x',
                placement: 'integrated',
                autoCapitalize: 'words',
                hideWhenScrolling: false,
                obscureBackground: false,
                cancelButtonText: 'Done',
                autoFocus: false,
              },
            }}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() =>
      tree.update(
        themedElement(
          <NavigationRoot>
            <Stack.Navigator>
              <Stack.Screen
                name="A"
                component={() => null}
                options={{
                  title: 'A',
                  toolbarItems: [{label: 'Edit'}],
                  headerTitleStyle: {color: 'red'},
                }}
              />
            </Stack.Navigator>
          </NavigationRoot>,
        ),
      ),
    );
    const messages = warn.mock.calls.map(call => String(call[0]));
    expect(
      messages.filter(m => m.includes('`toolbarItems` is not drawn')),
    ).toHaveLength(1);
    expect(
      messages.filter(m => m.includes('`headerTitleStyle` is not drawn')),
    ).toHaveLength(1);
    // Every search option is drawn; only the integrated placement is told (drawn as the row), once.
    expect(messages.filter(m => m.includes('headerSearchBarOptions'))).toEqual([
      expect.stringContaining("placement 'integrated' is drawn as the row"),
    ]);
    warn.mockRestore();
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
