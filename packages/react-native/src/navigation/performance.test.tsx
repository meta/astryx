// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The router's performance marks (core/performance): `astryx.screen.first-content`, `astryx.navigation.push` and
 * `astryx.navigation.pop` over the mocked native hosts and a fake `performance`.
 */
import React from 'react';
import {Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {
  AstryxPerformance,
  resetPerformanceMarks,
} from '../platform/performance/marks';
import type {AstryxPerformanceEntry} from '../platform/performance/marks';
import {
  NavigationRoot,
  createNavigationRef,
  createTabs,
  useNavigation,
} from './index';
import {createStack} from './stack/createStack';
import type {ParamListBase, TabsNavigationProp} from './index';
import type {StackNavigationProp} from './core/types';
import {stackTopChange} from './core/performance';
import type {NavigatorState} from './router/types';

type AnyNav = StackNavigationProp<ParamListBase> &
  TabsNavigationProp<ParamListBase>;

const globals = globalThis as {performance?: unknown};
const originalPerformance = globals.performance;
let clock = 1000;
const calls: Array<{method: string; name: string}> = [];
const tick = (ms: number) => (clock += ms);

let hosts: NavigationHostsMock;
let nav: Record<string, AnyNav> = {};
beforeEach(() => {
  resetPerformanceMarks();
  clock = 1000;
  calls.length = 0;
  nav = {};
  globals.performance = {
    now: () => clock,
    mark: (name: string) => calls.push({method: 'mark', name}),
    measure: (name: string) => calls.push({method: 'measure', name}),
  };
  hosts = mockNavigationHosts();
});
afterEach(() => {
  hosts.restore();
  resetPerformanceMarks();
  globals.performance = originalPerformance;
});

function screen(name: string) {
  return function ScreenComponent() {
    nav[name] = useNavigation() as AnyNav;
    return <Text>{name}</Text>;
  };
}
const HomeScreen = screen('Home');
const DetailScreen = screen('Detail');
const EditScreen = screen('Edit');
const FeedScreen = screen('Feed');
const MeScreen = screen('Me');

function render(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(<React.StrictMode>{element}</React.StrictMode>);
  });
  return tree!;
}

/** The content container of a stack screen (the View with the first-content layout handler). */
function contentOf(
  tree: ReactTestRenderer,
  routeKey: string,
): ReactTestInstance | undefined {
  const screenView = tree.root.findByProps({
    testID: `astryx-stack-screen:${routeKey}`,
  });
  return screenView.findAll(
    node => node.type === View && typeof node.props.onLayout === 'function',
  )[0];
}
function layout(node: ReactTestInstance | undefined) {
  act(() =>
    node?.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 800}},
    }),
  );
}
const measures = (): AstryxPerformanceEntry[] =>
  AstryxPerformance.getEntries().filter(entry => entry.entryType === 'measure');
const marks = (): AstryxPerformanceEntry[] =>
  AstryxPerformance.getEntries().filter(entry => entry.entryType === 'mark');
const routeKeyOf = (
  ref: ReturnType<typeof createNavigationRef>,
  name: string,
) => {
  const state = ref.getRootState()!;
  return state.routes.find(route => route.name === name)!.key;
};

