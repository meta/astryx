// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TabBar",
  displayName: "Tab Bar",
  import: "@astryxdesign/react-native",
  usage: {
    description: "The tab bar an app draws with any router (or none), on the chrome glass; the floating pill is its own look.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Core has no app-drawn tab bar; lab TabBar is its web counterpart and the API takes its shape (TabBarItem children, value / onChange / onReselect, moreValue); accessory (the circle), accessoryEdge and bottomAccessory are this library’s. The floating pill is its own look (`layout=\"pill\"`, with an IconButton as its `accessory`). TabBarItem panelId and TabBarMoreList are web-only.\n- The bar does not own navigation: the app or its router keeps the selected tab (in a tab navigator’s `tabBar`, TabBar.ForNavigation).\n- iOS: drawn on the chrome glass to the system bar’s sizes; it is not UITabBar (no system search tab, sidebar adaptation or customization). The minimize springs only where the platform’s glass view animates layout; drawn, the layout swaps.\n- Android: Material 3’s navigation bar, drawn; minimize hides the bar on scroll (both minimize values), and while it is wholly away it leaves keyboard focus and the accessibility tree. In a tab navigator the bar also hides while an on-screen keyboard is docked (it leaves touch, the accessibility tree and keyboard focus, and the screens’ bottom inset drops it) and comes back as the keyboard hides, as the keyboard covers the bar on iOS; a hardware keyboard with no on-screen keyboard keeps it.\n\nNative additions: minimize on scroll, bottom accessory.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "The tabs: `<TabBarItem>` elements, in order, as direct children. With more than five, the bar shows the first four and a More tab that holds the rest.",
    },
    {
      name: "value",
      type: "string",
      description: "The selected tab's value.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Called with a tab's value when a different tab is chosen.",
    },
    {
      name: "onReselect",
      type: "(value: string) => void",
      description: "Called with the selected tab's value when it is chosen again: scroll its screen to the top, or return its stack to the root, as iOS does.",
    },
    {
      name: "moreValue",
      type: "string",
      description: "The More tab's value, with more than five tabs. Choosing More calls `onChange` with it (and `onReselect` while More\nholds a tab, to return to its list); More reads as selected while `value` is `moreValue` or any tab past the fourth.\nThe app shows the list of the remaining tabs while `value` is `moreValue`. Default `'more'`.",
      default: "'more'",
    },
    {
      name: "label",
      type: "string",
      description: "The tab list's name for screen readers. Default: \"Tabs\" in the reader's language.",
    },
    {
      name: "layout",
      type: "'pill' | 'system'",
      description: "iOS: `pill` (default; a centred pill of tabs, the accessory a circle beside it) or `system` (the pill spans the width, the tabs share it). Android draws Material 3's navigation bar for both.",
      default: "'pill'",
    },
    {
      name: "accessory",
      type: "React.ReactElement | TabBarAccessory",
      description: "The action beside the pill: an `<IconButton>` (its `icon`, `label` and `onClick`), drawn as the bar's glass circle\nin the same glass group (iOS) or as a floating action button (Android).",
    },
    {
      name: "accessoryEdge",
      type: "'start' | 'end'",
      description: "Which edge the accessory sits at: `end` (default) or `start` (a left-handed setting). The pill stays centred.",
      default: "'end'",
    },
    {
      name: "bottomAccessory",
      type: "React.ReactNode",
      description: "Content the bar carries above itself (a BottomAccessory: a mini player), inline beside the minimized bar.",
    },
    {
      name: "minimize",
      type: "TabBarMinimize",
      description: "Minimize with the screen's scroll (`useChromeScroll`), `onScrollDown`: iOS shrinks the pill to the selected tab (a press on it\nexpands the bar), the bottom accessory moving inline; Android slides the bar away (back on the way up), and a scroll\nthat comes to rest with the bar part-way (one that is not a drag, such as a focus reveal, or a drag let go mid-travel)\nsettles it shown or away, following the last movement. Rest is read from the touch, drag and momentum handlers in\nthe scroll source's `scrollProps` (or `boundsProps`): a finger held still for more than a second mid-drag settles\nthe bar once, and on a scroll view without the handlers a finger held still for 120 ms does. Never while a screen\nreader runs. Default `never`.",
      default: "'never'",
    },
    {
      name: "scrollSource",
      type: "ChromeScroll",
      description: "The scroll source to follow. Default: the screen's (`useChromeScroll()`: the nearest ChromeScrollProvider's).",
    },
    {
      name: "placement",
      type: "'screen' | 'inline'",
      description: "`screen` (default): laid over the bottom of its parent, clear of the home indicator (the content scrolls under it). `inline`: in the layout flow, no safe area (a story, a sheet's foot).",
      default: "'screen'",
    },
    {
      name: "isVisible",
      type: "boolean",
      description: "False slides the bar away (while a viewer has the screen or a search runs). Under Reduce Motion it fades. Default true.",
      default: "true",
    },
    {
      name: "onHeightChange",
      type: "(height: number) => void",
      description: "Called with how far the bar reaches up from its parent's bottom edge (its height, its accessory and its foot inset), for content clearance.",
    },
    {
      name: "onLongPress",
      type: "(value: string) => void",
      description: "Called with a tab's value when it is held (for example, to open a menu of the tab's recent places).",
    },
    {
      name: "dot",
      type: "TabBarDotStyle",
      description: "How dot badges draw (default: the IconBadge dot).",
    },
    {
      name: "tabsId",
      type: "string",
      description: "The tab list's (the pill's) test id (default `<bar id>-tabs`; an app's own: `floating-tab-pill`).",
    },
  ],
  examples: [
    {
      label: "Tabs and a Create circle",
      code: `
import {useState} from 'react';
import {Icon, IconButton, TabBar, TabBarItem} from '@astryxdesign/react-native';

const [tab, setTab] = useState('library');
<TabBar label="Tabs" value={tab} onChange={setTab} accessory={<IconButton icon="plus" label="Create" onClick={create} />}>
  <TabBarItem value="library" label="Library" icon={<Icon icon="grid" />} />
  <TabBarItem value="activity" label="Activity" icon={<Icon icon="bell" />} badge="dot" badgeLabel="Unread" />
</TabBar>
`,
    },
    {
      label: "A badge in the app's colour",
      code: `
import {TabBar, TabBarItem, useAstryx} from '@astryxdesign/react-native';

const a = useAstryx();
<TabBar label="Tabs" value={tab} onChange={setTab}>
  <TabBarItem value="cart" label="Cart" icon="folder" badge={2} badgeColor={a.tokens.color.accent} badgeTextColor={a.tokens.color.onAccent} />
</TabBar>
`,
    },
    {
      label: "A bottom accessory, minimizing as the list scrolls down",
      code: `
import {Animated} from 'react-native';
import {BottomAccessory, ChromeScrollProvider, TabBar} from '@astryxdesign/react-native';

<ChromeScrollProvider source={scroll}>
  <Animated.FlatList {...scroll.scrollProps} />
  <TabBar label="Tabs" value={tab} onChange={setTab} minimize="onScrollDown"
    bottomAccessory={<BottomAccessory label="Now playing, Morning Mix" onClick={openPlayer}><MiniPlayer /></BottomAccessory>}>
    {tabs}
  </TabBar>
</ChromeScrollProvider>
`,
    },
    {
      label: "In a tab navigator: the router keeps the routes, the bar draws them",
      code: `
import {TabBar, defineChrome} from '@astryxdesign/react-native';
import {createTabs} from '@astryxdesign/react-native/navigation';

const chrome = defineChrome({render: 'drawn', tabBar: {accessory: {icon: 'plus', label: 'Create'}}});
const Tabs = createTabs();
<Tabs.Navigator render="drawn" tabBar={props => <TabBar.ForNavigation {...props} label="Tabs" chrome={chrome} tabs={{Library: {icon: 'grid'}, Activity: {icon: 'bell'}}} onAccessory={create} />}>
  {/* a Tabs.Screen for Library and for Activity */}
</Tabs.Navigator>
`,
    },
    {
      label: "The system layout: spanning the width",
      code: `
import {TabBar} from '@astryxdesign/react-native';

<TabBar layout="system" moreValue="more" value={tab} onChange={setTab}>{tabs}</TabBar>
`,
    },
  ],
};
