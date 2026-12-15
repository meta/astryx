// Copyright (c) Meta Platforms, Inc. and affiliates.
/** The router's React layer over the plain views: navigators, hooks, events, ref, prevent-remove, overlays. */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Platform, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  CommonActions,
  NavigationRoot,
  createNavigationRef,
  createTabs,
  useFocusEffect,
  useIsFocused,
  useNavigation,
  useNavigationState,
  useOverlayOwner,
  usePreventRemove,
  useRoute,
  useScrollToTop,
} from './index';
import {StackActions} from './router/actions';
import {createStack} from './stack/createStack';
import type {
  NavigatorScreenParams,
  ParamListBase,
  ScreenProps,
  TabBarProps,
  TabsNavigationProp,
} from './index';
import type {StackNavigationProp} from './core/types';

/** Screens' navigation in these tests: every action (the runtime object carries them all). */
type AnyNav = StackNavigationProp<ParamListBase> &
  TabsNavigationProp<ParamListBase>;

type Tabs = {Feed: undefined; Search: {q?: string} | undefined; Me: undefined};
type Root = {
  Main: NavigatorScreenParams<Tabs> | undefined;
  Detail: {id: number};
  Edit: undefined;
};

const log: string[] = [];
let hosts: NavigationHostsMock;
beforeEach(() => {
  log.length = 0;
  hosts = mockNavigationHosts();
});
const afterRestore: Array<() => void> = [];
afterEach(() => {
  hosts.restore();
  for (const restore of afterRestore.splice(0)) {
    restore();
  }
});

/** Whether the screen's content is mounted now (mount/unmount entries balance; StrictMode adds a pair at mount). */
function mounted(name: string): boolean {
  return (
    log.filter(entry => entry === `mount ${name}`).length >
    log.filter(entry => entry === `unmount ${name}`).length
  );
}

function focusLog(): string[] {
  return log.filter(
    entry => entry.startsWith('focus ') || entry.startsWith('blur '),
  );
}

function text(tree: ReactTestRenderer): string {
  return JSON.stringify(tree.toJSON());
}

function Label({name}: {name: string}) {
  const route = useRoute();
  const focused = useIsFocused();
  useEffect(() => {
    log.push(`mount ${name}`);
    return () => {
      log.push(`unmount ${name}`);
    };
  }, [name]);
  return (
    <Text>{`${name}${focused ? '*' : ''}:${JSON.stringify(route.params ?? null)}`}</Text>
  );
}

let nav: Record<string, AnyNav> = {};
function screen(name: string) {
  return function ScreenComponent({navigation}: ScreenProps) {
    nav[name] = navigation as AnyNav;
    useEffect(() => {
      const offFocus = navigation.addListener('focus', () =>
        log.push(`focus ${name}`),
      );
      const offBlur = navigation.addListener('blur', () =>
        log.push(`blur ${name}`),
      );
      return () => {
        offFocus();
        offBlur();
      };
    }, [navigation]);
    return <Label name={name} />;
  };
}

const FeedScreen = screen('Feed');
const SearchScreen = screen('Search');
const MeScreen = screen('Me');
const DetailScreen = screen('Detail');

function Bar({state, descriptors, navigation}: TabBarProps) {
  return (
    <View testID="bar">
      {state.routes.map(route => (
        <Text
          key={route.key}
          testID={`tab-${route.name}`}
          onPress={() => navigation.pressTab(route.key)}>
          {descriptors[route.key]?.options.tabBarLabel ?? route.name}
        </Text>
      ))}
    </View>
  );
}

/** Every tree renders under StrictMode (double render, effects mounted twice): the router must not drift. */
function renderBar(props: TabBarProps) {
  return <Bar {...props} />;
}

function render(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(<React.StrictMode>{element}</React.StrictMode>);
  });
  return tree!;
}

function flushFrames() {
  act(() => {
    jest.runOnlyPendingTimers();
  });
}

