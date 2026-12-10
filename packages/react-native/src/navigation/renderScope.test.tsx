// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Re-render scope: one navigation change re-renders what it changed and nothing else.
 * - A push or pop renders the screen that appeared (none for a pop); its siblings and other tabs' screens do not render.
 * - A tab switch renders no screen.
 * - `setOptions` renders only the navigator owning the route; no screen, no other navigator.
 * - A `usePreventRemove` toggle renders no other screen and no unrelated navigator; the owning stack still publishes
 *   `canPop`.
 * - `ScreenView` with an inline `options` object re-rendering: equal values (shallow) set nothing; equal data
 *   (arrays, plain objects) renders no navigator; a new callback renders only the owning navigator.
 * - The inspector's action log re-renders the inspector, not the navigators.
 * - A guard toggled in a nested navigator still reaches the stacks above it (`popToRootEnabled`).
 * Render counts: each screen component counts its own renders; each navigator's `screenOptions` function counts calls
 * (one call per route per navigator render). Not under StrictMode (its double render would double the counts).
 */
import React, {useState} from 'react';
import {Platform, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {
  NavigationRoot,
  ScreenView,
  createNavigationRef,
  createStack,
  createTabs,
  useNavigationInspector,
  usePreventRemove,
} from './index';
import {sameOptionValue} from './core/store';
import type {
  ParamListBase,
  ScreenProps,
  StackNavigationProp,
  StackOptions,
  TabBarProps,
  TabsNavigationProp,
} from './index';

type AnyNav = StackNavigationProp<ParamListBase> &
  TabsNavigationProp<ParamListBase>;

let hosts: NavigationHostsMock;
const renders = new Map<string, number>();
const navigatorCalls = new Map<string, number>();
let nav: Record<string, AnyNav> = {};
const bump: Record<string, () => void> = {};
let setGuard: ((on: boolean) => void) | undefined;
let optionsMode: 'primitive' | 'data' | 'callback' = 'primitive';
const mounted: ReactTestRenderer[] = [];

beforeEach(() => {
  hosts = mockNavigationHosts();
  nav = {};
  setGuard = undefined;
  optionsMode = 'primitive';
  reset();
});
afterEach(() => {
  for (const tree of mounted.splice(0)) act(() => tree.unmount());
  hosts.restore();
});

function reset() {
  renders.clear();
  navigatorCalls.clear();
}

function count(map: Map<string, number>, name: string) {
  map.set(name, (map.get(name) ?? 0) + 1);
}

const rendered = (name: string) => renders.get(name) ?? 0;
const navigatorRendered = (name: string) => navigatorCalls.get(name) ?? 0;

function useCounted(name: string, navigation: ScreenProps['navigation']) {
  count(renders, name);
  nav[name] = navigation as AnyNav;
  const [, setTick] = useState(0);
  bump[name] = () => setTick(tick => tick + 1);
}

function screen(name: string) {
  return function Counted({navigation}: ScreenProps) {
    useCounted(name, navigation);
    return <Text>{name}</Text>;
  };
}

const A1 = screen('A1');
const A2 = screen('A2');
const B1 = screen('B1');
const B2 = screen('B2');

function Guarded({navigation}: ScreenProps) {
  useCounted('Guarded', navigation);
  const [on, setOn] = useState(false);
  setGuard = setOn;
  usePreventRemove(on, () => undefined);
  return <Text>Guarded</Text>;
}

const keepCallback = () => undefined;
function WithOptions({navigation}: ScreenProps) {
  useCounted('WithOptions', navigation);
  // A new object on every render, as written inline.
  const options: StackOptions =
    optionsMode === 'primitive'
      ? {
          title: 'Inline',
          headerLargeTitleEnabled: true,
          headerBackVisible: true,
        }
      : optionsMode === 'data'
        ? {
            title: 'Inline',
            headerSearchBarOptions: {
              placeholder: 'Find',
              onChangeText: keepCallback,
            },
          }
        : {
            title: 'Inline',
            headerSearchBarOptions: {
              placeholder: 'Find',
              onChangeText: () => undefined,
            },
          };
  return (
    <ScreenView options={options}>
      <Text>WithOptions</Text>
    </ScreenView>
  );
}

const counter = (name: string) => () => {
  count(navigatorCalls, name);
  return {};
};
const tabsOptions = counter('tabs');
const stackAOptions = counter('stackA');
const stackBOptions = counter('stackB');

const Tabs = createTabs();
const StackA = createStack();
const StackB = createStack();

function TabA() {
  return (
    <StackA.Navigator screenOptions={stackAOptions}>
      <StackA.Screen name="A1" component={A1} />
      <StackA.Screen name="A2" component={A2} />
      <StackA.Screen name="Guarded" component={Guarded} />
      <StackA.Screen name="WithOptions" component={WithOptions} />
    </StackA.Navigator>
  );
}

function TabB() {
  return (
    <StackB.Navigator screenOptions={stackBOptions}>
      <StackB.Screen name="B1" component={B1} />
      <StackB.Screen name="B2" component={B2} />
    </StackB.Navigator>
  );
}

function renderBar({state}: TabBarProps) {
  return <Text>{state.routes.map(route => route.name).join(' ')}</Text>;
}

let inspected: ReturnType<typeof useNavigationInspector> | undefined;
function Inspector() {
  count(renders, 'Inspector');
  inspected = useNavigationInspector();
  return null;
}

const ref = createNavigationRef();

function mount(
  render: 'drawn' | 'system',
  extra?: React.ReactNode,
): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      <NavigationRoot ref={ref}>
        <Tabs.Navigator
          render={render}
          screenOptions={tabsOptions}
          {...(render === 'drawn' ? {tabBar: renderBar} : null)}>
          <Tabs.Screen name="A" component={TabA} />
          <Tabs.Screen name="B" component={TabB} />
        </Tabs.Navigator>
        {extra}
      </NavigationRoot>,
    );
  });
  mounted.push(tree!);
  // Visit tab B so both tabs' stacks are mounted, then come back to A.
  act(() => nav.A1!.jumpTo('B'));
  act(() => nav.B1!.jumpTo('A'));
  expect(rendered('B1')).toBeGreaterThan(0);
  reset();
  return tree!;
}

