// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The showcase create templates' titles (scripts/create-templates/_shared/nav, every template's src/nav): a stack's first
 * screen (a tab's root page, the app's first page) has a large title and a screen pushed over it an inline title, from
 * the template nav's `useNavigationOptions().stack`; a screen that sets its own title style keeps it. Resolved by the
 * router of this checkout, whose navigation sources the published canary a created app installs ships unchanged. The
 * template files' own checks (current, public API only, every navigator on `nav.stack`) are in
 * generate-create-templates.test.mjs.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../platform/src/testing';
import type {NavigationHostsMock} from '../platform/src/testing';
import {themedElement} from '../test/render';
import {useAstryx} from '../src/theme/useAstryx';
import {
  NavigationRoot,
  createNavigationRef,
  createStack,
  createTabs,
  stackOptions as libraryStackOptions,
} from '../src/navigation';
import type {NavigatorRender} from '../src/navigation';
import {
  inlineTitleOptions,
  largeTitleOptions,
  titleMenuOptions,
  useNavigationOptions,
} from './create-templates/_shared/nav';

// The template nav imports the package by name, as a created app does: here, this checkout's sources (babel-jest hoists
// these above the imports).
jest.mock('@astryxdesign/react-native/navigation', () =>
  jest.requireActual('../src/navigation'),
);
jest.mock('@astryxdesign/react-native', () => jest.requireActual('../src'));

let hosts: NavigationHostsMock;
beforeEach(() => {
  hosts = mockNavigationHosts();
});
afterEach(() => {
  hosts.restore();
});

type TitleStyle = {
  title?: string | undefined;
  headerLargeTitleEnabled?: boolean | undefined;
  headerLargeTitleInRow?: boolean | undefined;
};
const titleStyle = (options: object | undefined): TitleStyle => {
  const {title, headerLargeTitleEnabled, headerLargeTitleInRow} = (options ??
    {}) as TitleStyle;
  return {title, headerLargeTitleEnabled, headerLargeTitleInRow};
};
const LARGE = (title: string): TitleStyle => ({
  title,
  headerLargeTitleEnabled: true,
  headerLargeTitleInRow: false,
});
const INLINE = (title: string): TitleStyle => ({
  title,
  headerLargeTitleEnabled: false,
  headerLargeTitleInRow: false,
});

const Page = (): React.JSX.Element => <Text>page</Text>;

type RootParams = {Tabs: undefined; Detail: undefined; Settings: undefined};
type TabParams = {HomeTab: undefined; ProfileTab: undefined};
type HomeParams = {
  Home: undefined;
  Post: undefined;
  Photos: undefined;
  Library: undefined;
};
type ProfileParams = {Profile: undefined; Followers: undefined};