describe('router performance marks', () => {
  it('records nothing while off: the layout handler only notes the screen, no marks', () => {
    const Stack = createStack();
    const ref = createNavigationRef();
    const tree = render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Detail" component={DetailScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    layout(contentOf(tree, routeKeyOf(ref, 'Home')));
    act(() => nav.Home!.navigate('Detail'));
    layout(contentOf(tree, routeKeyOf(ref, 'Detail')));
    act(() => hosts.didShow(routeKeyOf(ref, 'Detail')));
    expect(calls).toEqual([]);
    expect(AstryxPerformance.getEntries()).toEqual([]);
  });

  it('measures initial screens from the root render, pushes to transitionEnd and pops to the revealed screen', () => {
    AstryxPerformance.start();
    const Stack = createStack();
    const ref = createNavigationRef();
    const tree = render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Detail" component={DetailScreen} />
          <Stack.Screen name="Edit" component={EditScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    const home = routeKeyOf(ref, 'Home');
    // The initial route: no action, so no start mark; the measure runs from the root's first render.
    expect(marks()).toEqual([]);
    tick(40);
    layout(contentOf(tree, home));
    expect(measures()).toEqual([
      {
        name: 'astryx.screen.first-content',
        entryType: 'measure',
        startTime: 1000,
        duration: 40,
        detail: {
          route: 'Home',
          key: home,
          navigator: 'stack',
          action: 'initial',
        },
      },
    ]);
    // A second layout of the same screen is not a first content.
    layout(contentOf(tree, home));
    expect(measures()).toHaveLength(1);

    // Push: the action marks first-content and push; the content layout ends the first, onDidShow the second.
    tick(60);
    act(() => nav.Home!.navigate('Detail', {id: 7}));
    const detail = routeKeyOf(ref, 'Detail');
    expect(
      marks().map(mark => [mark.name, mark.startTime, mark.detail]),
    ).toEqual([
      [
        'astryx.screen.first-content',
        1100,
        {
          route: 'Detail',
          key: detail,
          navigator: 'stack',
          action: 'NAVIGATE',
          phase: 'start',
        },
      ],
      [
        'astryx.navigation.push',
        1100,
        {route: 'Detail', key: detail, action: 'NAVIGATE', phase: 'start'},
      ],
    ]);
    tick(30);
    layout(contentOf(tree, detail));
    tick(300);
    act(() => hosts.didShow(detail));
    expect(measures().slice(1)).toEqual([
      {
        name: 'astryx.screen.first-content',
        entryType: 'measure',
        startTime: 1100,
        duration: 30,
        detail: {
          route: 'Detail',
          key: detail,
          navigator: 'stack',
          action: 'NAVIGATE',
        },
      },
      {
        name: 'astryx.navigation.push',
        entryType: 'measure',
        startTime: 1100,
        duration: 330,
        detail: {route: 'Detail', key: detail, action: 'NAVIGATE'},
      },
    ]);
    // onDidShow again (a re-appear) measures nothing more.
    act(() => hosts.didShow(detail));
    expect(measures()).toHaveLength(3);

    // Pop: measured to the revealed screen's onDidShow; Home's first content is not measured again.
    tick(10);
    act(() => nav.Detail!.goBack());
    expect(
      marks()
        .slice(-1)
        .map(mark => [mark.name, mark.detail]),
    ).toEqual([
      [
        'astryx.navigation.pop',
        {route: 'Home', key: home, action: 'GO_BACK', phase: 'start'},
      ],
    ]);
    tick(250);
    act(() => hosts.didShow(home));
    expect(measures().slice(-1)).toEqual([
      {
        name: 'astryx.navigation.pop',
        entryType: 'measure',
        startTime: 1440,
        duration: 250,
        detail: {route: 'Home', key: home, action: 'GO_BACK'},
      },
    ]);
    expect(
      measures().filter(entry => entry.name === 'astryx.screen.first-content'),
    ).toHaveLength(2);
    // Every entry went to the standard API too.
    expect(
      calls.filter(call => call.method === 'measure').map(call => call.name),
    ).toEqual([
      'astryx.screen.first-content',
      'astryx.screen.first-content',
      'astryx.navigation.push',
      'astryx.navigation.pop',
    ]);
  });

  it('a later action on the same stack supersedes a pending transition; a native pop is not measured', () => {
    AstryxPerformance.start();
    const Stack = createStack();
    const ref = createNavigationRef();
    render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Detail" component={DetailScreen} />
          <Stack.Screen name="Edit" component={EditScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.Home!.navigate('Detail'));
    const detail = routeKeyOf(ref, 'Detail');
    act(() => nav.Detail!.navigate('Edit'));
    const edit = routeKeyOf(ref, 'Edit');
    // Detail's push was superseded: its late onDidShow measures nothing.
    act(() => hosts.didShow(detail));
    expect(
      measures().filter(entry => entry.name === 'astryx.navigation.push'),
    ).toEqual([]);
    act(() => hosts.didShow(edit));
    expect(
      measures()
        .filter(entry => entry.name === 'astryx.navigation.push')
        .map(entry => entry.detail.route),
    ).toEqual(['Edit']);
    // UIKit popped Edit and Detail (swipe / back button): the transition is over; only the first-content marks remain pending.
    act(() => hosts.nativePop([edit, detail]));
    expect(ref.getCurrentRoute()?.name).toBe('Home');
    expect(
      marks().filter(mark => mark.name === 'astryx.navigation.pop'),
    ).toEqual([]);
    act(() => hosts.didShow(routeKeyOf(ref, 'Home')));
    expect(
      measures().filter(entry => entry.name === 'astryx.navigation.pop'),
    ).toEqual([]);
  });

  it('a tab switch is not a push; a lazily shown tab screen measures its first content from the switch', () => {
    AstryxPerformance.start();
    const Tabs = createTabs();
    const ref = createNavigationRef();
    const tree = render(
      <NavigationRoot ref={ref}>
        <Tabs.Navigator render="drawn">
          <Tabs.Screen name="Feed" component={FeedScreen} />
          <Tabs.Screen name="Me" component={MeScreen} />
        </Tabs.Navigator>
      </NavigationRoot>,
    );
    // The drawn tabs view's per-tab content View (it carries the accessibility hiding and, while measuring, onLayout).
    const tabContent = (name: string) =>
      tree.root
        .findAll(
          node =>
            node.type === View &&
            typeof node.props.onLayout === 'function' &&
            node.props.accessibilityElementsHidden !== undefined,
        )
        .find(node =>
          node.findAllByType(Text).some(text => text.props.children === name),
        );
    tick(20);
    layout(tabContent('Feed'));
    expect(measures()).toEqual([
      expect.objectContaining({
        name: 'astryx.screen.first-content',
        startTime: 1000,
        duration: 20,
        detail: expect.objectContaining({
          route: 'Feed',
          navigator: 'tabs',
          action: 'initial',
        }),
      }),
    ]);
    tick(100);
    act(() => nav.Feed!.navigate('Me'));
    expect(marks().map(mark => mark.name)).toEqual([
      'astryx.screen.first-content',
    ]);
    tick(35);
    layout(tabContent('Me'));
    expect(measures().slice(-1)).toEqual([
      expect.objectContaining({
        name: 'astryx.screen.first-content',
        startTime: 1120,
        duration: 35,
        detail: expect.objectContaining({
          route: 'Me',
          navigator: 'tabs',
          action: 'NAVIGATE',
        }),
      }),
    ]);
    expect(
      marks().filter(mark => mark.name.startsWith('astryx.navigation')),
    ).toEqual([]);
  });

  it('recording that starts later leaves what already laid out unmeasured, and measures what mounts next', () => {
    const Stack = createStack();
    const ref = createNavigationRef();
    const tree = render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Detail" component={DetailScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    const home = routeKeyOf(ref, 'Home');
    // Home laid out before anything recorded.
    layout(contentOf(tree, home));
    act(() => {
      AstryxPerformance.start();
    });
    // Home's later layout change (a rotation) is not a first content.
    layout(contentOf(tree, home));
    expect(measures()).toEqual([]);
    act(() => nav.Home!.navigate('Detail'));
    const detail = routeKeyOf(ref, 'Detail');
    layout(contentOf(tree, detail));
    expect(measures().map(entry => [entry.name, entry.detail.route])).toEqual([
      ['astryx.screen.first-content', 'Detail'],
    ]);
  });

  it('stackTopChange: the deepest changed stack; new tops are pushes, earlier ones pops; a new stack is neither', () => {
    const route = (name: string, state?: NavigatorState) => ({
      key: `${name}-k`,
      name,
      ...(state ? {state} : null),
    });
    const stack = (
      key: string,
      names: string[],
      index = names.length - 1,
    ): NavigatorState => ({
      key,
      type: 'stack',
      index,
      routeNames: names,
      routes: names.map(name => route(name)),
      stale: false,
    });
    const a = stack('s', ['Home']);
    const b = stack('s', ['Home', 'Detail']);
    expect(stackTopChange(a, b)).toEqual({
      navigatorKey: 's',
      top: route('Detail'),
      kind: 'push',
    });
    expect(stackTopChange(b, a)).toEqual({
      navigatorKey: 's',
      top: route('Home'),
      kind: 'pop',
    });
    expect(stackTopChange(a, a)).toBeUndefined();
    const tabs = (inner: NavigatorState, index: number): NavigatorState => ({
      key: 't',
      type: 'tabs',
      index,
      routeNames: ['Feed', 'Me'],
      routes: [route('Feed', inner), route('Me')],
      stale: false,
    });
    // A nested stack's push wins over the unchanged tabs; switching tabs changes no stack top.
    expect(stackTopChange(tabs(a, 0), tabs(b, 0))).toEqual({
      navigatorKey: 's',
      top: route('Detail'),
      kind: 'push',
    });
    expect(stackTopChange(tabs(a, 0), tabs(a, 1))).toBeUndefined();
    // A stack entering the tree (no previous node) is not a push.
    const fresh: NavigatorState = {
      key: 't',
      type: 'tabs',
      index: 0,
      routeNames: ['Feed', 'Me'],
      routes: [route('Feed'), route('Me')],
      stale: false,
    };
    expect(stackTopChange(fresh, tabs(a, 0))).toBeUndefined();
  });
});
