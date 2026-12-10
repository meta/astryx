// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The behaviour cases' fixture app, written against the public `./navigation` API only, on the system (native) bars
 * (`render="system"`: the cases pin the native stack, tabs and Back, never the drawn fallback): a tabs root (Home and Search
 * stacks, a stack-less Inbox), the Home stack's cards, guarded screen, pager, modal kinds, opaque-bar and measuring
 * screens, and a linking config. Every screen publishes a `BehaviourProbe` (`screen-<Name>`: its route and
 * `useScreenInsets()`) and offers its actions as buttons (`go-<action>`) the host taps. Test-only (`testing/`).
 */
import React from 'react';
import {PixelRatio, SectionList, Text, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import {
  BehaviourProbe,
  isBehaviourHostURL,
  record,
  registerBehaviourNavigation,
} from '../../../platform/src/testing/behaviour/runtime';
import {
  NavigationRoot,
  ScreenScroll,
  createNavigationRef,
  createStack,
  createTabs,
  useContentWidth,
  usePreventRemove,
  useScreenInsets,
  useScreenScrollProps,
} from '../../navigation';
import type {
  LinkingOptions,
  NavigatorScreenParams,
  ScreenProps,
  StackOptions,
} from '../../navigation';
import {Pager} from '../../Pager';
import {AstryxAppRoot} from '../../platform/AppRoot';

export type HomeList = {
  Feed: undefined;
  Article: {id: string};
  Comments: undefined;
  Draft: undefined;
  PagerPage: undefined;
  FullScreen: undefined;
  PageSheet: undefined;
  FormSheet: undefined;
  FormSheetMedium: undefined;
  OpaqueBar: undefined;
};
export type SearchList = {Query: undefined; Result: {q: string}};
export type TabList = {
  Home: NavigatorScreenParams<HomeList> | undefined;
  Search: NavigatorScreenParams<SearchList> | undefined;
  Inbox: undefined;
};

/**
 * The schemes a fixture accepts. A runner delivers `openURL` as a link from outside; one whose app does not register
 * `astryx-contracts://` swaps in the app's own scheme, so the path is what a case relies on.
 */
export const CONTRACT_URL_PREFIXES: readonly string[] = [
  'astryx-contracts://',
  'astryx://',
  'astryxneutral://',
];
export const contractURL = (path: string): string =>
  `astryx-contracts://${path}`;

/** The opaque bar colour of the OpaqueBar screen (`headerStyle.backgroundColor`). */
const OPAQUE_BAR = '#F2F2F7';

function ContentWidthProbe(): React.JSX.Element {
  const width = useContentWidth();
  return <BehaviourProbe testID="content-width" value={width} />;
}

export function Button({
  id,
  title,
  onPress,
}: {
  id: string;
  title: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      testID={`go-${id}`}
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={{minHeight: 44, justifyContent: 'center', paddingHorizontal: 16}}>
      <Text>{title}</Text>
    </Pressable>
  );
}

/** A screen's probe: its route name and params, and the insets it reads. */
function ScreenProbe({
  name,
  params,
  children,
}: {
  name: string;
  params?: unknown;
  children?: React.ReactNode;
}): React.JSX.Element {
  const insets = useScreenInsets();
  const value = React.useMemo(
    () => ({
      route: name,
      params: params ?? null,
      insets: {
        top: insets.top,
        right: insets.right,
        bottom: insets.bottom,
        left: insets.left,
      },
    }),
    [name, params, insets.top, insets.right, insets.bottom, insets.left],
  );
  // The probe spans the whole screen (cases read its frame); the content sits inside the insets, as an app's does, so a
  // button is never under a translucent bar (where a tap lands on the bar, on a device).
  return (
    <BehaviourProbe testID={`screen-${name}`} value={value} style={{flex: 1}}>
      <View
        style={{
          flex: 1,
          paddingTop: insets.top,
          paddingRight: insets.right,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
        }}>
        {children}
      </View>
    </BehaviourProbe>
  );
}

type LooseNavigation = {
  push?: (name: string, params?: object) => void;
  navigate: (name: string, params?: object) => void;
  goBack: () => void;
};
/** A screen's navigation with untyped route names (the fixture's screens are shared across param lists). */
const go = (
  navigation: unknown,
): {push: (name: string, params?: object) => void; back: () => void} => {
  const nav = navigation as LooseNavigation;
  return {
    push: (name, params) =>
      nav.push ? nav.push(name, params) : nav.navigate(name, params),
    back: () => nav.goBack(),
  };
};

function Feed({navigation}: ScreenProps): React.JSX.Element {
  const nav = go(navigation);
  return (
    <ScreenProbe name="Feed">
      <Button
        id="open-article"
        title="Article"
        onPress={() => nav.push('Article', {id: '1'})}
      />
      <Button id="open-draft" title="Draft" onPress={() => nav.push('Draft')} />
      <Button
        id="open-pager"
        title="Pager"
        onPress={() => nav.push('PagerPage')}
      />
      <Button
        id="open-fullscreen"
        title="Full screen"
        onPress={() => nav.push('FullScreen')}
      />
      <Button
        id="open-pagesheet"
        title="Page sheet"
        onPress={() => nav.push('PageSheet')}
      />
      <Button
        id="open-formsheet"
        title="Form sheet"
        onPress={() => nav.push('FormSheet')}
      />
      <Button
        id="open-formsheet-medium"
        title="Medium sheet"
        onPress={() => nav.push('FormSheetMedium')}
      />
      <Button
        id="open-opaque"
        title="Opaque bar"
        onPress={() => nav.push('OpaqueBar')}
      />
      <ContentWidthProbe />
    </ScreenProbe>
  );
}

function Article({navigation, route}: ScreenProps): React.JSX.Element {
  const nav = go(navigation);
  return (
    <ScreenProbe name="Article" params={route.params}>
      <Button
        id="open-comments"
        title="Comments"
        onPress={() => nav.push('Comments')}
      />
      <Button id="pop" title="Pop" onPress={nav.back} />
    </ScreenProbe>
  );
}

function Comments(): React.JSX.Element {
  return <ScreenProbe name="Comments" />;
}

/** Refuses removal until "Release" is pressed; every refusal is recorded on `prevented` (the action's type). */
function Draft(): React.JSX.Element {
  const [isGuarded, setIsGuarded] = React.useState(true);
  usePreventRemove(isGuarded, ({data}) =>
    record('prevented', data.action.type),
  );
  return (
    <ScreenProbe name="Draft" params={{isGuarded}}>
      <Button
        id="release-guard"
        title="Release"
        onPress={() => setIsGuarded(false)}
      />
    </ScreenProbe>
  );
}

/** A three-page pager on its first page with the legacy boolean back-swipe flag (F1: page 1 hands the swipe to back). */
function PagerPage(): React.JSX.Element {
  const [page, setPage] = React.useState(1);
  return (
    <ScreenProbe name="PagerPage" params={{page}}>
      <BehaviourProbe testID="pager" value={page} style={{flex: 1}}>
        <Pager isBackSwipeAllowed label="Contract pager" onPageChange={setPage}>
          {[1, 2, 3].map(n => (
            <View key={n} style={{flex: 1}} accessibilityLabel={`Page ${n}`} />
          ))}
        </Pager>
      </BehaviourProbe>
    </ScreenProbe>
  );
}

function Presented({
  name,
  navigation,
}: {
  name: string;
  navigation: unknown;
}): React.JSX.Element {
  const nav = go(navigation);
  return (
    <ScreenProbe name={name}>
      <Button id="close" title="Close" onPress={nav.back} />
      <BehaviourProbe
        testID={`${name}-measure-target`}
        style={{marginTop: 40, marginLeft: 24, width: 120, height: 40}}
      />
    </ScreenProbe>
  );
}

const FullScreen = ({navigation}: ScreenProps): React.JSX.Element => (
  <Presented name="FullScreen" navigation={navigation} />
);
const PageSheet = ({navigation}: ScreenProps): React.JSX.Element => (
  <Presented name="PageSheet" navigation={navigation} />
);
const FormSheet = ({navigation}: ScreenProps): React.JSX.Element => (
  <Presented name="FormSheet" navigation={navigation} />
);
const FormSheetMedium = ({navigation}: ScreenProps): React.JSX.Element => (
  <Presented name="FormSheetMedium" navigation={navigation} />
);

/** Below an opaque bar: the content's first pixel (`opaque-content-top`) and a target 40 pt down (`opaque-measure-target`). */
function OpaqueBar(): React.JSX.Element {
  return (
    <ScreenProbe name="OpaqueBar">
      <BehaviourProbe
        testID="opaque-content-top"
        style={{height: 1, alignSelf: 'stretch'}}
      />
      <BehaviourProbe
        testID="opaque-measure-target"
        style={{marginTop: 40, marginLeft: 24, width: 120, height: 40}}
      />
    </ScreenProbe>
  );
}

function Query({navigation}: ScreenProps): React.JSX.Element {
  const nav = go(navigation);
  return (
    <ScreenProbe name="Query">
      <Button
        id="open-result"
        title="Result"
        onPress={() => nav.push('Result', {q: 'tap'})}
      />
    </ScreenProbe>
  );
}

function Result({route}: ScreenProps): React.JSX.Element {
  return <ScreenProbe name="Result" params={route.params} />;
}

function Inbox(): React.JSX.Element {
  return <ScreenProbe name="Inbox" />;
}

const Tabs = createTabs<TabList>();
const HomeStack = createStack<HomeList>();
const SearchStack = createStack<SearchList>();

const OPAQUE_OPTIONS: StackOptions = {
  headerStyle: {backgroundColor: OPAQUE_BAR},
  headerLargeTitleEnabled: false,
  title: 'Opaque',
};

function HomeBranch(): React.JSX.Element {
  return (
    <HomeStack.Navigator render="system">
      <HomeStack.Screen
        name="Feed"
        component={Feed}
        options={{title: 'Feed'}}
      />
      <HomeStack.Screen
        name="Article"
        component={Article}
        options={{title: 'Article'}}
      />
      <HomeStack.Screen
        name="Comments"
        component={Comments}
        options={{title: 'Comments'}}
      />
      <HomeStack.Screen
        name="Draft"
        component={Draft}
        options={{title: 'Draft'}}
      />
      <HomeStack.Screen
        name="PagerPage"
        component={PagerPage}
        options={{title: 'Pager'}}
      />
      <HomeStack.Screen
        name="FullScreen"
        component={FullScreen}
        options={{presentation: 'fullScreenModal', headerShown: false}}
      />
      <HomeStack.Screen
        name="PageSheet"
        component={PageSheet}
        options={{presentation: 'modal', headerShown: false}}
      />
      <HomeStack.Screen
        name="FormSheet"
        component={FormSheet}
        options={{presentation: 'formSheet', headerShown: false}}
      />
      <HomeStack.Screen
        name="FormSheetMedium"
        component={FormSheetMedium}
        options={{
          presentation: 'formSheet',
          headerShown: false,
          sheetAllowedDetents: [0.5, 1],
          sheetInitialDetentIndex: 0,
        }}
      />
      <HomeStack.Screen
        name="OpaqueBar"
        component={OpaqueBar}
        options={OPAQUE_OPTIONS}
      />
    </HomeStack.Navigator>
  );
}

function SearchBranch(): React.JSX.Element {
  return (
    <SearchStack.Navigator render="system">
      <SearchStack.Screen
        name="Query"
        component={Query}
        options={{title: 'Search'}}
      />
      <SearchStack.Screen
        name="Result"
        component={Result}
        options={{title: 'Result'}}
      />
    </SearchStack.Navigator>
  );
}

export const CONTRACT_LINKING_CONFIG: NonNullable<
  LinkingOptions<TabList>['config']
> = {
  screens: {
    Home: {
      screens: {
        Feed: 'home',
        // A decoding parse: a truncated escape (`%E0%A4%A`) throws, the bad-link case's input.
        Article: {
          path: 'home/article/:id',
          parse: {id: (value: string) => decodeURIComponent(value)},
        },
        Comments: 'home/comments',
      },
    },
    Search: {
      initialRouteName: 'Query',
      screens: {Query: 'search', Result: 'search/result/:q'},
    },
    Inbox: 'inbox',
  },
};

export interface ContractAppProps {
  /** The URL the app "was opened with" (the linking config's `getInitialURL`); default none. */
  readonly initialURL?: string;
}

/** The fixture app: mount it with `driver.mount(<ContractApp />)`. */
export function ContractApp({initialURL}: ContractAppProps): React.JSX.Element {
  const navRef = React.useMemo(() => createNavigationRef<TabList>(), []);
  React.useEffect(() => registerBehaviourNavigation(navRef), [navRef]);
  const linking = React.useMemo<LinkingOptions<TabList>>(
    // The Simulator runner's answers arrive as links too (`<scheme>://behaviour-host/…`): never routes.
    () => ({
      prefixes: CONTRACT_URL_PREFIXES,
      config: CONTRACT_LINKING_CONFIG,
      filter: (url: string) => !isBehaviourHostURL(url),
      ...(initialURL === undefined ? null : {getInitialURL: () => initialURL}),
    }),
    [initialURL],
  );
  // Under the app root an app mounts (its native hosts: presentation, gesture owner, menus), so modal routes take the
  // native presentation host as in an app, not the drawn fallback a bare tree gets.
  return (
    <AstryxAppRoot>
      <NavigationRoot ref={navRef} linking={linking}>
        <Tabs.Navigator render="system">
          <Tabs.Screen
            name="Home"
            component={HomeBranch}
            options={{title: 'Home', tabBarButtonTestID: 'tab-Home'}}
          />
          <Tabs.Screen
            name="Search"
            component={SearchBranch}
            options={{title: 'Search', tabBarButtonTestID: 'tab-Search'}}
          />
          <Tabs.Screen
            name="Inbox"
            component={Inbox}
            options={{title: 'Inbox', tabBarButtonTestID: 'tab-Inbox'}}
          />
        </Tabs.Navigator>
      </NavigationRoot>
    </AstryxAppRoot>
  );
}

const DrawnStack = createStack<HomeList>();

/**
 * The drawn fallback with its default chrome: one stack with no `render` prop (the router draws, and draws its default
 * header, `DrawnHeader`), Feed under a large title. Content padded by `useScreenInsets()` must sit below that header
 * (the inset includes it), so its buttons take taps. (`render="drawn"` set explicitly draws no router header.)
 */
export function DrawnApp(): React.JSX.Element {
  const navRef = React.useMemo(() => createNavigationRef<HomeList>(), []);
  React.useEffect(() => registerBehaviourNavigation(navRef), [navRef]);
  return (
    <AstryxAppRoot>
      <NavigationRoot ref={navRef}>
        <DrawnStack.Navigator>
          <DrawnStack.Screen
            name="Feed"
            component={Feed}
            options={{title: 'Feed', headerLargeTitleEnabled: true}}
          />
          <DrawnStack.Screen
            name="Article"
            component={Article}
            options={{title: 'Article'}}
          />
        </DrawnStack.Navigator>
      </NavigationRoot>
    </AstryxAppRoot>
  );
}

// ---- Large-title arrival (nav.large-title-first-arrival) -------------------------------------------------------------

export type ArrivalList = {
  Arrival: undefined;
  ArrivalList: undefined;
  Pushed: undefined;
};
export type ArrivalTabs = {
  Main: NavigatorScreenParams<ArrivalList> | undefined;
  Other: undefined;
};

/** How many rows a large-title screen holds: enough to scroll well past the large title's collapse. */
const ARRIVAL_ROWS = 40;
const ROW_HEIGHT = 56;
/** How long the late list waits before its scroll view mounts (past the screen's first appearance). */
export const LATE_LIST_MS = 400;

/** One row; the first carries a probe (`<prefix>-row-0`) the cases read the content's position from. */
function ArrivalRow({
  prefix,
  index,
  onOpen,
}: {
  prefix: string;
  index: number;
  onOpen?: () => void;
}): React.JSX.Element {
  const body = (
    <View
      style={{
        height: ROW_HEIGHT,
        justifyContent: 'center',
        paddingHorizontal: 16,
      }}>
      {index === 1 && onOpen ? (
        <Button id="open-pushed" title="Pushed" onPress={onOpen} />
      ) : (
        <Text>{`Row ${index + 1}`}</Text>
      )}
    </View>
  );
  return index === 0 ? (
    <BehaviourProbe testID={`${prefix}-row-0`}>{body}</BehaviourProbe>
  ) : (
    body
  );
}

/** A stack's first screen under a large title and the header search row: its content in a ScreenScroll (as Home). */
function Arrival({navigation}: ScreenProps): React.JSX.Element {
  const nav = go(navigation);
  return (
    <BehaviourProbe
      testID="screen-Arrival"
      value={{route: 'Arrival', fontScale: PixelRatio.getFontScale()}}
      style={{flex: 1}}>
      <ScreenScroll testID="arrival-scroll">
        {Array.from({length: ARRIVAL_ROWS}, (_, index) => (
          <ArrivalRow
            key={index}
            prefix="arrival"
            index={index}
            onOpen={() => nav.push('Pushed')}
          />
        ))}
      </ScreenScroll>
    </BehaviourProbe>
  );
}

const LIST_SECTIONS = [
  {
    title: 'Rows',
    data: Array.from({length: ARRIVAL_ROWS}, (_, index) => index),
  },
];

/**
 * The same under a virtualized SectionList whose scroll view registers late (it mounts `LATE_LIST_MS` after the screen,
 * as a list waiting for its data does), spreading the screen's scroll props (as Chat's conversation list).
 */
function ArrivalLateList(): React.JSX.Element {
  const scroll = useScreenScrollProps();
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    const timer = setTimeout(() => setReady(true), LATE_LIST_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <BehaviourProbe
      testID="screen-ArrivalList"
      value={{route: 'ArrivalList', ready}}
      style={{flex: 1}}>
      {ready ? (
        <SectionList
          testID="arrival-list"
          sections={LIST_SECTIONS}
          keyExtractor={item => String(item)}
          renderItem={({item}) => <ArrivalRow prefix="list" index={item} />}
          {...scroll}
        />
      ) : null}
    </BehaviourProbe>
  );
}

/** A pushed screen with its own large title and search row (the case that already arrived at rest). */
function Pushed(): React.JSX.Element {
  return (
    <BehaviourProbe
      testID="screen-Pushed"
      value={{route: 'Pushed'}}
      style={{flex: 1}}>
      <ScreenScroll testID="pushed-scroll">
        {Array.from({length: ARRIVAL_ROWS}, (_, index) => (
          <ArrivalRow key={index} prefix="pushed" index={index} />
        ))}
      </ScreenScroll>
    </BehaviourProbe>
  );
}

const ARRIVAL_OPTIONS: StackOptions = {
  headerLargeTitleEnabled: true,
  headerSearchBarOptions: {placeholder: 'Search', hideWhenScrolling: true},
};
const ArrivalTabsNav = createTabs<ArrivalTabs>();
const ArrivalStack = createStack<ArrivalList>();

function ArrivalBranch({
  initial,
  searchHides,
}: {
  initial: keyof ArrivalList;
  searchHides: boolean;
}): React.JSX.Element {
  const arrival = React.useMemo<StackOptions>(
    () => ({
      ...ARRIVAL_OPTIONS,
      title: 'Arrival',
      headerSearchBarOptions: {
        placeholder: 'Search',
        hideWhenScrolling: searchHides,
      },
    }),
    [searchHides],
  );
  return (
    <ArrivalStack.Navigator render="system" initialRouteName={initial}>
      <ArrivalStack.Screen
        name="Arrival"
        component={Arrival}
        options={arrival}
      />
      <ArrivalStack.Screen
        name="ArrivalList"
        component={ArrivalLateList}
        options={{...ARRIVAL_OPTIONS, title: 'List'}}
      />
      <ArrivalStack.Screen
        name="Pushed"
        component={Pushed}
        options={{...ARRIVAL_OPTIONS, title: 'Pushed'}}
      />
    </ArrivalStack.Navigator>
  );
}

export interface LargeTitleAppProps {
  /** The stack's first screen: the ScreenScroll one (default) or the late-registering SectionList. */
  readonly root?: 'scroll' | 'late-list';
  /** The Arrival screen's search row hides under the bar once the title collapsed (`hideWhenScrolling: true`; the library's default is false). */
  readonly searchHides?: boolean;
}

/**
 * Tonight's Home/Chat first frame (L1a 7307758e): a system tab bar whose first tab's stack starts on a large-title screen
 * with the header search row, on a fresh mount. Mount it with `driver.mount(<LargeTitleApp root=… />)`.
 */
export function LargeTitleApp({
  root = 'scroll',
  searchHides = true,
}: LargeTitleAppProps): React.JSX.Element {
  const navRef = React.useMemo(() => createNavigationRef<ArrivalTabs>(), []);
  React.useEffect(() => registerBehaviourNavigation(navRef), [navRef]);
  const initial: keyof ArrivalList =
    root === 'late-list' ? 'ArrivalList' : 'Arrival';
  const Main = React.useCallback(
    () => <ArrivalBranch initial={initial} searchHides={searchHides} />,
    [initial, searchHides],
  );
  return (
    <AstryxAppRoot>
      <NavigationRoot ref={navRef}>
        <ArrivalTabsNav.Navigator render="system">
          <ArrivalTabsNav.Screen
            name="Main"
            component={Main}
            options={{title: 'Main', tabBarButtonTestID: 'tab-Main'}}
          />
          <ArrivalTabsNav.Screen
            name="Other"
            component={Inbox}
            options={{title: 'Other', tabBarButtonTestID: 'tab-Other'}}
          />
        </ArrivalTabsNav.Navigator>
      </NavigationRoot>
    </AstryxAppRoot>
  );
}

// ---- Reading the fixture's state -------------------------------------------------------------------------------------

type AnyState = {
  readonly index: number;
  readonly routes: ReadonlyArray<{
    readonly name: string;
    readonly key: string;
    readonly params?: unknown;
    readonly state?: unknown;
  }>;
};

/** The tabs root state (the fixture's root navigator). */
export const tabsState = (root: unknown): AnyState => root as AnyState;

/** A tab's stack: route names, oldest first (`[]` before the tab's stack mounted). */
export function stackNames(root: unknown, tab: keyof TabList): string[] {
  const tabs = tabsState(root);
  const route = tabs.routes.find(entry => entry.name === tab);
  const branch = route?.state as AnyState | undefined;
  return branch ? branch.routes.map(entry => entry.name) : [];
}

/** A tab's stack keys, oldest first. */
export function stackKeys(root: unknown, tab: keyof TabList): string[] {
  const route = tabsState(root).routes.find(entry => entry.name === tab);
  const branch = route?.state as AnyState | undefined;
  return branch ? branch.routes.map(entry => entry.key) : [];
}

/** The selected tab's name. */
export const selectedTab = (root: unknown): string => {
  const tabs = tabsState(root);
  return tabs.routes[tabs.index]!.name;
};