describe('stack navigator', () => {
  beforeEach(() => {
    nav = {};
  });

  it('pushes and pops screens, with focus/blur events and useIsFocused', () => {
    const Stack = createStack<Root>();
    const ref = createNavigationRef<Root>();
    const onStateChange = jest.fn();
    const onReady = jest.fn();
    const tree = render(
      <NavigationRoot ref={ref} onStateChange={onStateChange} onReady={onReady}>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={FeedScreen} />
          <Stack.Screen name="Detail" component={DetailScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    expect(text(tree)).toContain('Feed*:null');
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(onStateChange).not.toHaveBeenCalled();
    expect(ref.isReady()).toBe(true);
    expect(log).toContain('focus Feed');

    act(() => nav.Feed!.navigate('Detail', {id: 7}));
    expect(text(tree)).toContain('Detail*:{\\"id\\":7}');
    expect(text(tree)).toContain('Feed:null');
    expect(ref.getCurrentRoute()?.name).toBe('Detail');
    expect(onStateChange).toHaveBeenCalledTimes(1);
    expect(focusLog().slice(-2)).toEqual(['blur Feed', 'focus Detail']);
    expect(nav.Detail!.canGoBack()).toBe(true);
    expect(nav.Feed!.canGoBack()).toBe(false);

    act(() => nav.Detail!.goBack());
    expect(text(tree)).not.toContain('Detail');
    expect(mounted('Detail')).toBe(false);
    expect(focusLog().slice(-1)).toEqual(['focus Feed']);
    expect(ref.getRootState()?.routes.map(route => route.name)).toEqual([
      'Main',
    ]);
  });

  it('off iOS (no native stack host detaching views): hides screens two or more below the top with Activity, never the one under the top, and shows a popTo target in the same commit', () => {
    // iOS keeps covered screens rendered (hosts.test); the Activity rule is for the other platforms' stacks.
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'web', configurable: true});
    afterRestore.push(() =>
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true}),
    );
    const Stack = createStack<{
      A: undefined;
      B: undefined;
      C: undefined;
      D: undefined;
    }>();
    const ref = createNavigationRef();
    const tree = render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="A" component={screen('A')} />
          <Stack.Screen name="B" component={screen('B')} />
          <Stack.Screen name="C" component={screen('C')} />
          <Stack.Screen name="D" component={screen('D')} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.A!.push('B'));
    act(() => nav.B!.push('C'));
    // A is two below C: hidden (its effects paused); B is under the top: drawn.
    expect(text(tree)).not.toContain('"A:');
    expect(text(tree)).toContain('B:null');
    expect(mounted('A')).toBe(false);
    act(() => nav.C!.push('D'));
    expect(text(tree)).not.toContain('"B:');
    log.length = 0;
    // A multi-level pop: A is visible in the commit that removes B, C and D.
    act(() => ref.dispatch({type: 'POP_TO', payload: {name: 'A'}}));
    expect(text(tree)).toContain('A*:null');
    expect(mounted('A')).toBe(true);
  });

  it('getId reuses a route; screenOptions/options/setOptions resolve in order; screenLayout wraps every screen', () => {
    const Stack = createStack<Root>();
    const ref = createNavigationRef<Root>();
    const tree = render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator
          screenOptions={({route}) => ({
            title: `nav ${route.name}`,
            gestureEnabled: true,
          })}
          screenLayout={({children, route}) => (
            <View testID={`layout-${route.name}`}>{children}</View>
          )}>
          <Stack.Group screenOptions={{headerShown: false}}>
            <Stack.Screen
              name="Main"
              component={FeedScreen}
              options={{title: 'Feed title'}}
            />
            <Stack.Screen
              name="Detail"
              component={DetailScreen}
              getId={({params}) => String(params.id)}
              options={({route}) => ({
                title: `Detail ${(route.params as {id: number}).id}`,
              })}
            />
          </Stack.Group>
        </Stack.Navigator>
      </NavigationRoot>,
    );
    expect(ref.getCurrentOptions()).toEqual({
      title: 'Feed title',
      gestureEnabled: true,
      headerShown: false,
    });
    expect(tree.root.findByProps({testID: 'layout-Main'})).toBeTruthy();
    act(() => nav.Feed!.push('Detail', {id: 1}));
    const first = ref.getCurrentRoute()!.key;
    act(() => nav.Detail!.push('Detail', {id: 2}));
    act(() => nav.Detail!.push('Detail', {id: 1}));
    // The route with id 1 is popped back to.
    expect(
      ref
        .getRootState()!
        .routes.map(route => (route.params as {id?: number} | undefined)?.id),
    ).toEqual([undefined, 1]);
    expect(ref.getCurrentRoute()!.key).toBe(first);
    expect(ref.getCurrentOptions()).toMatchObject({title: 'Detail 1'});
    act(() => nav.Detail!.setOptions({title: 'Changed'}));
    expect(ref.getCurrentOptions()).toMatchObject({
      title: 'Changed',
      headerShown: false,
    });
    // A key set to undefined removes the override: the screen's own title shows again (not a blank title), and the
    // navigator's screenOptions value comes back from under a removed override too.
    act(() => nav.Detail!.setOptions({title: undefined}));
    expect(ref.getCurrentOptions()).toMatchObject({title: 'Detail 1'});
    act(() => nav.Detail!.setOptions({gestureEnabled: false}));
    expect(ref.getCurrentOptions()).toMatchObject({gestureEnabled: false});
    act(() => nav.Detail!.setOptions({gestureEnabled: undefined}));
    expect(ref.getCurrentOptions()).toMatchObject({
      title: 'Detail 1',
      gestureEnabled: true,
    });
  });

  it('usePreventRemove vetoes JS removals, calls back with the action, and dispatching it goes ahead', () => {
    const Stack = createStack<Root>();
    const ref = createNavigationRef<Root>();
    let prevented: {action: unknown} | undefined;
    function EditScreen({navigation}: ScreenProps) {
      nav.Edit = navigation as AnyNav;
      usePreventRemove(true, ({data}) => {
        prevented = data;
      });
      return <Text>Edit</Text>;
    }
    const tree = render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={FeedScreen} />
          <Stack.Screen name="Edit" component={EditScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.Feed!.navigate('Edit'));
    act(() => nav.Edit!.goBack());
    expect(text(tree)).toContain('Edit');
    expect(prevented).toBeDefined();
    act(() => nav.Edit!.dispatch(prevented!.action as never));
    expect(text(tree)).not.toContain('Edit');
  });

  it('beforeRemove is a notification before JS removals; native pops are never held, even while prevented', () => {
    const Stack = createStack<Root>();
    const ref = createNavigationRef<Root>();
    const removing: string[] = [];
    function Guarded({navigation}: ScreenProps) {
      nav.Detail = navigation as AnyNav;
      usePreventRemove(true, () => removing.push('prevented'));
      return <Text>guarded</Text>;
    }
    render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen
            name="Main"
            component={FeedScreen}
            listeners={{
              beforeRemove: event =>
                removing.push(`beforeRemove ${event.data.action.type}`),
            }}
          />
          <Stack.Screen name="Detail" component={Guarded} />
          <Stack.Screen
            name="Edit"
            component={DetailScreen}
            listeners={{
              beforeRemove: event =>
                removing.push(`beforeRemove ${event.data.action.type}`),
            }}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.Feed!.navigate('Edit'));
    act(() => ref.goBack());
    expect(removing).toEqual(['beforeRemove GO_BACK']);
    expect(ref.getCurrentRoute()?.name).toBe('Main');
    act(() => nav.Feed!.navigate('Detail', {id: 1}));
    act(() => nav.Detail!.goBack());
    expect(removing).toEqual(['beforeRemove GO_BACK', 'prevented']);
    expect(ref.getCurrentRoute()?.name).toBe('Detail');
    const state = ref.getRootState()!;
    act(() =>
      ref.dispatch({
        type: 'ASTRYX_NATIVE_POP',
        payload: {keys: [state.routes[1]!.key]},
        target: state.key,
      }),
    );
    expect(ref.getCurrentRoute()?.name).toBe('Main');
  });

  it('a confirmed removal goes ahead from any entry point: ref.goBack(), then dispatch(data.action)', () => {
    const Stack = createStack<Root>();
    const ref = createNavigationRef<Root>();
    let held: {action: unknown} | undefined;
    let editNav: AnyNav | undefined;
    function EditScreen({navigation}: ScreenProps) {
      editNav = navigation as AnyNav;
      usePreventRemove(true, ({data}) => {
        held = data;
      });
      return <Text>Edit</Text>;
    }
    render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={FeedScreen} />
          <Stack.Screen name="Edit" component={EditScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.Feed!.navigate('Edit'));
    act(() => ref.goBack());
    expect(ref.getCurrentRoute()!.name).toBe('Edit');
    expect(held).toBeDefined();
    act(() => editNav!.dispatch(held!.action as never));
    expect(ref.getCurrentRoute()!.name).toBe('Main');
  });

  it('off iOS, a guard on a screen hidden under Activity still holds; several guards on one screen', () => {
    // On iOS covered screens stay rendered (their guards follow them as usual); this is the hidden path.
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'web', configurable: true});
    afterRestore.push(() =>
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true}),
    );
    const Stack = createStack<{
      A: undefined;
      B: undefined;
      C: undefined;
      D: undefined;
    }>();
    const ref = createNavigationRef();
    let asked = 0;
    function Guarded({navigation}: ScreenProps) {
      nav.B = navigation as AnyNav;
      usePreventRemove(true, () => {
        asked += 1;
      });
      usePreventRemove(false, () => {});
      return <Text>guarded</Text>;
    }
    render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="A" component={screen('A')} />
          <Stack.Screen name="B" component={Guarded} />
          <Stack.Screen name="C" component={screen('C')} />
          <Stack.Screen name="D" component={screen('D')} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.A!.push('B'));
    act(() => nav.B!.push('C'));
    act(() => nav.C!.push('D'));
    // B is two below D: hidden, its effects paused — its guard must stay.
    act(() => ref.dispatch({type: 'POP_TO_TOP'}));
    expect(asked).toBe(1);
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual([
      'A',
      'B',
      'C',
      'D',
    ]);
  });

  describe('off iOS, a hidden screen’s guard follows its latest commit (its layout and passive effects are paused)', () => {
    type Four = {A: undefined; B: undefined; C: undefined; D: undefined};
    type FourRef = ReturnType<typeof createNavigationRef<Four>>;
    let asked: string[];
    let renders: string[];
    let initialOwn: boolean;
    let initialChild: boolean;
    let setOwn: (on: boolean) => void;
    let setChild: (shown: boolean) => void;
    beforeEach(() => {
      asked = [];
      renders = [];
      initialOwn = true;
      initialChild = false;
      const os = Platform.OS;
      Object.defineProperty(Platform, 'OS', {value: 'web', configurable: true});
      afterRestore.push(() =>
        Object.defineProperty(Platform, 'OS', {value: os, configurable: true}),
      );
    });

    function ChildGuard() {
      usePreventRemove(true, () => asked.push('child'));
      return <Text>child guard</Text>;
    }
    function Guarded({navigation}: ScreenProps) {
      nav.B = navigation as AnyNav;
      const [own, ownSetter] = useState(initialOwn);
      const [child, childSetter] = useState(initialChild);
      setOwn = ownSetter;
      setChild = childSetter;
      renders.push(
        `own ${own ? 'on' : 'off'}, child ${child ? 'shown' : 'gone'}`,
      );
      usePreventRemove(own, () => asked.push('own'));
      return (
        <View>
          <Text>guarded</Text>
          {child ? <ChildGuard /> : null}
        </View>
      );
    }
    function four(Stack: ReturnType<typeof createStack<Four>>) {
      return (
        <Stack.Navigator>
          <Stack.Screen name="A" component={screen('A')} />
          <Stack.Screen name="B" component={Guarded} />
          <Stack.Screen name="C" component={screen('C')} />
          <Stack.Screen name="D" component={screen('D')} />
        </Stack.Navigator>
      );
    }
    /** Pushes B, C and D: B is two below the top, hidden under Activity. */
    function cover(tree: ReactTestRenderer) {
      act(() => nav.A!.push('B'));
      act(() => nav.B!.push('C'));
      act(() => nav.C!.push('D'));
      expect(text(tree)).not.toContain('guarded');
    }
    function mountCovered(): {ref: FourRef; tree: ReactTestRenderer} {
      const ref = createNavigationRef<Four>();
      const tree = render(
        <NavigationRoot ref={ref}>{four(createStack<Four>())}</NavigationRoot>,
      );
      cover(tree);
      return {ref, tree};
    }
    /**
     * Changes B's state while it is hidden: it renders (offscreen) and commits with its layout and passive effects still
     * paused. Async: the stack hears of a guard change from a hidden screen after the commit (a microtask).
     */
    async function whileHidden(
      tree: ReactTestRenderer,
      change: () => void,
      rendered: string,
    ) {
      renders.length = 0;
      await act(async () => change());
      await act(async () => {});
      expect(renders).toContain(rendered);
      expect(text(tree)).not.toContain('guarded');
    }
    const names = (ref: FourRef) =>
      ref.getRootState()!.routes.map(route => route.name);

    it.each([
      ['a pop to the root', StackActions.popToTop(), ['A']],
      [
        'a reset (a link that replaces the stack)',
        CommonActions.reset({index: 0, routes: [{name: 'C'}]}),
        ['C'],
      ],
      ['a multi-level back', StackActions.pop(3), ['A']],
    ])(
      'turned off while hidden: %s goes through with no prompt',
      async (_label, action, after) => {
        const {ref, tree} = mountCovered();
        await whileHidden(tree, () => setOwn(false), 'own off, child gone');
        act(() => ref.dispatch(action as never));
        expect(asked).toEqual([]);
        expect(names(ref)).toEqual(after);
      },
    );

    it('unmounted while hidden: its guard goes with it', async () => {
      initialOwn = false;
      initialChild = true;
      const {ref, tree} = mountCovered();
      await whileHidden(tree, () => setChild(false), 'own off, child gone');
      act(() => ref.dispatch(StackActions.popToTop() as never));
      expect(asked).toEqual([]);
      expect(names(ref)).toEqual(['A']);
    });

    it('still on while hidden (or turned off and on again): it holds, and still holds once shown', async () => {
      const {ref, tree} = mountCovered();
      act(() => ref.dispatch(StackActions.popToTop() as never));
      expect(asked).toEqual(['own']);
      expect(names(ref)).toEqual(['A', 'B', 'C', 'D']);
      await whileHidden(tree, () => setOwn(false), 'own off, child gone');
      await whileHidden(tree, () => setOwn(true), 'own on, child gone');
      act(() => ref.dispatch(StackActions.popToTop() as never));
      expect(asked).toEqual(['own', 'own']);
      expect(names(ref)).toEqual(['A', 'B', 'C', 'D']);
      // D and C go (unguarded); B is shown again, on top, and still holds its own back.
      act(() => nav.D!.goBack());
      act(() => nav.C!.goBack());
      expect(text(tree)).toContain('guarded');
      expect(hosts.stack(ref.getRootState()!.key)).toMatchObject({
        canPop: false,
      });
      act(() => nav.B!.goBack());
      expect(asked).toEqual(['own', 'own', 'own']);
      expect(names(ref)).toEqual(['A', 'B']);
    });

    it('turned off while hidden, then shown: stays off (the back swipe is back); turned on there, it holds again', async () => {
      const {ref, tree} = mountCovered();
      await whileHidden(tree, () => setOwn(false), 'own off, child gone');
      act(() => nav.D!.goBack());
      act(() => nav.C!.goBack());
      expect(text(tree)).toContain('guarded');
      expect(hosts.stack(ref.getRootState()!.key)).toMatchObject({
        canPop: true,
      });
      act(() => setOwn(true));
      expect(hosts.stack(ref.getRootState()!.key)).toMatchObject({
        canPop: false,
      });
      act(() => nav.B!.goBack());
      expect(asked).toEqual(['own']);
      expect(names(ref)).toEqual(['A', 'B']);
      act(() => setOwn(false));
      expect(hosts.stack(ref.getRootState()!.key)).toMatchObject({
        canPop: true,
      });
      act(() => nav.B!.goBack());
      expect(asked).toEqual(['own']);
      expect(names(ref)).toEqual(['A']);
    });

    it('turned on while hidden: the stack stops publishing popToRootEnabled at once, and a refused re-select asks it', async () => {
      initialOwn = false;
      const {ref, tree} = mountCovered();
      const stackKey = ref.getRootState()!.key;
      expect(hosts.stack(stackKey)).toMatchObject({popToRootEnabled: true});
      await whileHidden(tree, () => setOwn(true), 'own on, child gone');
      // A native re-select pop to the root would go past the guard; the host reports the re-select instead.
      expect(hosts.stack(stackKey)).toMatchObject({popToRootEnabled: false});
      act(() =>
        hosts.backPrevented(
          ref.getRootState()!.routes[3]!.key,
          'reselect',
          stackKey,
        ),
      );
      expect(asked).toEqual(['own']);
      expect(names(ref)).toEqual(['A', 'B', 'C', 'D']);
      await whileHidden(tree, () => setOwn(false), 'own off, child gone');
      expect(hosts.stack(stackKey)).toMatchObject({popToRootEnabled: true});
    });

    it('a drawn tab re-selected pops its stack to the root past a guard turned off while hidden', async () => {
      const ref = createNavigationRef();
      const Tabs = createTabs<{Home: undefined; Other: undefined}>();
      const Stack = createStack<Four>();
      function HomeStack() {
        return four(Stack);
      }
      const tree = render(
        <NavigationRoot ref={ref}>
          <Tabs.Navigator render="drawn" tabBar={renderBar}>
            <Tabs.Screen name="Home" component={HomeStack} />
            <Tabs.Screen name="Other" component={screen('Other')} />
          </Tabs.Navigator>
        </NavigationRoot>,
      );
      cover(tree);
      await whileHidden(tree, () => setOwn(false), 'own off, child gone');
      act(() => tree.root.findByProps({testID: 'tab-Home'}).props.onPress());
      flushFrames();
      expect(asked).toEqual([]);
      expect(ref.getCurrentRoute()?.name).toBe('A');
    });
  });

  it('a route back under the same key while its screen is still mounted (a reset during the exit animation) keeps its guard', async () => {
    // The host keeps a leaving screen mounted until it reports it dismissed.
    hosts.restore();
    hosts = mockNavigationHosts({autoDismiss: false});
    const Stack = createStack<{A: undefined; B: undefined}>();
    const ref = createNavigationRef();
    let asked = 0;
    let held: {action: unknown} | undefined;
    function Guarded({navigation}: ScreenProps) {
      nav.B = navigation as AnyNav;
      usePreventRemove(true, ({data}) => {
        asked += 1;
        held = data;
      });
      return <Text>guarded</Text>;
    }
    const tree = render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="A" component={screen('A')} />
          <Stack.Screen name="B" component={Guarded} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.A!.push('B'));
    const keys = ref.getRootState()!.routes.map(route => route.key);
    act(() => nav.B!.goBack());
    expect(asked).toBe(1);
    act(() => nav.B!.dispatch(held!.action as never));
    // B left the state (its guards were dropped) but is still mounted, leaving.
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual(['A']);
    expect(text(tree)).toContain('guarded');
    // Async: the re-added guard reaches the stack (canPop) after the commit (a microtask), as from a hidden screen.
    await act(async () =>
      ref.dispatch(
        CommonActions.reset({
          index: 1,
          routes: [
            {key: keys[0]!, name: 'A'},
            {key: keys[1]!, name: 'B'},
          ],
        }) as never,
      ),
    );
    await act(async () => {});
    expect(ref.getRootState()!.routes.map(route => route.key)).toEqual(keys);
    expect(hosts.stack(ref.getRootState()!.key)).toMatchObject({canPop: false});
    act(() => ref.goBack());
    expect(asked).toBe(2);
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual([
      'A',
      'B',
    ]);
  });

  it('reports actions no navigator handles (a development error)', () => {
    const Stack = createStack<Root>();
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={FeedScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.Feed!.navigate('Nowhere' as never));
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('"Nowhere" was not handled'),
    );
    error.mockRestore();
  });

  it('warns in development when params are not JSON-safe', () => {
    const Stack = createStack<{
      Main: undefined;
      Detail: {onDone: () => void};
    }>();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={FeedScreen} />
          <Stack.Screen name="Detail" component={DetailScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.Feed!.navigate('Detail', {onDone: () => {}}));
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('"Detail" are not JSON-safe at params.onDone'),
    );
    warn.mockRestore();
  });

  it('starts from partial initialState and resetRoot replaces the tree', () => {
    const Stack = createStack<Root>();
    const ref = createNavigationRef<Root>();
    const tree = render(
      <NavigationRoot
        ref={ref}
        initialState={{
          routes: [{name: 'Main'}, {name: 'Detail', params: {id: 3}}],
        }}>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={FeedScreen} />
          <Stack.Screen name="Detail" component={DetailScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    expect(text(tree)).toContain('Detail*:{\\"id\\":3}');
    expect(ref.getRootState()!.stale).toBe(false);
    act(() => ref.resetRoot({routes: [{name: 'Detail', params: {id: 9}}]}));
    expect(text(tree)).toContain('Detail*:{\\"id\\":9}');
    expect(text(tree)).not.toContain('Feed');
    act(() => ref.resetRoot());
    expect(ref.getCurrentRoute()?.name).toBe('Main');
  });

  it('dismisses overlays owned by a page when the page leaves', () => {
    const Stack = createStack<Root>();
    const dismiss = jest.fn();
    function Owner({navigation}: ScreenProps) {
      nav.Detail = navigation as AnyNav;
      const owner = useOverlayOwner();
      useEffect(() => owner.attach(dismiss), [owner]);
      return <Text>owner</Text>;
    }
    render(
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={FeedScreen} />
          <Stack.Screen name="Detail" component={Owner} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.Feed!.navigate('Detail', {id: 1}));
    expect(dismiss).not.toHaveBeenCalled();
    act(() => nav.Detail!.replace('Main'));
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it('useFocusEffect runs while focused and useNavigationState selects from the navigator', () => {
    const Stack = createStack<Root>();
    const states: number[] = [];
    function Focused({navigation}: ScreenProps) {
      nav.Feed = navigation as AnyNav;
      const count = useNavigationState(state => state.routes.length);
      states.push(count);
      useFocusEffect(
        useCallback(() => {
          log.push('effect');
          return () => log.push('cleanup');
        }, []),
      );
      return <Text>{`count ${count}`}</Text>;
    }
    const tree = render(
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={Focused} />
          <Stack.Screen name="Detail" component={DetailScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    // Running effects = effects minus cleanups (StrictMode runs a mount effect twice, cleaning up in between).
    const running = () =>
      log.filter(entry => entry === 'effect').length -
      log.filter(entry => entry === 'cleanup').length;
    expect(running()).toBe(1);
    act(() => nav.Feed!.navigate('Detail', {id: 1}));
    expect(text(tree)).toContain('count 2');
    expect(running()).toBe(0);
    act(() => nav.Detail!.goBack());
    expect(running()).toBe(1);
    expect(states[states.length - 1]).toBe(1);
  });
});

describe('tabs navigator', () => {
  beforeEach(() => {
    nav = {};
  });

  function app(
    ref: ReturnType<typeof createNavigationRef<Root>>,
    options: {lazyMe?: boolean} = {},
  ) {
    const Stack = createStack<Root>();
    const Tabs = createTabs<Tabs>();
    const Inner = createStack<{SearchHome: undefined; Result: undefined}>();
    function SearchStack() {
      return (
        <Inner.Navigator>
          <Inner.Screen name="SearchHome" component={SearchScreen} />
          <Inner.Screen name="Result" component={screen('Result')} />
        </Inner.Navigator>
      );
    }
    function Main() {
      return (
        <Tabs.Navigator
          render="drawn"
          backBehavior="history"
          tabBar={renderBar}>
          <Tabs.Screen
            name="Feed"
            component={FeedScreen}
            options={{tabBarLabel: 'Home'}}
          />
          <Tabs.Screen name="Search" component={SearchStack} />
          <Tabs.Screen
            name="Me"
            component={MeScreen}
            options={{lazy: options.lazyMe ?? true}}
          />
        </Tabs.Navigator>
      );
    }
    return (
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={Main} />
          <Stack.Screen name="Detail" component={DetailScreen} />
        </Stack.Navigator>
      </NavigationRoot>
    );
  }

  it('renders only visited tabs, keeps visited ones mounted and visible to layout, and switches on tab press', () => {
    const ref = createNavigationRef<Root>();
    const tree = render(app(ref));
    expect(text(tree)).toContain('Feed*');
    expect(text(tree)).not.toMatch(/Search\*?:/);
    expect(text(tree)).not.toMatch(/Me\*?:/);
    act(() => tree.root.findByProps({testID: 'tab-Search'}).props.onPress());
    expect(text(tree)).toContain('Search*');
    // Feed stays mounted (not hidden by Activity) though unfocused.
    expect(text(tree)).toContain('Feed:null');
    expect(mounted('Feed')).toBe(true);
    expect(ref.getCurrentRoute()?.name).toBe('SearchHome');
    expect(tree.root.findByProps({testID: 'tab-Feed'}).props.children).toBe(
      'Home',
    );
  });

  it('lazy: false renders a tab before it is visited', () => {
    const ref = createNavigationRef<Root>();
    const tree = render(app(ref, {lazyMe: false}));
    expect(text(tree)).toContain('Me:null');
  });

  it('re-selecting a tab pops only its stack; back follows history across branches', () => {
    const ref = createNavigationRef<Root>();
    const tree = render(app(ref));
    act(() => tree.root.findByProps({testID: 'tab-Search'}).props.onPress());
    act(() => nav.Search!.navigate('Result'));
    expect(ref.getCurrentRoute()?.name).toBe('Result');
    act(() => tree.root.findByProps({testID: 'tab-Feed'}).props.onPress());
    act(() => tree.root.findByProps({testID: 'tab-Search'}).props.onPress());
    expect(ref.getCurrentRoute()?.name).toBe('Result');
    // Pressing the selected tab again pops the search stack to its root.
    act(() => tree.root.findByProps({testID: 'tab-Search'}).props.onPress());
    flushFrames();
    expect(ref.getCurrentRoute()?.name).toBe('SearchHome');
    // Back: history goes to Feed (the previous visit).
    act(() => ref.goBack());
    expect(ref.getCurrentRoute()?.name).toBe('Feed');
    expect(ref.canGoBack()).toBe(false);
  });

  it('navigates into a nested tab screen by name path from the root', () => {
    const ref = createNavigationRef<Root>();
    render(app(ref));
    act(() => ref.navigate('Main', {screen: 'Search', params: {q: 'x'}}));
    expect(ref.getCurrentRoute()?.name).toBe('SearchHome');
    act(() => ref.navigate('Detail', {id: 2}));
    expect(ref.getCurrentRoute()?.name).toBe('Detail');
    act(() => ref.goBack());
    expect(ref.getCurrentRoute()?.name).toBe('SearchHome');
  });

  it('tabPress is a notification; tabBarSelectionEnabled: false keeps a tab from being selected', () => {
    const ref = createNavigationRef<Root>();
    const Tabs = createTabs<Tabs>();
    const Stack = createStack<Root>();
    function Main() {
      return (
        <Tabs.Navigator render="drawn" tabBar={renderBar}>
          <Tabs.Screen name="Feed" component={FeedScreen} />
          <Tabs.Screen
            name="Search"
            component={SearchScreen}
            options={{tabBarSelectionEnabled: false}}
            listeners={{tabPress: () => log.push('press Search')}}
          />
          <Tabs.Screen name="Me" component={MeScreen} />
        </Tabs.Navigator>
      );
    }
    const tree = render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={Main} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => tree.root.findByProps({testID: 'tab-Search'}).props.onPress());
    expect(ref.getCurrentRoute()?.name).toBe('Feed');
    expect(log).toContain('press Search');
    act(() => tree.root.findByProps({testID: 'tab-Me'}).props.onPress());
    expect(ref.getCurrentRoute()?.name).toBe('Me');
  });

  it('useScrollToTop scrolls the root screen of the selected tab on re-press', () => {
    const ref = createNavigationRef<Root>();
    const Tabs = createTabs<Tabs>();
    const Stack = createStack<Root>();
    const scrollTo = jest.fn();
    function Scrolling({navigation}: ScreenProps) {
      nav.Feed = navigation as AnyNav;
      const scroller = useRef({scrollTo});
      useScrollToTop(scroller);
      return <Text>scroll</Text>;
    }
    function Main() {
      return (
        <Tabs.Navigator render="drawn" tabBar={renderBar}>
          <Tabs.Screen name="Feed" component={Scrolling} />
          <Tabs.Screen name="Search" component={SearchScreen} />
          <Tabs.Screen name="Me" component={MeScreen} />
        </Tabs.Navigator>
      );
    }
    const tree = render(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={Main} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => tree.root.findByProps({testID: 'tab-Feed'}).props.onPress());
    flushFrames();
    expect(scrollTo).toHaveBeenCalledWith({x: 0, y: 0, animated: true});
  });

  it('a NavigationRoot nested in a screen is isolated from the outer one', () => {
    const outerRef = createNavigationRef<Root>();
    const innerRef = createNavigationRef<{
      Inner: undefined;
      InnerDetail: undefined;
    }>();
    const Outer = createStack<Root>();
    const Inner = createStack<{Inner: undefined; InnerDetail: undefined}>();
    let innerNavigation: ReturnType<typeof useNavigation> | undefined;
    function InnerScreen() {
      innerNavigation = useNavigation();
      return <Text>inner</Text>;
    }
    function Embedded() {
      return (
        <NavigationRoot ref={innerRef}>
          <Inner.Navigator>
            <Inner.Screen name="Inner" component={InnerScreen} />
            <Inner.Screen
              name="InnerDetail"
              component={screen('InnerDetail')}
            />
          </Inner.Navigator>
        </NavigationRoot>
      );
    }
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <NavigationRoot ref={outerRef}>
        <Outer.Navigator>
          <Outer.Screen name="Main" component={Embedded} />
          <Outer.Screen name="Detail" component={DetailScreen} />
        </Outer.Navigator>
      </NavigationRoot>,
    );
    // The inner root's tree is its own (not nested in the outer route), and outer names are unknown inside.
    expect(innerRef.getRootState()!.routes.map(route => route.name)).toEqual([
      'Inner',
    ]);
    expect(outerRef.getRootState()!.routes[0]!.state).toBeUndefined();
    expect(innerNavigation!.getParent()).toBeUndefined();
    act(() => innerNavigation!.navigate('Detail' as never));
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('"Detail" was not handled'),
    );
    expect(outerRef.getCurrentRoute()?.name).toBe('Main');
    act(() => innerNavigation!.navigate('InnerDetail'));
    expect(innerRef.getCurrentRoute()?.name).toBe('InnerDetail');
    expect(outerRef.getCurrentRoute()?.name).toBe('Main');
    error.mockRestore();
  });

  it('useNavigation outside screens acts on the focused navigator', () => {
    const ref = createNavigationRef<Root>();
    let outside: ReturnType<typeof useNavigation> | undefined;
    function Outside() {
      outside = useNavigation();
      return null;
    }
    const Stack = createStack<Root>();
    render(
      <NavigationRoot ref={ref}>
        <Outside />
        <Stack.Navigator>
          <Stack.Screen name="Main" component={FeedScreen} />
          <Stack.Screen name="Detail" component={DetailScreen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => outside!.navigate('Detail', {id: 4}));
    expect(ref.getCurrentRoute()?.name).toBe('Detail');
    act(() => outside!.dispatch(CommonActions.goBack()));
    expect(ref.getCurrentRoute()?.name).toBe('Main');
  });
});
