// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Nested shells meet back navigation: host-level regression tests for the bug classes other routers shipped in 2026
 * (go_router's list), driven through the JS stand-in hosts with the events the native hosts send:
 *  (a) a back swipe in a stack nested in tabs pops only the inner stack, never the tabs shell or the root stack;
 *  (b) re-selecting a tab pops only that branch (natively under the system tab bar, in JavaScript under a drawn bar),
 *      honouring `tabBarRepeatedPressBehavior` and the `usePreventRemove` veto;
 *  (c) a deep link into a branch that is not selected, then back, lands where the linking config and `backBehavior`
 *      say, never in a stale branch;
 *  (d) back after switching branches follows `backBehavior` and the active branch's stack.
 * The reducer-level versions live in router/tree.test.ts; these add the host events (`onNativePop`, `onTabSelect`,
 * `onBackPrevented`) and the props the hosts act on (`canPop`, `swipeEnabled`, `backEnabled`, `popToRootEnabled`,
 * `selectedRouteKey`). Android's native hosts are pending; Android system back is covered here through the JavaScript
 * back registry only.
 */
import React from 'react';
import {BackHandler, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  mockNavigationHosts,
  mockPresentationHost,
} from '../../platform/src/testing';
import type {
  NavigationHostsMock,
  PresentationHostMock,
} from '../../platform/src/testing';
import {themedElement} from '../../test/render';
import {NativePresentationProvider} from '../platform/hosts/NativePresentationProvider';
import {
  NavigationRoot,
  createNavigationRef,
  createTabs,
  usePreventRemove,
} from './index';
import {createStack} from './stack/createStack';
import type {
  BackBehavior,
  LinkingOptions,
  NavigatorScreenParams,
  ParamListBase,
  ScreenProps,
  TabBarProps,
} from './index';
import type {StackNavigationProp} from './core/types';
import type {NavigationAction, NavigatorState, Route} from './router/types';

type HomeList = {
  Feed: {guard?: boolean} | undefined;
  Article: {id: number};
  Comments: undefined;
  Draft: undefined;
  Still: undefined;
  Compose: undefined;
};
type SearchList = {Query: undefined; Result: {q: string}; Filter: undefined};
type TabList = {
  Home: NavigatorScreenParams<HomeList> | undefined;
  Search: NavigatorScreenParams<SearchList> | undefined;
  Inbox: undefined;
};
type RootList = {
  Main: NavigatorScreenParams<TabList> | undefined;
  Viewer: {id: number};
};
type AnyNav = StackNavigationProp<ParamListBase>;
type Ref = ReturnType<typeof createNavigationRef<RootList>>;

let hosts: NavigationHostsMock;
let nav: Record<string, AnyNav> = {};
let prevented: Array<{name: string; action: NavigationAction}> = [];
let tabPresses: string[] = [];
let tabBar: TabBarProps | undefined;
let emitURL: ((url: string) => void) | undefined;
const mounted: ReactTestRenderer[] = [];
let lastTree: ReactTestRenderer | undefined;

beforeEach(() => {
  nav = {};
  prevented = [];
  tabPresses = [];
  tabBar = undefined;
  emitURL = undefined;
  hosts = mockNavigationHosts();
});
afterEach(() => {
  // Unmount every root so no navigation root stays registered for Android back across tests.
  for (const tree of mounted.splice(0)) {
    act(() => tree.unmount());
  }
  hosts.restore();
});

function screen(name: string) {
  return function ScreenComponent({navigation, route}: ScreenProps) {
    nav[name] = navigation as AnyNav;
    return <Text>{`${name}:${JSON.stringify(route.params ?? null)}`}</Text>;
  };
}

/** A screen that refuses removal while `route.params.guard` (or always, for Draft) holds; it records each refusal. */
function guarded(name: string, always: boolean) {
  return function GuardedScreen({navigation, route}: ScreenProps) {
    nav[name] = navigation as AnyNav;
    const on =
      always || (route.params as {guard?: boolean} | undefined)?.guard === true;
    usePreventRemove(on, ({data}) => {
      prevented.push({name, action: data.action});
    });
    return <Text>{`${name}:guarded`}</Text>;
  };
}

const RootStack = createStack<RootList>();
const Tabs = createTabs<TabList>();
const HomeStack = createStack<HomeList>();
const SearchStack = createStack<SearchList>();
const Feed = guarded('Feed', false);
const Article = screen('Article');
const Comments = screen('Comments');
const Draft = guarded('Draft', true);
const Still = screen('Still');
const Query = screen('Query');
const Result = screen('Result');
const Inbox = screen('Inbox');
const Viewer = screen('Viewer');
/** What a branch's own provider (around its stack) gives the screens and modal routes inside it. */
const BranchContext = React.createContext<string | null>(null);
function Filter({navigation}: ScreenProps) {
  nav.Filter = navigation as AnyNav;
  return (
    <Text testID="filter-ctx">{`Filter:${String(React.useContext(BranchContext))}`}</Text>
  );
}
function Compose({navigation}: ScreenProps) {
  nav.Compose = navigation as AnyNav;
  return (
    <Text testID="compose-ctx">{`Compose:${String(React.useContext(BranchContext))}`}</Text>
  );
}

type AppOptions = {
  render?: 'system' | 'drawn';
  backBehavior?: BackBehavior | undefined;
  initialTab?: (keyof TabList & string) | undefined;
  repeated?: 'none' | 'popToTopThenScrollToTop';
  guardRoot?: boolean;
  linking?: boolean;
  initialURL?: string;
  /** Mount without StrictMode, under the library theme (the drawn sheet a modal route falls back to needs both). */
  drawnModals?: boolean;
  /** Modal routes present through the native presentation host (its stand-in), in their presenter's tree. */
  nativeSheets?: boolean;
};

const LINKING_CONFIG: NonNullable<LinkingOptions<RootList>['config']> = {
  screens: {
    Main: {
      screens: {
        Home: {
          screens: {
            Feed: 'home',
            Article: {path: 'home/article/:id', parse: {id: Number}},
            Compose: 'home/compose',
          },
        },
        Search: {
          initialRouteName: 'Query',
          screens: {Query: 'search', Result: 'search/result/:q'},
        },
        Inbox: 'inbox',
      },
    },
    Viewer: 'viewer/:id',
  },
};

function App({options, navRef}: {options: AppOptions; navRef: Ref}) {
  const HomeBranch = React.useCallback(
    () => (
      <BranchContext.Provider value="home-branch">
        <HomeStack.Navigator>
          <HomeStack.Screen
            name="Feed"
            component={Feed}
            {...(options.guardRoot ? {initialParams: {guard: true}} : null)}
          />
          <HomeStack.Screen name="Article" component={Article} />
          <HomeStack.Screen name="Comments" component={Comments} />
          <HomeStack.Screen name="Draft" component={Draft} />
          <HomeStack.Screen
            name="Still"
            component={Still}
            options={{gestureEnabled: false}}
          />
          <HomeStack.Screen
            name="Compose"
            component={Compose}
            options={{presentation: 'formSheet'}}
          />
        </HomeStack.Navigator>
      </BranchContext.Provider>
    ),
    [options.guardRoot],
  );
  const SearchBranch = React.useCallback(
    () => (
      <BranchContext.Provider value="search-branch">
        <SearchStack.Navigator>
          <SearchStack.Screen name="Query" component={Query} />
          <SearchStack.Screen name="Result" component={Result} />
          <SearchStack.Screen
            name="Filter"
            component={Filter}
            options={{presentation: 'formSheet'}}
          />
        </SearchStack.Navigator>
      </BranchContext.Provider>
    ),
    [],
  );
  const Main = React.useCallback(
    () => (
      <Tabs.Navigator
        render={options.render ?? 'system'}
        {...(options.backBehavior !== undefined
          ? {backBehavior: options.backBehavior}
          : null)}
        {...(options.initialTab !== undefined
          ? {initialRouteName: options.initialTab}
          : null)}
        {...(options.repeated
          ? {screenOptions: {tabBarRepeatedPressBehavior: options.repeated}}
          : null)}
        tabBar={props => {
          tabBar = props;
          return null;
        }}>
        <Tabs.Screen
          name="Home"
          component={HomeBranch}
          listeners={{tabPress: () => tabPresses.push('Home')}}
        />
        <Tabs.Screen
          name="Search"
          component={SearchBranch}
          listeners={{tabPress: () => tabPresses.push('Search')}}
        />
        <Tabs.Screen
          name="Inbox"
          component={Inbox}
          listeners={{tabPress: () => tabPresses.push('Inbox')}}
        />
      </Tabs.Navigator>
    ),
    [
      HomeBranch,
      SearchBranch,
      options.render,
      options.backBehavior,
      options.initialTab,
      options.repeated,
    ],
  );
  const linking: LinkingOptions<RootList> | undefined =
    options.linking || options.initialURL !== undefined
      ? {
          prefixes: ['astryx://'],
          config: LINKING_CONFIG,
          getInitialURL: () => options.initialURL ?? null,
          subscribe: listener => {
            emitURL = listener;
            return () => {
              emitURL = undefined;
            };
          },
        }
      : undefined;
  return (
    <NavigationRoot ref={navRef} {...(linking ? {linking} : null)}>
      <RootStack.Navigator>
        <RootStack.Screen name="Main" component={Main} />
        <RootStack.Screen name="Viewer" component={Viewer} />
      </RootStack.Navigator>
    </NavigationRoot>
  );
}

function mountApp(options: AppOptions = {}): Ref {
  const navRef = createNavigationRef<RootList>();
  let tree: ReactTestRenderer | undefined;
  const app = options.nativeSheets ? (
    <NativePresentationProvider>
      <App options={options} navRef={navRef} />
    </NativePresentationProvider>
  ) : (
    <App options={options} navRef={navRef} />
  );
  act(() => {
    tree = renderer.create(
      options.drawnModals ? (
        themedElement(app)
      ) : (
        <React.StrictMode>{app}</React.StrictMode>
      ),
    );
  });
  mounted.push(tree!);
  lastTree = tree;
  return navRef;
}

const rootNode = (ref: Ref): NavigatorState => ref.getRootState()!;
const tabsNode = (ref: Ref): NavigatorState =>
  rootNode(ref).routes.find(route => route.name === 'Main')!
    .state as NavigatorState;
const tabRoute = (ref: Ref, tab: string): Route =>
  tabsNode(ref).routes.find(route => route.name === tab)!;
const tabKey = (ref: Ref, tab: string): string => tabRoute(ref, tab).key;
const branch = (ref: Ref, tab: string): NavigatorState | undefined =>
  tabRoute(ref, tab).state as NavigatorState | undefined;
const names = (ref: Ref, tab: string): string[] | undefined =>
  branch(ref, tab)?.routes.map(route => route.name);
const keys = (ref: Ref, tab: string): string[] =>
  branch(ref, tab)?.routes.map(route => route.key) ?? [];
const rootKeys = (ref: Ref): string[] =>
  rootNode(ref).routes.map(route => route.key);

/** The focused chain under the root stack: `Tab/Screen` (a stack-less tab is just its name). */
function where(ref: Ref): string {
  const out: string[] = [];
  let node: NavigatorState | undefined = tabsNode(ref);
  while (node) {
    const route: Route = node.routes[node.index]!;
    out.push(route.name);
    node = route.state as NavigatorState | undefined;
  }
  return out.join('/');
}

/** The tab the native tabs host was told to show. */
function selectedTab(ref: Ref): string | undefined {
  const selected = hosts.tabs(tabsNode(ref).key)?.selectedRouteKey;
  return tabsNode(ref).routes.find(route => route.key === selected)?.name;
}

/** Presses back until nothing handles it, recording where each press lands; the host's selection follows every step. */
function backTrail(ref: Ref, press: () => boolean): string[] {
  const trail: string[] = [];
  for (let i = 0; i < 12; i += 1) {
    let handled = false;
    act(() => {
      handled = press();
    });
    if (!handled) {
      break;
    }
    trail.push(where(ref));
    expect(selectedTab(ref)).toBe(where(ref).split('/')[0]);
  }
  return trail;
}

const jsBack = (ref: Ref) => () => {
  if (!ref.canGoBack()) {
    return false;
  }
  ref.goBack();
  return true;
};

/** Drawn tab bar press (the bar's default press: tabPress, then jump unless focused). */
function pressDrawnTab(ref: Ref, tab: string): void {
  act(() => tabBar!.navigation.pressTab(tabKey(ref, tab)));
}

describe('(a) a back swipe inside a stack nested in tabs pops only that stack', () => {
  it('the inner stack publishes its swipe; the root stack under the tabs shell and the other branches publish none', () => {
    const ref = mountApp();
    const home = () => branch(ref, 'Home')!.key;
    expect(hosts.stack(home())).toMatchObject({
      canPop: false,
      swipeEnabled: false,
      backEnabled: false,
    });
    expect(hosts.stack(rootNode(ref).key)).toMatchObject({
      canPop: false,
      swipeEnabled: false,
      backEnabled: false,
    });
    act(() => nav.Feed!.push('Article', {id: 1}));
    expect(hosts.stack(home())).toMatchObject({
      canPop: true,
      swipeEnabled: true,
      backEnabled: true,
    });
    // The root stack holds only the tabs shell: its host has nothing to pop, so no swipe can take the shell away.
    expect(hosts.stack(rootNode(ref).key)).toMatchObject({
      canPop: false,
      swipeEnabled: false,
      backEnabled: false,
    });
    // A screen without the gesture keeps its back button but turns the swipe off, in its own stack only.
    act(() => nav.Article!.push('Still'));
    expect(hosts.stack(home())).toMatchObject({
      canPop: true,
      swipeEnabled: false,
    });
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    expect(hosts.stack(branch(ref, 'Search')!.key)).toMatchObject({
      canPop: false,
      swipeEnabled: false,
    });
    expect(hosts.stack(home())).toMatchObject({canPop: true});
  });

  it('a native pop from the inner host removes exactly its screens; the tabs selection, history, root stack and other branch stay', () => {
    const ref = mountApp({backBehavior: 'history'});
    act(() => nav.Feed!.push('Article', {id: 1}));
    act(() => nav.Article!.push('Comments'));
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    act(() => nav.Query!.push('Result', {q: 'a'}));
    act(() => hosts.selectTab(tabKey(ref, 'Home')));
    const before = {
      root: rootKeys(ref),
      index: tabsNode(ref).index,
      history: tabsNode(ref).history,
      search: keys(ref, 'Search'),
    };
    const [feed, article, comments] = keys(ref, 'Home');
    // The long-press back menu pops two screens at once: one onNativePop carrying both keys.
    act(() => hosts.nativePop([article!, comments!], branch(ref, 'Home')!.key));
    expect(keys(ref, 'Home')).toEqual([feed]);
    expect(where(ref)).toBe('Home/Feed');
    expect(rootKeys(ref)).toEqual(before.root);
    expect(tabsNode(ref).index).toBe(before.index);
    expect(tabsNode(ref).history).toEqual(before.history);
    expect(keys(ref, 'Search')).toEqual(before.search);
    expect(selectedTab(ref)).toBe('Home');
  });

  it('a native pop that lands after the user switched tabs edits its own branch and keeps the new selection', () => {
    const ref = mountApp();
    act(() => nav.Feed!.push('Article', {id: 1}));
    const homeKey = branch(ref, 'Home')!.key;
    const article = keys(ref, 'Home')[1]!;
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    act(() => hosts.nativePop([article], homeKey));
    expect(names(ref, 'Home')).toEqual(['Feed']);
    expect(where(ref)).toBe('Search/Query');
    expect(selectedTab(ref)).toBe('Search');
  });

  it('a stale native pop (keys the stack no longer holds, or another branch’s) changes nothing', () => {
    const ref = mountApp();
    act(() => nav.Feed!.push('Article', {id: 1}));
    const homeKey = branch(ref, 'Home')!.key;
    const article = keys(ref, 'Home')[1]!;
    act(() => nav.Article!.goBack());
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    act(() => hosts.selectTab(tabKey(ref, 'Home')));
    act(() => nav.Feed!.push('Comments'));
    const tree = JSON.stringify(rootNode(ref));
    act(() => hosts.nativePop([article], homeKey));
    act(() => hosts.nativePop([keys(ref, 'Search')[0]!], homeKey));
    expect(JSON.stringify(rootNode(ref))).toBe(tree);
    expect(where(ref)).toBe('Home/Comments');
  });

  it('while a screen in the inner stack refuses removal, its host turns the swipe off and every back goes to the guard', () => {
    const ref = mountApp({backBehavior: 'history'});
    // History holds another tab, so a back the guard refuses could wrongly fall through to the tabs shell.
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    act(() => hosts.selectTab(tabKey(ref, 'Home')));
    act(() => nav.Feed!.push('Draft'));
    const home = branch(ref, 'Home')!.key;
    expect(hosts.stack(home)).toMatchObject({
      canPop: false,
      swipeEnabled: false,
      backEnabled: false,
    });
    const before = {
      root: rootKeys(ref),
      tabs: JSON.stringify(tabsNode(ref).history),
    };
    act(() => hosts.backPrevented(keys(ref, 'Home')[1]!, 'button', home));
    expect(prevented.map(entry => entry.name)).toEqual(['Draft']);
    act(() => ref.goBack());
    expect(prevented.map(entry => entry.name)).toEqual(['Draft', 'Draft']);
    expect(where(ref)).toBe('Home/Draft');
    expect(names(ref, 'Home')).toEqual(['Feed', 'Draft']);
    expect(rootKeys(ref)).toEqual(before.root);
    expect(JSON.stringify(tabsNode(ref).history)).toBe(before.tabs);
    expect(selectedTab(ref)).toBe('Home');
  });
});

describe('(b) re-selecting a tab pops only that branch', () => {
  it('system tab bar: the host pops natively (JavaScript never pops on its own); only that branch changes', () => {
    const ref = mountApp({render: 'system'});
    act(() => nav.Feed!.push('Article', {id: 1}));
    act(() => nav.Article!.push('Comments'));
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    act(() => nav.Query!.push('Result', {q: 'a'}));
    // A first press on Home only selects it.
    act(() => hosts.selectTab(tabKey(ref, 'Home')));
    expect(names(ref, 'Home')).toEqual(['Feed', 'Article', 'Comments']);
    const homeKey = branch(ref, 'Home')!.key;
    const searchKey = branch(ref, 'Search')!.key;
    const search = keys(ref, 'Search');
    const history = tabsNode(ref).history;
    expect(hosts.stack(homeKey)).toMatchObject({popToRootEnabled: true});
    expect(hosts.stack(searchKey)).toMatchObject({popToRootEnabled: true});
    tabPresses = [];
    act(() => hosts.selectTab(tabKey(ref, 'Home')));
    expect(tabPresses).toEqual(['Home']);
    expect(names(ref, 'Home')).toEqual(['Feed', 'Article', 'Comments']);
    // UIKit popped the re-selected tab's navigation controller to its root.
    const [, article, comments] = keys(ref, 'Home');
    act(() => hosts.nativePop([article!, comments!], homeKey));
    expect(where(ref)).toBe('Home/Feed');
    expect(keys(ref, 'Search')).toEqual(search);
    expect(tabsNode(ref).history).toEqual(history);
    expect(selectedTab(ref)).toBe('Home');
  });

  it('drawn tab bar: a re-press pops the focused branch in JavaScript; a first press never pops; other branches stay', () => {
    const ref = mountApp({render: 'drawn'});
    act(() => nav.Feed!.push('Article', {id: 1}));
    pressDrawnTab(ref, 'Search');
    act(() => nav.Query!.push('Result', {q: 'a'}));
    pressDrawnTab(ref, 'Home');
    expect(names(ref, 'Home')).toEqual(['Feed', 'Article']);
    expect(names(ref, 'Search')).toEqual(['Query', 'Result']);
    pressDrawnTab(ref, 'Home');
    expect(where(ref)).toBe('Home/Feed');
    expect(names(ref, 'Search')).toEqual(['Query', 'Result']);
  });

  it("tabBarRepeatedPressBehavior 'none': forwarded to the system host; a drawn re-press notifies but never pops", () => {
    const system = mountApp({render: 'system', repeated: 'none'});
    expect(hosts.tabScreen(tabKey(system, 'Home'))).toMatchObject({
      tabBarRepeatedPressBehavior: 'none',
    });
    act(() => mounted.pop()!.unmount());
    hosts.restore();
    hosts = mockNavigationHosts();
    const ref = mountApp({render: 'drawn', repeated: 'none'});
    act(() => nav.Feed!.push('Article', {id: 1}));
    tabPresses = [];
    pressDrawnTab(ref, 'Home');
    expect(tabPresses).toEqual(['Home']);
    expect(names(ref, 'Home')).toEqual(['Feed', 'Article']);
  });

  it('a guard in one branch vetoes only that branch’s pop-to-root; once the guard agrees, only that branch pops', () => {
    const ref = mountApp({render: 'system', backBehavior: 'history'});
    act(() => nav.Feed!.push('Draft'));
    act(() => nav.Draft!.push('Comments'));
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    act(() => nav.Query!.push('Result', {q: 'a'}));
    act(() => hosts.selectTab(tabKey(ref, 'Home')));
    const homeKey = branch(ref, 'Home')!.key;
    const searchKey = branch(ref, 'Search')!.key;
    const search = keys(ref, 'Search');
    expect(hosts.stack(homeKey)).toMatchObject({popToRootEnabled: false});
    expect(hosts.stack(searchKey)).toMatchObject({popToRootEnabled: true});
    // Re-select: the host refuses natively and reports it; the guard is asked once and nothing moves.
    act(() => hosts.selectTab(tabKey(ref, 'Home')));
    act(() => hosts.backPrevented(keys(ref, 'Home')[2]!, 'reselect', homeKey));
    expect(prevented.map(entry => entry.name)).toEqual(['Draft']);
    expect(names(ref, 'Home')).toEqual(['Feed', 'Draft', 'Comments']);
    expect(keys(ref, 'Search')).toEqual(search);
    act(() => nav.Draft!.dispatch(prevented[0]!.action as never));
    expect(where(ref)).toBe('Home/Feed');
    expect(keys(ref, 'Search')).toEqual(search);
    expect(selectedTab(ref)).toBe('Home');
  });

  it('a guard on the branch root does not block its pop-to-root (the root is never removed)', () => {
    const ref = mountApp({render: 'system', guardRoot: true});
    act(() => nav.Feed!.push('Article', {id: 1}));
    expect(hosts.stack(branch(ref, 'Home')!.key)).toMatchObject({
      popToRootEnabled: true,
      canPop: true,
    });
  });
});

describe('(c) a deep link into a branch that is not selected, then back', () => {
  it.each<[BackBehavior, (keyof TabList & string) | undefined, string[]]>([
    ['history', undefined, ['Search/Query', 'Home/Article', 'Home/Feed']],
    ['firstRoute', undefined, ['Search/Query', 'Home/Article', 'Home/Feed']],
    ['order', undefined, ['Search/Query', 'Home/Article', 'Home/Feed']],
    ['initialRoute', 'Inbox', ['Search/Query', 'Inbox']],
    ['none', undefined, ['Search/Query']],
  ])(
    'while running, backBehavior %s (initial tab %s): back goes through the linked branch, then where backBehavior says',
    (backBehavior, initialTab, trail) => {
      const ref = mountApp({backBehavior, initialTab, linking: true});
      act(() => hosts.selectTab(tabKey(ref, 'Home')));
      act(() => nav.Feed!.push('Article', {id: 1}));
      act(() => emitURL!('astryx://search/result/7'));
      expect(where(ref)).toBe('Search/Result');
      expect(ref.getCurrentRoute()!.params).toEqual({q: '7'});
      expect(names(ref, 'Search')).toEqual(['Query', 'Result']);
      expect(names(ref, 'Home')).toEqual(['Feed', 'Article']);
      expect(selectedTab(ref)).toBe('Search');
      // iOS: the user swipes back in the linked branch (a native pop), then keeps going back.
      act(() =>
        hosts.nativePop([keys(ref, 'Search')[1]!], branch(ref, 'Search')!.key),
      );
      expect(where(ref)).toBe('Search/Query');
      expect(['Search/Query', ...backTrail(ref, jsBack(ref))]).toEqual(trail);
    },
  );

  it.each<[BackBehavior, string[]]>([
    ['firstRoute', ['Search/Query', 'Home/Feed']],
    ['order', ['Search/Query', 'Home/Feed']],
    ['history', ['Search/Query']],
  ])(
    'at launch, backBehavior %s: the linked branch opens over its initial route, then back follows backBehavior',
    (backBehavior, trail) => {
      const ref = mountApp({
        backBehavior,
        initialURL: 'astryx://search/result/7',
      });
      expect(where(ref)).toBe('Search/Result');
      expect(names(ref, 'Search')).toEqual(['Query', 'Result']);
      expect(selectedTab(ref)).toBe('Search');
      expect(backTrail(ref, jsBack(ref))).toEqual(trail);
    },
  );

  it('a link into a branch that already has its own stack shows the linked screen, not the stale one', () => {
    const ref = mountApp({backBehavior: 'history', linking: true});
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    act(() => nav.Query!.push('Result', {q: 'old'}));
    act(() => hosts.selectTab(tabKey(ref, 'Home')));
    act(() => nav.Feed!.push('Article', {id: 1}));
    act(() => emitURL!('astryx://search/result/7'));
    expect(where(ref)).toBe('Search/Result');
    expect(ref.getCurrentRoute()!.params).toEqual({q: '7'});
    expect(selectedTab(ref)).toBe('Search');
    expect(names(ref, 'Home')).toEqual(['Feed', 'Article']);
    // The branch's own root stays under the linked screen; the old result is not left behind it.
    expect(names(ref, 'Search')).toEqual(['Query', 'Result']);
    expect(backTrail(ref, jsBack(ref))).toEqual([
      'Search/Query',
      'Home/Article',
      'Home/Feed',
    ]);
  });
});

describe('(d) back after switching tab branches follows backBehavior and the active branch’s stack', () => {
  /** Home: Feed > Article; Search: Query > Result; visits Home, Search, Inbox, then Search again (focused at Result). */
  function switchBranches(ref: Ref): void {
    act(() => hosts.selectTab(tabKey(ref, 'Home')));
    act(() => nav.Feed!.push('Article', {id: 1}));
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    act(() => nav.Query!.push('Result', {q: 'a'}));
    act(() => hosts.selectTab(tabKey(ref, 'Inbox')));
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    expect(where(ref)).toBe('Search/Result');
    expect(names(ref, 'Home')).toEqual(['Feed', 'Article']);
  }

  it.each<[BackBehavior, (keyof TabList & string) | undefined, string[]]>([
    [
      'history',
      undefined,
      ['Search/Query', 'Inbox', 'Home/Article', 'Home/Feed'],
    ],
    [
      'fullHistory',
      undefined,
      ['Search/Query', 'Inbox', 'Search/Query', 'Home/Article', 'Home/Feed'],
    ],
    ['firstRoute', undefined, ['Search/Query', 'Home/Article', 'Home/Feed']],
    ['order', undefined, ['Search/Query', 'Home/Article', 'Home/Feed']],
    ['initialRoute', 'Inbox', ['Search/Query', 'Inbox']],
    ['none', undefined, ['Search/Query']],
  ])(
    'JavaScript back, backBehavior %s (initial tab %s)',
    (backBehavior, initialTab, trail) => {
      const ref = mountApp({backBehavior, initialTab});
      switchBranches(ref);
      expect(backTrail(ref, jsBack(ref))).toEqual(trail);
    },
  );

  it('order: from the last tab, back walks the tabs to its left, each at its own stack (not the visit order)', () => {
    const ref = mountApp({backBehavior: 'order'});
    switchBranches(ref);
    act(() => hosts.selectTab(tabKey(ref, 'Inbox')));
    expect(backTrail(ref, jsBack(ref))).toEqual([
      'Search/Result',
      'Search/Query',
      'Home/Article',
      'Home/Feed',
    ]);
  });

  it('none: back never leaves the active branch, even after visits to others', () => {
    const ref = mountApp({backBehavior: 'none'});
    switchBranches(ref);
    act(() => hosts.selectTab(tabKey(ref, 'Home')));
    expect(backTrail(ref, jsBack(ref))).toEqual(['Home/Feed']);
    expect(names(ref, 'Search')).toEqual(['Query', 'Result']);
  });

  it('iOS: a swipe in the active branch first, then back across branches; each branch keeps its own stack', () => {
    const ref = mountApp({backBehavior: 'history'});
    switchBranches(ref);
    act(() =>
      hosts.nativePop([keys(ref, 'Search')[1]!], branch(ref, 'Search')!.key),
    );
    expect(where(ref)).toBe('Search/Query');
    // The inactive Home branch still holds Article, and its host still publishes the swipe for it.
    expect(hosts.stack(branch(ref, 'Home')!.key)).toMatchObject({canPop: true});
    expect(backTrail(ref, jsBack(ref))).toEqual([
      'Inbox',
      'Home/Article',
      'Home/Feed',
    ]);
  });

  describe('Android system back (through the JavaScript back registry; the native Android hosts are pending)', () => {
    let handlers: Array<() => boolean | null | undefined>;
    let spy: jest.SpyInstance;
    beforeEach(() => {
      handlers = [];
      spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((
        _event: string,
        handler: () => boolean | null | undefined,
      ) => {
        handlers.push(handler);
        return {remove: () => (handlers = handlers.filter(h => h !== handler))};
      }) as never);
    });
    afterEach(() => spy.mockRestore());

    it('follows the active branch, then history; at the end the system gets the press', () => {
      const ref = mountApp({backBehavior: 'history'});
      switchBranches(ref);
      const pressBack = () =>
        [...handlers].reverse().some(handler => handler() === true);
      expect(backTrail(ref, pressBack)).toEqual([
        'Search/Query',
        'Inbox',
        'Home/Article',
        'Home/Feed',
      ]);
      expect(handlers.length).toBeGreaterThan(0);
    });
  });
});

