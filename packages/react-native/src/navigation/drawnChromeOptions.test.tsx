// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The drawn default chrome reads the route options apps already send: menu `checked` rows and the menu's title, the
 * library's own option defaults (no development notes for them), the bar colours (`headerTintColor`,
 * `headerShadowVisible`, the tab tints) and icons given by an SF Symbol alone.
 */
import React from 'react';
import {Platform, StyleSheet, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {themedElement} from '../../test/render';
import {useAstryx} from '../theme/useAstryx';
import {
  barButtonItem,
  menuRows,
  NEUTRAL_TAB_GLYPH,
  resetDrawnDefaultWarningsForTesting,
  tabSpecs,
} from './chrome/drawnDefaults';
import {
  NavigationRoot,
  createNavigationRef,
  createTabs,
  useNavigationOptions,
} from './index';
import {createStack} from './stack/createStack';
import {stackOptions} from './chrome/options';
import type {NavigationMenu, StackOptions} from './stack/options';
import type {TabsOptions} from './tabs/options';

let hosts: NavigationHostsMock;
let warn: jest.SpyInstance;
beforeEach(() => {
  hosts = mockNavigationHosts();
  resetDrawnDefaultWarningsForTesting();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  hosts.restore();
});

function withOS<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  const select = jest
    .spyOn(Platform, 'select')
    .mockImplementation(((spec: Record<string, unknown>) =>
      os in spec ? spec[os] : spec.default) as never);
  try {
    return run();
  } finally {
    select.mockRestore();
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(element));
  });
  return tree!;
}

const navigationNotes = (): string[] =>
  warn.mock.calls
    .map(call => String(call[0]))
    .filter(message => message.startsWith('Navigation:'));
const texts = (tree: ReactTestRenderer): string[] =>
  tree.root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        node.children.every(child => typeof child === 'string'),
    )
    .flatMap(node => node.children as string[]);
/** The host Text nodes whose words are exactly `words`. */
const wordsNodes = (
  tree: ReactTestRenderer,
  words: string,
): ReactTestInstance[] =>
  tree.root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.children.length === 1 &&
      node.children[0] === words,
  );
const colorOf = (node: ReactTestInstance): unknown =>
  StyleSheet.flatten(node.props.style)?.color;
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

const SORT: NavigationMenu = {
  title: 'Sort by',
  items: [
    {id: 'name', title: 'Name', checked: true},
    {id: 'date', title: 'Date', checked: false},
    {id: 'size', title: 'Size'},
    {
      id: 'view',
      title: 'View',
      inline: true,
      items: [
        {id: 'grid', title: 'Grid'},
        {id: 'list', title: 'List'},
      ],
    },
  ],
};

describe('menus: checked rows and the title', () => {
  it('a group with a state: every row checkable, checked as given; a group without one stays plain', () => {
    const rows = menuRows(SORT);
    expect(
      rows.map(row => [row.label ?? `[${row.title}]`, row.isChecked]),
    ).toEqual([
      ['Name', true],
      ['Date', false],
      ['Size', false],
      ['[View]', undefined],
      ['Grid', undefined],
      ['List', undefined],
    ]);
  });

  it("a checked row inside a section: that section's rows are checkable", () => {
    const rows = menuRows({
      items: [
        {
          id: 'show',
          title: 'Show',
          items: [
            {id: 'all', title: 'All', checked: true},
            {id: 'mine', title: 'Mine'},
          ],
        },
      ],
    });
    expect(rows.map(row => row.isChecked)).toEqual([undefined, true, false]);
  });
});

