// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Type-level checks of the router's public types (compiled by the library's typecheck, never run): ParamList-typed
 * navigation, nested screen params, named screen-prop helpers, per-navigator event maps, and events that cannot be
 * vetoed.
 */
import {createNavigationRef} from './core/navigationRef';
import {createStack} from './stack/createStack';
import {createTabs} from './tabs/createTabs';
import type {
  CompositeScreenProps,
  NavigationProp,
  NavigatorScreenParams,
  TabScreenProps,
  TabsNavigationProp,
} from './index';
import type {StackNavigationProp, StackScreenProps} from './core/types';

type Tabs = {Feed: undefined; Search: {q: string}};
type Root = {
  Main: NavigatorScreenParams<Tabs> | undefined;
  Viewer: {id: string};
  Settings: undefined;
};

declare const navigation: StackNavigationProp<Root>;
declare const common: NavigationProp<Root>;
declare const tabsNavigation: TabsNavigationProp<Tabs>;
// prettier-ignore
// @ts-expect-error push is a stack action
common.push('Settings');
// prettier-ignore
// @ts-expect-error jumpTo is a tabs action
navigation.jumpTo('Settings');
tabsNavigation.jumpTo('Search', {q: 'x'});
// prettier-ignore
// @ts-expect-error push is not a tabs action
tabsNavigation.push('Feed');

navigation.navigate('Settings');
navigation.navigate('Viewer', {id: 'a'});
navigation.navigate('Main', {screen: 'Search', params: {q: 'x'}});
navigation.navigate('Main', {screen: 'Feed'});
navigation.push('Viewer', {id: 'b'});
navigation.popTo('Settings');
// prettier-ignore
// @ts-expect-error Viewer requires params
navigation.navigate('Viewer');
// prettier-ignore
// @ts-expect-error unknown screen
navigation.navigate('Nope');
// prettier-ignore
// @ts-expect-error wrong param type
navigation.navigate('Viewer', {id: 1});
// prettier-ignore
// @ts-expect-error nested screen params must match the nested ParamList
navigation.navigate('Main', {screen: 'Search', params: {q: 1}});

type ViewerProps = StackScreenProps<Root, 'Viewer'>;
declare const viewer: ViewerProps;
const id: string = viewer.route.params!.id;
viewer.navigation.addListener('transitionEnd', event => event.data.closing);
// prettier-ignore
// @ts-expect-error tabPress is not a stack screen event
viewer.navigation.addListener('tabPress', () => {});
viewer.navigation.addListener('beforeRemove', event => {
  // prettier-ignore
  // @ts-expect-error beforeRemove is a notification: usePreventRemove is the one veto
  event.preventDefault();
});

type SearchProps = CompositeScreenProps<
  TabScreenProps<Tabs, 'Search'>,
  StackScreenProps<Root>
>;
declare const search: SearchProps;
const q: string = search.route.params!.q;
search.navigation.addListener('tabPress', event => {
  // prettier-ignore
  // @ts-expect-error tabPress is a notification (selection is the static tabBarSelectionEnabled option)
  event.preventDefault();
});
search.navigation.navigate('Viewer', {id: q});

const Stack = createStack<Root>();
const Tab = createTabs<Tabs>();
const ref = createNavigationRef<Root>();
ref.navigate('Viewer', {id});
// prettier-ignore
// @ts-expect-error unknown screen through the ref
ref.navigate('Nope');

export const typecheckElements = [
  Stack.Navigator,
  Stack.Screen,
  Tab.Navigator,
  Tab.Screen,
];

// ---- Bar items: an icon-only item needs an accessibilityLabel ----
import type {BarItem} from './stack/options';
const named: BarItem[] = [
  {label: 'Edit'},
  {icon: {sf: 'square.and.arrow.up'}, accessibilityLabel: 'Share'},
  {
    type: 'menu',
    icon: {sf: 'ellipsis'},
    accessibilityLabel: 'More',
    menu: {items: [{id: 'a', title: 'A'}]},
  },
  {type: 'spacing', flexible: true},
];
// prettier-ignore
// @ts-expect-error an icon-only button without an accessibilityLabel
const unnamedButton: BarItem = {icon: {sf: 'square.and.arrow.up'}};
// prettier-ignore
// @ts-expect-error an icon-only menu without an accessibilityLabel
const unnamedMenu: BarItem = {type: 'menu', icon: {sf: 'ellipsis'}, menu: {items: []}};
void named;
void unnamedButton;
void unnamedMenu;