function stackKey(tab: 'A' | 'B'): string {
  const tabs = ref.getRootState()!;
  const route = tabs.routes.find(r => r.name === tab)!;
  return (route.state as {key: string}).key;
}

describe.each(['drawn', 'system'] as const)(
  're-render scope (tabs render="%s")',
  render => {
    it('a push in tab A renders only the new screen: not its siblings, not tab B', () => {
      mount(render);
      act(() => nav.A1!.push('A2'));
      expect(rendered('A2')).toBeGreaterThanOrEqual(1);
      expect(rendered('A1')).toBe(0);
      expect(rendered('B1')).toBe(0);
      expect(navigatorRendered('stackB')).toBe(0);
    });

    it('a pop renders no remaining screen', () => {
      mount(render);
      act(() => nav.A1!.push('A2'));
      reset();
      act(() => nav.A2!.goBack());
      expect(rendered('A1')).toBe(0);
      expect(rendered('B1')).toBe(0);
      expect(navigatorRendered('stackB')).toBe(0);
    });

    it('a tab switch renders no screen', () => {
      mount(render);
      act(() => nav.A1!.jumpTo('B'));
      expect(rendered('A1')).toBe(0);
      expect(rendered('B1')).toBe(0);
      expect(navigatorRendered('stackA')).toBe(0);
      expect(navigatorRendered('stackB')).toBe(0);
    });
  },
);

