// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Modal routes keep the React context above their navigator on the drawn path (no native sheet host): a stack nested
 * in another stack's modal route presents its own modal routes with the providers between the two navigators.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {themedElement} from '../../test/render';
import {NavigationRoot, createNavigationRef, createTabs} from './index';
import {createStack} from './stack/createStack';
import {resetDrawnModalRoutesForTesting} from './stack/modals';

let hosts: NavigationHostsMock;
beforeEach(() => {
  jest.useFakeTimers();
  hosts = mockNavigationHosts();
  resetDrawnModalRoutesForTesting();
});
afterEach(() => {
  hosts.restore();
  jest.useRealTimers();
});

const Ctx = React.createContext<string | null>(null);
type Inner = {Home: undefined; Sheet: undefined; Full: undefined};
type Outer = {Docs: undefined; App: undefined};
const InnerStack = createStack<Inner>();
const OuterStack = createStack<Outer>();

function Reader({name}: {name: string}) {
  return <Text testID={`${name}-ctx`}>{String(React.useContext(Ctx))}</Text>;
}
const Home = () => <Reader name="home" />;
const Sheet = () => <Reader name="sheet" />;
const Full = () => <Reader name="full" />;
const Docs = () => <Text>docs</Text>;

function App() {
  return (
    <Ctx.Provider value="inner">
      <InnerStack.Navigator render="system">
        <InnerStack.Screen name="Home" component={Home} />
        <InnerStack.Screen
          name="Sheet"
          component={Sheet}
          options={{presentation: 'formSheet'}}
        />
        <InnerStack.Screen
          name="Full"
          component={Full}
          options={{presentation: 'fullScreenModal'}}
        />
      </InnerStack.Navigator>
    </Ctx.Provider>
  );
}

it('a stack nested in a modal route presents its modal routes inside the providers above it', () => {
  const ref = createNavigationRef();
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      themedElement(
        <NavigationRoot ref={ref}>
          <OuterStack.Navigator render="system">
            <OuterStack.Screen name="Docs" component={Docs} />
            <OuterStack.Screen
              name="App"
              component={App}
              options={{presentation: 'fullScreenModal'}}
            />
          </OuterStack.Navigator>
        </NavigationRoot>,
      ),
    );
  });
  const read = (id: string) =>
    tree.root
      .findAll(
        node => node.props.testID === id && typeof node.type === 'string',
      )
      .map(node => node.props.children as string);
  const step = (name: string) =>
    act(() => {
      (ref as unknown as {navigate: (screen: string) => void}).navigate(name);
      jest.advanceTimersByTime(1000);
    });
  step('App');
  step('Sheet');
  step('Full');
  expect({
    home: read('home-ctx'),
    sheet: read('sheet-ctx'),
    full: read('full-ctx'),
  }).toEqual({home: ['inner'], sheet: ['inner'], full: ['inner']});
});

it('drawn path: resetting the root while a nested modal route and an app sheet are up unmounts them all after the exit', () => {
  const ref = createNavigationRef();
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      themedElement(
        <NavigationRoot ref={ref}>
          <OuterStack.Navigator render="system">
            <OuterStack.Screen name="Docs" component={Docs} />
            <OuterStack.Screen
              name="App"
              component={App}
              options={{presentation: 'fullScreenModal'}}
            />
          </OuterStack.Navigator>
        </NavigationRoot>,
      ),
    );
  });
  const step = (fn: () => void) =>
    act(() => {
      fn();
      jest.advanceTimersByTime(1000);
    });
  const nav = ref as unknown as {
    navigate: (screen: string) => void;
    resetRoot: (state: object) => void;
  };
  step(() => nav.navigate('App'));
  step(() => nav.navigate('Sheet'));
  const count = (id: string) =>
    tree.root.findAll(
      node => node.props.testID === id && typeof node.type === 'string',
    ).length;
  expect(count('sheet-ctx')).toBe(1);
  step(() => nav.resetRoot({index: 0, routes: [{name: 'Docs'}]}));
  expect({home: count('home-ctx'), sheet: count('sheet-ctx')}).toEqual({
    home: 0,
    sheet: 0,
  });
});

it('drawn path, iOS: a modal route opened in another stack while one is up warns once (the shared sheet window, a known gap)', () => {
  resetDrawnModalRoutesForTesting();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  type Branch = {Feed: undefined; Compose: undefined};
  const Tabs = createTabs<{Home: undefined; Search: undefined}>();
  const HomeStack = createStack<Branch>();
  const SearchStack = createStack<Branch>();
  const ref = createNavigationRef();
  const HomeBranch = () => (
    <HomeStack.Navigator render="system">
      <HomeStack.Screen name="Feed" component={Docs} />
      <HomeStack.Screen
        name="Compose"
        component={Docs}
        options={{presentation: 'formSheet'}}
      />
    </HomeStack.Navigator>
  );
  const SearchBranch = () => (
    <SearchStack.Navigator render="system">
      <SearchStack.Screen name="Feed" component={Docs} />
      <SearchStack.Screen
        name="Compose"
        component={Docs}
        options={{presentation: 'formSheet'}}
      />
    </SearchStack.Navigator>
  );
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      themedElement(
        <NavigationRoot ref={ref}>
          <Tabs.Navigator render="drawn" tabBar={() => null}>
            <Tabs.Screen name="Home" component={HomeBranch} />
            <Tabs.Screen name="Search" component={SearchBranch} />
          </Tabs.Navigator>
        </NavigationRoot>,
      ),
    );
  });
  const nav = ref as unknown as {
    navigate: (screen: string, params?: object) => void;
  };
  act(() => {
    nav.navigate('Home', {screen: 'Compose'});
    jest.advanceTimersByTime(1000);
  });
  expect(
    warn.mock.calls.filter(call =>
      String(call[0]).includes('shares that route'),
    ),
  ).toHaveLength(0);
  act(() => {
    nav.navigate('Search', {screen: 'Compose'});
    jest.advanceTimersByTime(1000);
  });
  expect(
    warn.mock.calls.filter(call =>
      String(call[0]).includes('shares that route'),
    ),
  ).toHaveLength(1);
  warn.mockRestore();
  act(() => tree.unmount());
});
