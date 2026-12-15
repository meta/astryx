// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The router state API's fixture app (routerState.test.tsx, routerStateConsumers.test.tsx): a stack holding tabs, a
 * pushed page, a form sheet and a modal, under a linking config, plus probes that read the router state through each
 * consumer surface (the root's ref, the module functions, the host bridge, `useRouterState`, the inspector).
 */
import React, {useEffect} from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  NavigationRoot,
  createNavigationRef,
  createTabs,
  useNavigation,
  useNavigationInspector,
  useRouterState,
} from '../src/navigation';
import {createStack} from '../src/navigation/stack/createStack';
import type {
  LinkingOptions,
  NavigationRef,
  NavigatorScreenParams,
  RouterStateSnapshot,
} from '../src/navigation';

export type FixtureTabs = {Feed: undefined; Activity: undefined};
export type FixtureRoot = {
  Main: NavigatorScreenParams<FixtureTabs> | undefined;
  Viewer: {id: number};
  Sheet: undefined;
  Modal: undefined;
};

export function fixtureLinking(
  overrides: Partial<LinkingOptions<FixtureRoot>> = {},
): LinkingOptions<FixtureRoot> {
  return {
    prefixes: ['astryx-fixture://'],
    config: {
      screens: {
        Main: {path: '', screens: {Feed: 'feed', Activity: 'activity'}},
        Viewer: {
          path: 'a/:id',
          parse: {id: Number},
          stringify: {id: (id: number) => String(id)},
        },
        Sheet: 'sheet',
        Modal: 'modal',
      },
    },
    getInitialURL: () => null,
    subscribe: () => () => {},
    ...overrides,
  };
}

/** Each fixture screen's navigation object as last rendered (tests call `setOptions` on it). */
export const screenNavigation: Record<
  string,
  {setOptions(options: object): void} | undefined
> = {};

function Page({name}: {name: string}) {
  screenNavigation[name] = useNavigation() as unknown as {
    setOptions(options: object): void;
  };
  return <Text>{name}</Text>;
}
const Feed = () => <Page name="Feed" />;
const Activity = () => <Page name="Activity" />;
const Viewer = () => <Page name="Viewer" />;
const Sheet = () => <Page name="Sheet" />;
const Modal = () => <Page name="Modal" />;

const Tabs = createTabs<FixtureTabs>();
const MainTabs = React.memo(function MainTabs() {
  return (
    <Tabs.Navigator render="drawn">
      <Tabs.Screen name="Feed" component={Feed} />
      <Tabs.Screen name="Activity" component={Activity} />
    </Tabs.Navigator>
  );
});
const Stack = createStack<FixtureRoot>();

export type FixtureProps = {
  navigationRef: NavigationRef<FixtureRoot>;
  linking?: LinkingOptions<FixtureRoot> | undefined;
  /** Rendered inside the root, beside the navigator (probes reading the root). */
  inside?: React.ReactNode;
};

export function FixtureApp({
  navigationRef,
  linking,
  inside,
}: FixtureProps): React.JSX.Element {
  return (
    <NavigationRoot ref={navigationRef} {...(linking ? {linking} : null)}>
      {inside}
      <Stack.Navigator>
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="Viewer" component={Viewer} />
        <Stack.Screen
          name="Sheet"
          component={Sheet}
          options={{presentation: 'formSheet'}}
        />
        <Stack.Screen
          name="Modal"
          component={Modal}
          options={{presentation: 'modal'}}
        />
      </Stack.Navigator>
    </NavigationRoot>
  );
}

const mounted: ReactTestRenderer[] = [];

/**
 * Mounts `element`. Not under StrictMode by default: a presented sheet's chrome scroll source attaches its native event
 * through findNodeHandle, which StrictMode reports (as publicContract.test.tsx notes). `strict` wraps it for tests that
 * need StrictMode's double effects (and present no sheet).
 */
export function mount(
  element: React.ReactElement,
  {strict = false}: {strict?: boolean} = {},
): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      strict ? <React.StrictMode>{element}</React.StrictMode> : element,
    );
  });
  mounted.push(tree!);
  return tree!;
}

/** Unmounts every tree `mount` created (call from afterEach). */
export function unmountAll(): void {
  for (const tree of mounted.splice(0)) {
    try {
      act(() => tree.unmount());
    } catch {
      // already unmounted by the test
    }
  }
}

/** Mounts the fixture app with linking; returns its ref. */
export function mountFixture(
  options: {
    linking?: LinkingOptions<FixtureRoot>;
    inside?: React.ReactNode;
    strict?: boolean;
  } = {},
): {
  ref: NavigationRef<FixtureRoot>;
  tree: ReactTestRenderer;
  rerender(): void;
} {
  const ref = createNavigationRef<FixtureRoot>();
  const element = (
    <FixtureApp
      navigationRef={ref}
      linking={options.linking ?? fixtureLinking()}
      inside={options.inside}
    />
  );
  const strict = options.strict ?? false;
  const tree = mount(element, {strict});
  // The same element again: a parent re-render that changes nothing the router reads.
  const rerender = () =>
    act(() =>
      tree.update(
        strict ? (
          <React.StrictMode>{React.cloneElement(element)}</React.StrictMode>
        ) : (
          React.cloneElement(element)
        ),
      ),
    );
  return {ref, tree, rerender};
}

/** A probe recording every distinct value a hook surface rendered. */
export type HookRecord = {
  values: Array<RouterStateSnapshot | undefined>;
  latest(): RouterStateSnapshot | undefined;
};

export function hookRecord(): HookRecord {
  const values: Array<RouterStateSnapshot | undefined> = [];
  return {values, latest: () => values[values.length - 1]};
}

export function RouterStateProbe({record}: {record: HookRecord}): null {
  const state = useRouterState();
  useEffect(() => {
    if (record.latest() !== state || record.values.length === 0) {
      record.values.push(state);
    }
  }, [record, state]);
  return null;
}

export function InspectorProbe({record}: {record: HookRecord}): null {
  const {routerState} = useNavigationInspector();
  useEffect(() => {
    if (record.latest() !== routerState || record.values.length === 0) {
      record.values.push(routerState);
    }
  }, [record, routerState]);
  return null;
}

/** The focused route names, root to leaf, from a snapshot. */
export function focusedNames(
  snapshot: RouterStateSnapshot | undefined,
): string[] {
  return (snapshot?.routes ?? [])
    .filter(route => route.focused)
    .map(route => route.name);
}