/** A stack and a tabs navigator on the library's own options (useNavigationOptions), as every app navigator is. */
function LibraryDefaults({
  stack = {},
  tabs = {},
  largeTitleType,
}: {
  stack?: StackOptions;
  tabs?: TabsOptions;
  largeTitleType?: 'display-3';
}): React.JSX.Element {
  const nav = useNavigationOptions();
  const a = useAstryx();
  const Tabs = React.useMemo(
    () => createTabs<{Home: undefined; Me: undefined}>(),
    [],
  );
  const Stack = React.useMemo(() => createStack<{Inbox: undefined}>(), []);
  const stackDefaults =
    largeTitleType !== undefined
      ? stackOptions(a, {largeTitleType})
      : nav.stack;
  const HomeStack = React.useCallback(
    () => (
      <Stack.Navigator screenOptions={{...stackDefaults, ...stack}}>
        <Stack.Screen
          name="Inbox"
          component={() => <Text>inbox</Text>}
          options={{
            title: 'Inbox',
          }}
        />
      </Stack.Navigator>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return (
    <NavigationRoot>
      <Tabs.Navigator screenOptions={{...nav.tabs, ...tabs}}>
        <Tabs.Screen
          name="Home"
          component={HomeStack}
          options={{title: 'Home', tabBarIcon: {glyph: 'home'}}}
        />
        <Tabs.Screen
          name="Me"
          component={() => null}
          options={{title: 'Me', tabBarIcon: {glyph: 'plus'}}}
        />
      </Tabs.Navigator>
    </NavigationRoot>
  );
}

describe("the library's own options under the drawn chrome", () => {
  it("a large title in another display type (stackOptions largeTitleType) is the library's too", () => {
    mount(<LibraryDefaults largeTitleType="display-3" />);
    expect(navigationNotes()).toEqual([]);
  });

  it('an option the app sets itself still warns once', () => {
    mount(
      <LibraryDefaults
        stack={{
          headerTitleStyle: {fontWeight: '900', color: '#123456'},
          headerTransparent: false,
        }}
      />,
    );
    const notes = navigationNotes();
    expect(
      notes.filter(note => note.includes('`headerTitleStyle` is not drawn')),
    ).toHaveLength(1);
    expect(
      notes.filter(note => note.includes('`headerTransparent` is not drawn')),
    ).toHaveLength(1);
    expect(notes).toHaveLength(2);
  });
});

describe('bar colours', () => {
  it("headerShadowVisible: true draws the bar's divider (a hard edge); false keeps the soft edge", () => {
    const Stack = createStack<{A: undefined}>();
    const edges = (shadow: boolean) => {
      const tree = mount(
        <NavigationRoot>
          <Stack.Navigator>
            <Stack.Screen
              name="A"
              component={() => null}
              options={{title: 'A', headerShadowVisible: shadow}}
            />
          </Stack.Navigator>
        </NavigationRoot>,
      );
      return tree.root
        .findAll(
          node =>
            typeof node.type !== 'string' &&
            typeof node.props.scrollEdge === 'string',
        )
        .map(node => node.props.scrollEdge as string);
    };
    expect(edges(true)).toContain('hard');
    expect(edges(false)).not.toContain('hard');
    expect(navigationNotes()).toEqual([]);
  });

  it.each(['ios', 'android'] as const)(
    'tab tints colour the selected tab and the others (%s); they never warn',
    os => {
      withOS(os, () => {
        const Tabs = createTabs<{Home: undefined; Me: undefined}>();
        const tree = mount(
          <NavigationRoot>
            <Tabs.Navigator
              screenOptions={{
                tabBarActiveTintColor: '#00aa00',
                tabBarInactiveTintColor: '#aa00aa',
              }}>
              <Tabs.Screen
                name="Home"
                component={() => null}
                options={{title: 'Home', tabBarIcon: {glyph: 'home'}}}
              />
              <Tabs.Screen
                name="Me"
                component={() => null}
                options={{title: 'Me', tabBarIcon: {glyph: 'plus'}}}
              />
            </Tabs.Navigator>
          </NavigationRoot>,
        );
        expect(wordsNodes(tree, 'Home').map(colorOf)).toContain('#00aa00');
        expect(wordsNodes(tree, 'Me').map(colorOf)).toContain('#aa00aa');
        expect(navigationNotes()).toEqual([]);
      });
    },
  );
});

describe('icons given by an SF Symbol alone', () => {
  it('draw the glyph drawn for that symbol (bar items, menu rows, tabs)', () => {
    expect(
      barButtonItem(
        {id: 'close', icon: {sf: 'xmark'}, accessibilityLabel: 'Close'},
        0,
        'left',
      ),
    ).toMatchObject({icon: 'close', label: 'Close'});
    expect(
      menuRows({items: [{id: 'h', title: 'Home', icon: {sf: 'house'}}]})[0],
    ).toMatchObject({icon: 'home'});
    const state = {
      key: 't',
      type: 'tab',
      index: 0,
      routeNames: ['A'],
      routes: [{key: 'a', name: 'A'}],
      stale: false,
    } as never;
    expect(
      tabSpecs(state, {a: {options: {tabBarIcon: {sf: 'house'}}}} as never),
    ).toEqual({A: {icon: 'home'}});
    // A glyph given beside the symbol wins.
    expect(
      barButtonItem(
        {
          id: 'x',
          icon: {sf: 'xmark', glyph: 'plus'},
          accessibilityLabel: 'Add',
        },
        0,
        'left',
      ),
    ).toMatchObject({icon: 'plus'});
    expect(navigationNotes()).toEqual([]);
  });

  it('a symbol with no glyph warns once, naming it, and draws the label (a tab: the neutral glyph)', () => {
    const item = barButtonItem(
      {id: 'odd', label: 'Odd', icon: {sf: 'no.such.symbol'}},
      0,
      'right',
    );
    expect(item).toMatchObject({label: 'Odd'});
    expect((item as {icon?: string}).icon).toBeUndefined();
    barButtonItem(
      {id: 'odd', label: 'Odd', icon: {sf: 'no.such.symbol'}},
      0,
      'right',
    );
    expect(
      navigationNotes().filter(note => note.includes("{sf: 'no.such.symbol'}")),
    ).toHaveLength(1);
    const state = {
      key: 't',
      type: 'tab',
      index: 0,
      routeNames: ['A'],
      routes: [{key: 'a', name: 'A'}],
      stale: false,
    } as never;
    expect(
      tabSpecs(state, {
        a: {options: {tabBarIcon: {sf: 'other.symbol'}}},
      } as never),
    ).toEqual({A: {icon: NEUTRAL_TAB_GLYPH}});
    expect(
      navigationNotes().filter(
        note =>
          note.includes("{sf: 'other.symbol'}") && note.includes('tab bar'),
      ),
    ).toHaveLength(1);
  });
});