describe('(e) modal routes, options and exits inside a branch', () => {
  let presentation: PresentationHostMock;
  beforeEach(() => {
    presentation = mockPresentationHost();
  });
  afterEach(() => presentation.restore());

  const dismiss = (navigatorKey: string, routeKey: string) =>
    act(() =>
      hosts.stack(navigatorKey)!.onScreenDismissed!({
        nativeEvent: {navigatorKey, routeKey},
      } as never),
    );
  const mountedScreen = (routeKey: string) =>
    lastTree!.root.findAll(
      node =>
        node.props.testID === `astryx-stack-screen:${routeKey}` &&
        typeof node.type === 'string',
    ).length > 0;

  it('a link into another branch keeps this branch’s modal route in its own stack; back returns to it, then closes it', () => {
    const ref = mountApp({
      backBehavior: 'history',
      linking: true,
      nativeSheets: true,
    });
    act(() => nav.Feed!.navigate('Compose'));
    expect(names(ref, 'Home')).toEqual(['Feed', 'Compose']);
    expect(presentation.presented()).toHaveLength(1);
    act(() => emitURL!('astryx://search/result/7'));
    expect(where(ref)).toBe('Search/Result');
    expect(names(ref, 'Home')).toEqual(['Feed', 'Compose']);
    expect(presentation.presented()).toHaveLength(1);
    expect(backTrail(ref, jsBack(ref))).toEqual([
      'Search/Query',
      'Home/Compose',
      'Home/Feed',
    ]);
    expect(presentation.presented()).toHaveLength(0);
  });

  it('a link to a screen already in a branch’s stack goes back to it, dropping the modal route above it (no second copy over it)', () => {
    const ref = mountApp({linking: true, nativeSheets: true});
    act(() => nav.Feed!.navigate('Compose'));
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    act(() => emitURL!('astryx://home'));
    expect(where(ref)).toBe('Home/Feed');
    expect(names(ref, 'Home')).toEqual(['Feed']);
    expect(selectedTab(ref)).toBe('Home');
    expect(presentation.presented()).toHaveLength(0);
  });

  it('two screens leaving together keep their own latest options until each one’s dismissal; the tabs shell stays', () => {
    hosts.restore();
    hosts = mockNavigationHosts({autoDismiss: false});
    const ref = mountApp({render: 'drawn'});
    act(() => nav.Feed!.push('Article', {id: 1}));
    act(() => nav.Article!.setOptions({title: 'Article loaded'}));
    act(() => nav.Article!.push('Comments'));
    act(() => nav.Comments!.setOptions({title: 'Comments loaded'}));
    const homeKey = branch(ref, 'Home')!.key;
    const [, article, comments] = keys(ref, 'Home');
    const tabsBefore = JSON.stringify(tabsNode(ref).history);
    // Re-pressing the drawn tab pops the branch to its root in JavaScript: both screens leave in one change.
    pressDrawnTab(ref, 'Home');
    expect(names(ref, 'Home')).toEqual(['Feed']);
    expect(hosts.stackScreen(article!)).toMatchObject({
      active: false,
      title: 'Article loaded',
    });
    expect(hosts.stackScreen(comments!)).toMatchObject({
      active: false,
      title: 'Comments loaded',
    });
    expect(mountedScreen(article!) && mountedScreen(comments!)).toBe(true);
    // The host finishes them one at a time.
    dismiss(homeKey, comments!);
    expect(mountedScreen(comments!)).toBe(false);
    expect(mountedScreen(article!)).toBe(true);
    expect(hosts.stackScreen(article!)).toMatchObject({
      active: false,
      title: 'Article loaded',
    });
    dismiss(homeKey, article!);
    expect(mountedScreen(article!)).toBe(false);
    expect(where(ref)).toBe('Home/Feed');
    expect(JSON.stringify(tabsNode(ref).history)).toBe(tabsBefore);
  });

  it('options a screen sets while its branch is not selected reach its own host at once', () => {
    const ref = mountApp();
    act(() => nav.Feed!.push('Article', {id: 1}));
    act(() => hosts.selectTab(tabKey(ref, 'Search')));
    const article = keys(ref, 'Home')[1]!;
    act(() =>
      nav.Article!.setOptions({
        title: 'Updated in the background',
        headerShown: false,
      }),
    );
    expect(hosts.stackScreen(article)).toMatchObject({
      title: 'Updated in the background',
      headerShown: false,
    });
    expect(where(ref)).toBe('Search/Query');
  });

  it('with a native sheet host, a modal route opened in a branch renders inside that branch’s providers', () => {
    mountApp({nativeSheets: true});
    act(() => nav.Feed!.navigate('Compose'));
    expect(presentation.presented()).toHaveLength(1);
    const read = lastTree!.root
      .findAll(
        node =>
          node.props.testID === 'compose-ctx' && typeof node.type === 'string',
      )
      .map(node => node.props.children);
    expect(read).toEqual(['Compose:home-branch']);
  });

  it('without a native sheet host (the drawn sheet), a modal route opened in a branch still sees that branch’s providers', () => {
    presentation.restore();
    mountApp({drawnModals: true});
    act(() => {
      nav.Feed!.navigate('Compose');
      jest.advanceTimersByTime(1000);
    });
    const read = lastTree!.root
      .findAll(
        node =>
          node.props.testID === 'compose-ctx' && typeof node.type === 'string',
      )
      .map(node => node.props.children);
    expect(read).toEqual(['Compose:home-branch']);
  });

  function openModalsInTwoBranches(options: AppOptions): {
    compose: unknown[];
    filter: unknown[];
  } {
    const ref = mountApp({...options, linking: true});
    act(() => {
      nav.Feed!.navigate('Compose');
      jest.advanceTimersByTime(1000);
    });
    act(() => {
      emitURL!('astryx://search');
      jest.advanceTimersByTime(1000);
    });
    expect(where(ref)).toBe('Search/Query');
    act(() => {
      nav.Query!.navigate('Filter');
      jest.advanceTimersByTime(1000);
    });
    const read = (id: string) =>
      lastTree!.root
        .findAll(
          node => node.props.testID === id && typeof node.type === 'string',
        )
        .map(node => node.props.children);
    return {compose: read('compose-ctx'), filter: read('filter-ctx')};
  }

  it('native sheet host: a modal route opened in another branch while this branch’s modal is up sees its own branch’s providers', () => {
    expect(openModalsInTwoBranches({nativeSheets: true})).toEqual({
      compose: ['Compose:home-branch'],
      filter: ['Filter:search-branch'],
    });
  });

  // Known gap (drawn sheet only): the first presented drawn sheet hosts one shared window and later sheets render at
  // its place, so the second branch's modal route reads the first branch's providers. Remove `.failing` when fixed.
  it.failing(
    'drawn sheet: a modal route opened in another branch while this branch’s modal is up sees its own branch’s providers',
    () => {
      // The router's development warning for this known gap is expected here (the setup fails a test on stray warnings).
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        presentation.restore();
        expect(openModalsInTwoBranches({drawnModals: true})).toEqual({
          compose: ['Compose:home-branch'],
          filter: ['Filter:search-branch'],
        });
      } finally {
        warn.mockRestore();
      }
    },
  );

  it('drawn sheet, sibling windows: a modal route opened in another branch while this branch’s modal is up sees its own branch’s providers', () => {
    presentation.restore();
    // The native modal host's stand-in only (no native sheet host): every drawn sheet draws its own window in place.
    presentation = mockPresentationHost({kinds: [], siblingWindows: true});
    expect(openModalsInTwoBranches({drawnModals: true})).toEqual({
      compose: ['Compose:home-branch'],
      filter: ['Filter:search-branch'],
    });
  });

  it("drawn sheet, sibling windows: two branches' modal routes draw two windows; when the system takes the first away, the second stays with its own providers", () => {
    presentation.restore();
    presentation = mockPresentationHost({kinds: [], siblingWindows: true});
    expect(openModalsInTwoBranches({drawnModals: true})).toEqual({
      compose: ['Compose:home-branch'],
      filter: ['Filter:search-branch'],
    });
    expect(presentation.windows()).toHaveLength(2);
    // The system takes the first (home branch's) window away: its sheet closes and its route is removed. The stand-in
    // keeps the second window rendered (the native hand-down that re-presents it is the simulator round's).
    act(() => {
      presentation.systemDismissWindow(0);
      jest.advanceTimersByTime(1000);
    });
    const read = (id: string) =>
      lastTree!.root
        .findAll(
          node => node.props.testID === id && typeof node.type === 'string',
        )
        .map(node => node.props.children);
    expect(read('compose-ctx')).toEqual([]);
    expect(read('filter-ctx')).toEqual(['Filter:search-branch']);
    expect(presentation.windows()).toHaveLength(1);
  });
});