describe('re-render scope: per-navigator changes', () => {
  it('setOptions in one screen renders only its navigator', () => {
    mount('drawn');
    act(() => nav.A1!.setOptions({title: 'Changed'}));
    expect(navigatorRendered('stackA')).toBeGreaterThan(0);
    expect(navigatorRendered('stackB')).toBe(0);
    expect(navigatorRendered('tabs')).toBe(0);
    expect(rendered('A1')).toBe(0);
    expect(rendered('B1')).toBe(0);
    expect((ref.getCurrentOptions() as {title?: string}).title).toBe('Changed');
    // The same value again renders nothing.
    reset();
    act(() => nav.A1!.setOptions({title: 'Changed'}));
    expect(navigatorRendered('stackA')).toBe(0);
  });

  it('a prevent-remove toggle renders no other screen; the stack still publishes canPop', () => {
    mount('drawn');
    act(() => nav.A1!.push('Guarded'));
    expect(hosts.stack(stackKey('A'))?.canPop).toBe(true);
    reset();
    act(() => setGuard!(true));
    expect(hosts.stack(stackKey('A'))?.canPop).toBe(false);
    expect(rendered('A1')).toBe(0);
    expect(rendered('B1')).toBe(0);
    expect(navigatorRendered('stackB')).toBe(0);
    reset();
    act(() => setGuard!(false));
    expect(hosts.stack(stackKey('A'))?.canPop).toBe(true);
    expect(rendered('A1')).toBe(0);
    expect(navigatorRendered('stackB')).toBe(0);
  });

  it('ScreenView re-rendering with equal inline options sets nothing and renders no navigator', () => {
    mount('drawn');
    act(() => nav.A1!.push('WithOptions'));
    expect((ref.getCurrentOptions() as {title?: string}).title).toBe('Inline');
    const setOptions = jest.spyOn(nav.WithOptions!, 'setOptions');
    reset();
    act(() => bump.WithOptions!());
    expect(rendered('WithOptions')).toBe(1);
    expect(setOptions).not.toHaveBeenCalled();
    expect(navigatorRendered('stackA')).toBe(0);
    expect(navigatorRendered('stackB')).toBe(0);
    expect(navigatorRendered('tabs')).toBe(0);
  });

  it('ScreenView with inline option data (a new object of equal values) renders no navigator', () => {
    optionsMode = 'data';
    mount('drawn');
    act(() => nav.A1!.push('WithOptions'));
    reset();
    act(() => bump.WithOptions!());
    expect(rendered('WithOptions')).toBe(1);
    expect(navigatorRendered('stackA')).toBe(0);
    expect(navigatorRendered('stackB')).toBe(0);
    expect(navigatorRendered('tabs')).toBe(0);
  });

  it('ScreenView with an inline callback renders only its own navigator, once, and no screen', () => {
    optionsMode = 'callback';
    mount('drawn');
    act(() => nav.A1!.push('WithOptions'));
    reset();
    act(() => bump.WithOptions!());
    expect(rendered('WithOptions')).toBe(1);
    expect(rendered('A1')).toBe(0);
    expect(rendered('B1')).toBe(0);
    expect(navigatorRendered('stackA')).toBeGreaterThan(0);
    expect(navigatorRendered('stackB')).toBe(0);
    expect(navigatorRendered('tabs')).toBe(0);
  });

  it('the inspector re-renders for its action log; the navigators do not', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    mount('drawn', <Inspector />);
    // The mount's own tab jumps were logged while the inspector was open.
    act(() => inspected!.clear());
    reset();
    act(() => ref.dispatch({type: 'NAVIGATE', payload: {name: 'Nowhere'}}));
    expect(rendered('Inspector')).toBeGreaterThan(0);
    expect(
      inspected!.actions.map(entry => [entry.action.type, entry.handled]),
    ).toEqual([['NAVIGATE', false]]);
    expect(navigatorRendered('tabs')).toBe(0);
    expect(navigatorRendered('stackA')).toBe(0);
    expect(navigatorRendered('stackB')).toBe(0);
    reset();
    act(() => inspected!.clear());
    expect(inspected!.actions).toEqual([]);
    expect(navigatorRendered('stackA')).toBe(0);
    error.mockRestore();
  });
});

describe('re-render scope: guards reach the navigators above', () => {
  it("a guard toggled in a stack nested in a stack route turns the outer stack's popToRootEnabled off and on", () => {
    const Outer = createStack();
    const Inner = createStack();
    function Nested() {
      return (
        <Inner.Navigator>
          <Inner.Screen name="Guarded" component={Guarded} />
        </Inner.Navigator>
      );
    }
    const outerRef = createNavigationRef();
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <NavigationRoot ref={outerRef}>
          <Outer.Navigator screenOptions={counter('outer')}>
            <Outer.Screen name="Home" component={A1} />
            <Outer.Screen name="Nested" component={Nested} />
          </Outer.Navigator>
        </NavigationRoot>,
      );
    });
    mounted.push(tree!);
    act(() => nav.A1!.push('Nested'));
    const outerKey = outerRef.getRootState()!.key;
    expect(hosts.stack(outerKey)?.popToRootEnabled).toBe(true);
    reset();
    act(() => setGuard!(true));
    expect(hosts.stack(outerKey)?.popToRootEnabled).toBe(false);
    expect(rendered('A1')).toBe(0);
    act(() => setGuard!(false));
    expect(hosts.stack(outerKey)?.popToRootEnabled).toBe(true);
    expect(rendered('A1')).toBe(0);
  });
});