/** The showcase apps' shape: a root stack over the tabs, each tab its own stack (as Social feed, Photo feed, Text feed). */
function buildApp(render: NavigatorRender | undefined) {
  const Root = createStack<RootParams>();
  const Tabs = createTabs<TabParams>();
  const HomeStack = createStack<HomeParams>();
  const ProfileStack = createStack<ProfileParams>();
  // The navigators' `render`: the system bar ('system'), or the drawn bar (left out), as APP_CHROME_RENDER gives it.
  const chrome = render === undefined ? {} : {render};
  const layouts: Record<string, object> = {};
  const record = ({
    route,
    options,
    children,
  }: {
    route: {name: string};
    options: object;
    children: React.ReactElement;
  }) => {
    layouts[route.name] = options;
    return children;
  };

  function HomeTab(): React.JSX.Element {
    const nav = useNavigationOptions();
    return (
      <HomeStack.Navigator
        {...chrome}
        screenOptions={nav.stack}
        screenLayout={record}>
        <HomeStack.Screen
          name="Home"
          component={Page}
          options={{title: 'Home'}}
        />
        <HomeStack.Screen
          name="Post"
          component={Page}
          options={{title: 'Post'}}
        />
        {/* A pushed page that asks for a large title itself keeps it. */}
        <HomeStack.Screen
          name="Photos"
          component={Page}
          options={largeTitleOptions('Photos')}
        />
        <HomeStack.Screen
          name="Library"
          component={Page}
          options={titleMenuOptions({title: 'Library', items: []})}
        />
      </HomeStack.Navigator>
    );
  }
  function ProfileTab(): React.JSX.Element {
    const nav = useNavigationOptions();
    return (
      <ProfileStack.Navigator
        {...chrome}
        screenOptions={nav.stack.with({gestureEnabled: false})}
        screenLayout={record}>
        {/* A tab root that asks for an inline title itself keeps it. */}
        <ProfileStack.Screen
          name="Profile"
          component={Page}
          options={inlineTitleOptions('Profile')}
        />
        <ProfileStack.Screen
          name="Followers"
          component={Page}
          options={{title: 'Followers'}}
        />
      </ProfileStack.Navigator>
    );
  }
  function TabsScreen(): React.JSX.Element {
    const nav = useNavigationOptions();
    return (
      <Tabs.Navigator {...chrome} screenOptions={nav.tabs}>
        <Tabs.Screen name="HomeTab" component={HomeTab} />
        <Tabs.Screen name="ProfileTab" component={ProfileTab} />
      </Tabs.Navigator>
    );
  }
  function App({
    navRef,
  }: {
    navRef: ReturnType<typeof createNavigationRef>;
  }): React.JSX.Element {
    const nav = useNavigationOptions();
    return (
      <NavigationRoot ref={navRef}>
        <Root.Navigator
          {...chrome}
          screenOptions={nav.stack}
          screenLayout={record}>
          <Root.Screen
            name="Tabs"
            component={TabsScreen}
            options={{headerShown: false}}
          />
          <Root.Screen
            name="Detail"
            component={Page}
            options={{title: 'Detail'}}
          />
          <Root.Screen
            name="Settings"
            component={Page}
            options={{title: 'Settings', presentation: 'formSheet'}}
          />
        </Root.Navigator>
      </NavigationRoot>
    );
  }
  return {App, layouts};
}

describe.each<[string, NavigatorRender | undefined]>([
  ['the system bar (iOS)', 'system'],
  ['the drawn bar (Android)', undefined],
])('template stacks under %s', (_name, render) => {
  it('tab roots have a large title; pushed screens an inline one; explicit title styles are kept', () => {
    const {App, layouts} = buildApp(render);
    const navRef = createNavigationRef();
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(themedElement(<App navRef={navRef} />));
    });
    const current = () => titleStyle(navRef.getCurrentOptions());
    const go = (name: string) =>
      act(() => (navRef.navigate as (route: string) => void)(name));

    // The first tab's root page: a large title, from the stack's options alone.
    expect(current()).toEqual(LARGE('Home'));
    // Pushed in the tab: inline.
    go('Post');
    expect(current()).toEqual(INLINE('Post'));
    // The root page under it keeps its large title.
    expect(titleStyle(layouts.Home)).toEqual(LARGE('Home'));
    // A pushed page that sets a large title itself keeps it.
    go('Photos');
    expect(current()).toEqual(LARGE('Photos'));
    if (render === 'system') {
      // A title menu (a view in the bar, which the drawn header does not draw) is inline, the menu in the bar.
      go('Library');
      expect(current()).toMatchObject(INLINE('Library'));
    }

    // The second tab: a root that sets an inline title keeps it; a page pushed there is inline; `.with` keeps both.
    go('ProfileTab');
    expect(current()).toEqual(INLINE('Profile'));
    go('Followers');
    expect(current()).toEqual(INLINE('Followers'));
    expect(navRef.getCurrentOptions()).toMatchObject({gestureEnabled: false});

    // Pushed over the tabs in the root stack, as a card and as a sheet: inline.
    go('Detail');
    expect(current()).toEqual(INLINE('Detail'));
    go('Settings');
    expect(current()).toEqual(INLINE('Settings'));
    act(() => tree!.unmount());
  });
});

it("read as a value, the template nav's stack options are the theme's (the package's stackOptions), with changes on top", () => {
  const seen: Array<{stack: object; library: object; withHidden: object}> = [];
  function Probe(): null {
    const nav = useNavigationOptions();
    const a = useAstryx();
    seen.push({
      stack: {...nav.stack},
      library: libraryStackOptions(a),
      withHidden: {...nav.stack.with({headerShown: false})},
    });
    return null;
  }
  act(() => {
    renderer.create(themedElement(<Probe />));
  });
  const {stack, library, withHidden} = seen[0]!;
  expect(stack).toEqual(library);
  expect(withHidden).toEqual({...library, headerShown: false});
});