describe('a nested navigator under a leaving route', () => {
  type HolderList = {Start: undefined; Deeper: undefined};
  type OuterList = {
    First: undefined;
    Second: undefined;
    Holder: NavigatorScreenParams<HolderList> | undefined;
  };
  const Outer = createStack<OuterList>();
  const Inner = createStack<HolderList>();
  let mounts: Record<string, number> = {};
  function counted(name: string) {
    return function CountedScreen({navigation}: ScreenProps) {
      nav[name] = navigation as AnyNav;
      React.useEffect(() => {
        mounts[name] = (mounts[name] ?? 0) + 1;
      }, []);
      return <Text>{`${name}:shown`}</Text>;
    };
  }
  const First = counted('First');
  const Second = counted('Second');
  const Start = counted('Start');
  const Deeper = counted('Deeper');
  function Holder() {
    return (
      <Inner.Navigator>
        <Inner.Screen name="Start" component={Start} />
        <Inner.Screen name="Deeper" component={Deeper} />
      </Inner.Navigator>
    );
  }

  it('keeps its own state through the exit transition: no re-initialised initial route, no extra state change', () => {
    hosts.restore();
    hosts = mockNavigationHosts({autoDismiss: false});
    mounts = {};
    const ref = createNavigationRef<OuterList>();
    const changes: NavigatorState[] = [];
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <React.StrictMode>
          <NavigationRoot
            ref={ref}
            onStateChange={state => changes.push(state as NavigatorState)}>
            <Outer.Navigator>
              <Outer.Screen name="First" component={First} />
              <Outer.Screen name="Second" component={Second} />
              <Outer.Screen name="Holder" component={Holder} />
            </Outer.Navigator>
          </NavigationRoot>
        </React.StrictMode>,
      );
    });
    mounted.push(tree!);
    act(() => nav.First!.push('Second'));
    act(() => nav.Second!.push('Holder'));
    act(() => nav.Start!.push('Deeper'));
    const outerKey = ref.getRootState()!.key;
    const holderRoute = ref.getRootState()!.routes[2]!;
    const inner = holderRoute.state as NavigatorState;
    expect(inner.routes.map(route => route.name)).toEqual(['Start', 'Deeper']);
    const startMounts = mounts.Start;
    const innerProps = hosts.stack(inner.key);
    expect(innerProps).toBeDefined();
    changes.length = 0;
    // A JavaScript pop of the holder: it leaves the router at once but stays mounted until the host reports it gone.
    act(() =>
      ref.dispatch({type: 'POP', payload: {count: 1}, target: outerKey}),
    );
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual([
      'First',
      'Second',
    ]);
    expect(hosts.stackScreen(holderRoute.key)).toMatchObject({active: false});
    // During the exit the nested stack is the same navigator with the same screens.
    expect(hosts.stack(inner.key)).toBeDefined();
    const leaving = tree!.root.findAll(
      node => node.props.testID === `astryx-stack-screen:${holderRoute.key}`,
    )[0]!;
    const innerHosts = leaving.findAll(
      node =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('astryx-stack-host:'),
    );
    expect([...new Set(innerHosts.map(node => node.props.testID))]).toEqual([
      `astryx-stack-host:${inner.key}`,
    ]);
    expect(
      leaving.findAll(node => node.props.children === 'Deeper:shown').length,
    ).toBeGreaterThan(0);
    expect(mounts.Start).toBe(startMounts);
    expect(changes).toHaveLength(1);
    // The host finishes the pop.
    act(() =>
      hosts.stack(outerKey)!.onScreenDismissed!({
        nativeEvent: {navigatorKey: outerKey, routeKey: holderRoute.key},
      } as never),
    );
    expect(
      tree!.root.findAll(
        node => node.props.testID === `astryx-stack-screen:${holderRoute.key}`,
      ),
    ).toHaveLength(0);
    expect(changes).toHaveLength(1);
    expect(mounts.Start).toBe(startMounts);
  });
});