describe('re-render scope: guards on visible and hidden screens (insertion-effect guards)', () => {
  it('a visible guard toggle updates the host’s canPop, swipeEnabled and popToRootEnabled; no other screen or navigator renders', () => {
    mount('drawn');
    act(() => nav.A1!.push('Guarded'));
    const key = stackKey('A');
    expect(hosts.stack(key)).toMatchObject({
      canPop: true,
      swipeEnabled: true,
      popToRootEnabled: true,
    });
    reset();
    act(() => setGuard!(true));
    expect(hosts.stack(key)).toMatchObject({
      canPop: false,
      swipeEnabled: false,
      popToRootEnabled: false,
    });
    expect(rendered('A1')).toBe(0);
    expect(rendered('B1')).toBe(0);
    expect(navigatorRendered('stackB')).toBe(0);
    reset();
    act(() => setGuard!(false));
    expect(hosts.stack(key)).toMatchObject({
      canPop: true,
      swipeEnabled: true,
      popToRootEnabled: true,
    });
    expect(rendered('A1')).toBe(0);
    expect(navigatorRendered('stackB')).toBe(0);
  });

  it('off iOS, a guard toggled on a hidden screen updates popToRootEnabled after its commit; swipeEnabled stays the top’s; no other navigator renders', async () => {
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'web', configurable: true});
    try {
      mount('drawn');
      act(() => nav.A1!.push('Guarded'));
      act(() => nav.Guarded!.push('A2'));
      act(() => nav.A2!.push('A1'));
      // Guarded is two below the top: hidden under Activity, its layout and passive effects paused.
      const key = stackKey('A');
      expect(hosts.stack(key)).toMatchObject({
        canPop: true,
        swipeEnabled: true,
        popToRootEnabled: true,
      });
      reset();
      await act(async () => setGuard!(true));
      await act(async () => {});
      expect(rendered('Guarded')).toBeGreaterThan(0);
      expect(hosts.stack(key)).toMatchObject({
        canPop: true,
        swipeEnabled: true,
        popToRootEnabled: false,
      });
      expect(rendered('B1')).toBe(0);
      expect(rendered('A2')).toBe(0);
      expect(navigatorRendered('stackB')).toBe(0);
      reset();
      await act(async () => setGuard!(false));
      await act(async () => {});
      expect(hosts.stack(key)).toMatchObject({
        canPop: true,
        swipeEnabled: true,
        popToRootEnabled: true,
      });
      expect(navigatorRendered('stackB')).toBe(0);
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
  });
});

describe('sameOptionValue', () => {
  it('compares data structurally and functions, elements and instances by identity', () => {
    const onPress = () => undefined;
    expect(sameOptionValue('a', 'a')).toBe(true);
    expect(sameOptionValue(Number.NaN, Number.NaN)).toBe(true);
    expect(
      sameOptionValue(
        {placeholder: 'Find', nested: {n: 1}},
        {placeholder: 'Find', nested: {n: 1}},
      ),
    ).toBe(true);
    expect(
      sameOptionValue(
        [{type: 'button', label: 'Add', onPress}],
        [{type: 'button', label: 'Add', onPress}],
      ),
    ).toBe(true);
    expect(
      sameOptionValue(
        [{label: 'Add', onPress}],
        [{label: 'Add', onPress: () => undefined}],
      ),
    ).toBe(false);
    expect(sameOptionValue({a: 1}, {a: 1, b: undefined})).toBe(false);
    expect(sameOptionValue([1, 2], [1, 2, 3])).toBe(false);
    expect(sameOptionValue([1], {0: 1})).toBe(false);
    expect(sameOptionValue(<Text>x</Text>, <Text>x</Text>)).toBe(false);
    expect(sameOptionValue(new Date(0), new Date(0))).toBe(false);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    const other: Record<string, unknown> = {};
    other.self = other;
    expect(sameOptionValue(cyclic, other)).toBe(false);
    expect(sameOptionValue(cyclic, cyclic)).toBe(true);
  });
});
