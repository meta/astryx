// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View, type StyleProp, type ViewStyle} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {IconButton} from '../IconButton/IconButton';
import {defineChrome} from '../platform/chromeConfig';
import {createChromeScroll} from '../platform/chromeScroll';
import {isAndroid} from '../platform/constants';
import {Text} from '../Text/Text';
import {useAstryx} from '../theme/useAstryx';
import type {TabBarItemProps} from './TabBar.contract';
import {TabBar, TabBarItem, type TabBarProps} from './TabBar';
import {
  BottomAccessory,
  useBottomAccessoryPlacement,
} from '../BottomAccessory/BottomAccessory';
import {M3_FAB} from './TabBar.styles';

const TWO: TabBarItemProps[] = [
  {value: 'library', label: 'Library', icon: 'grid'},
  {
    value: 'activity',
    label: 'Activity',
    icon: 'bell',
    badge: 'dot',
    badgeLabel: 'Unread',
  },
];
const FOUR: TabBarItemProps[] = [
  {value: 'listen', label: 'Listen', icon: 'play'},
  {value: 'browse', label: 'Browse', icon: 'grid'},
  {value: 'library', label: 'Library', icon: 'folder', badge: 3},
  {value: 'search', label: 'Search', icon: 'search'},
];
const SIX: TabBarItemProps[] = [
  ...FOUR,
  {value: 'profile', label: 'Profile', icon: 'person'},
  {value: 'settings', label: 'Settings', icon: 'settings'},
];
const styles = StyleSheet.create({
  stage: {width: '100%', alignSelf: 'stretch'},
  title: {flex: 1},
});
/**
 * The stage's style. Android draws the accessory as Material 3's FAB floating above the bar (`m3Fab`: `M3_FAB` tall,
 * `space.s4` over the bar), outside the bar's own box, so the stage keeps that room or the demo frame clips it. iOS lays
 * the accessory in the bar's row and keeps the plain stage.
 */
function useStageStyle(hasAccessory: boolean): StyleProp<ViewStyle> {
  const {space} = useAstryx().tokens;
  return isAndroid() && hasAccessory
    ? [styles.stage, {paddingTop: M3_FAB + space.s4}]
    : styles.stage;
}

function MiniPlayer(): React.JSX.Element {
  const placement = useBottomAccessoryPlacement();
  return (
    <>
      {placement === 'expanded' ? (
        <View style={styles.title}>
          <Text maxLines={1}>Morning Mix</Text>
        </View>
      ) : (
        <View style={styles.title} />
      )}
      <IconButton
        label="Play"
        icon="play"
        variant="ghost"
        onClick={() => undefined}
      />
    </>
  );
}

/** The bar with its own selection (a story's stage has no navigator). */
/** A cart count in the app's accent (theme tokens), beside a default (systemRed / error) count. */
function BadgeColourDemo(props: Partial<TabBarProps>): React.JSX.Element {
  const a = useAstryx();
  return (
    <TabBarDemo
      {...props}
      tabs={[
        {value: 'shop', label: 'Shop', icon: 'grid'},
        {
          value: 'cart',
          label: 'Cart',
          icon: 'folder',
          badge: 2,
          badgeColor: a.tokens.color.accent,
          badgeTextColor: a.tokens.color.onAccent,
          badgeId: 'badge-cart',
        },
        {
          value: 'inbox',
          label: 'Inbox',
          icon: 'bell',
          badge: 5,
          badgeId: 'badge-inbox',
        },
      ]}
      hasAccessory={false}
    />
  );
}

type DemoProps = Partial<TabBarProps> & {
  tabs?: TabBarItemProps[];
  hasAccessory?: boolean;
  minimized?: boolean;
};

function TabBarDemo({
  tabs = TWO,
  hasAccessory = true,
  minimized = false,
  ...props
}: DemoProps): React.JSX.Element {
  const [selected, setSelected] = React.useState(
    props.value ?? tabs[0]?.value ?? '',
  );
  // The bar's own scroll source (a story's stage has no list); `minimized` holds it scrolled down, as a list would.
  const [source] = React.useState(() => createChromeScroll());
  React.useEffect(() => {
    if (minimized) {
      source.scrollY.setValue(200);
    }
  }, [minimized, source]);
  const stageStyle = useStageStyle(
    hasAccessory || props.accessory !== undefined,
  );
  return (
    <View style={stageStyle}>
      <TabBar
        id="tab-bar"
        label="Tabs"
        placement="inline"
        scrollSource={source}
        {...(hasAccessory
          ? {
              accessory: (
                <IconButton
                  icon="plus"
                  label="Create"
                  onClick={() => undefined}
                />
              ),
            }
          : null)}
        {...props}
        value={selected}
        onChange={setSelected}>
        {tabs.map(tab => (
          <TabBarItem key={tab.value} {...tab} />
        ))}
      </TabBar>
    </View>
  );
}

/** A tab navigator's `tabBar` render-prop arguments, held here (a story's stage has no navigator). */
function NavigatorDemo(): React.JSX.Element {
  const [index, setIndex] = React.useState(0);
  const routes = [
    {key: 'library-1', name: 'Library'},
    {key: 'activity-1', name: 'Activity'},
  ];
  const stageStyle = useStageStyle(true);
  return (
    <View style={stageStyle}>
      <TabBar.ForNavigation
        id="tab-bar-navigator"
        label="Tabs"
        placement="inline"
        state={{key: 'tabs', index, routes}}
        descriptors={{
          'library-1': {options: {title: 'Library'}},
          'activity-1': {options: {title: 'Activity', tabBarBadge: 2}},
        }}
        navigation={{
          emit: () => ({defaultPrevented: false}),
          navigate: name =>
            setIndex(routes.findIndex(route => route.name === name)),
        }}
        chrome={CHROME}
        tabs={{Library: {icon: 'grid'}, Activity: {icon: 'bell'}}}
        onAccessory={() => undefined}
      />
    </View>
  );
}

const CHROME = defineChrome({
  render: 'drawn',
  tabBar: {accessory: {icon: 'plus', label: 'Create'}},
});

export const examples = defineExamples<TabBarProps>({
  name: 'TabBar',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core has no app-drawn tab bar; lab TabBar is its web counterpart and the API takes its shape (TabBarItem children, value / onChange / onReselect, moreValue); accessory (the circle), accessoryEdge and bottomAccessory are this library’s. The floating pill is its own look (`layout="pill"`, with an IconButton as its `accessory`). TabBarItem panelId and TabBarMoreList are web-only.',
    },
    {
      kind: 'platform',
      text: 'The bar does not own navigation: the app or its router keeps the selected tab (in a tab navigator’s `tabBar`, TabBar.ForNavigation).',
    },
    {
      kind: 'missing',
      text: 'iOS: drawn on the chrome glass to the system bar’s sizes; it is not UITabBar (no system search tab, sidebar adaptation or customization). The minimize springs only where the platform’s glass view animates layout; drawn, the layout swaps.',
    },
    {
      kind: 'platform',
      text: 'Android: Material 3’s navigation bar, drawn; minimize hides the bar on scroll (both minimize values), and while it is wholly away it leaves keyboard focus and the accessibility tree. In a tab navigator the bar also hides while an on-screen keyboard is docked (it leaves touch, the accessibility tree and keyboard focus, and the screens’ bottom inset drops it) and comes back as the keyboard hides, as the keyboard covers the bar on iOS; a hardware keyboard with no on-screen keyboard keeps it.',
    },
  ],
  nativeAdditions: ['minimize on scroll', 'bottom accessory'],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Tabs and a Create circle',
      props: {},
      source: [
        "const [tab, setTab] = useState('library');",
        '<TabBar label="Tabs" value={tab} onChange={setTab} accessory={<IconButton icon="plus" label="Create" onClick={create} />}>',
        '  <TabBarItem value="library" label="Library" icon={<Icon icon="grid" />} />',
        '  <TabBarItem value="activity" label="Activity" icon={<Icon icon="bell" />} badge="dot" badgeLabel="Unread" />',
        '</TabBar>',
      ].join('\n'),
      render: props => <TabBarDemo {...props} />,
    },
    {
      id: 'badge-colour',
      title: "A badge in the app's colour",
      description:
        "badgeColor and badgeTextColor from theme tokens (a cart in the accent); keep the words at 4.5:1 or more on the fill. Unset, a badge is the platform's own red.",
      props: {},
      source: [
        'const a = useAstryx();',
        '<TabBar label="Tabs" value={tab} onChange={setTab}>',
        '  <TabBarItem value="cart" label="Cart" icon="folder" badge={2} badgeColor={a.tokens.color.accent} badgeTextColor={a.tokens.color.onAccent} />',
        '</TabBar>',
      ].join('\n'),
      render: props => <BadgeColourDemo {...props} />,
    },
    {
      id: 'accessory-minimize',
      title: 'A bottom accessory, minimizing as the list scrolls down',
      props: {},
      source: [
        '<ChromeScrollProvider source={scroll}>',
        '  <Animated.FlatList {...scroll.scrollProps} … />',
        '  <TabBar label="Tabs" value={tab} onChange={setTab} minimize="onScrollDown"',
        '    bottomAccessory={<BottomAccessory label="Now playing, Morning Mix" onClick={openPlayer}><MiniPlayer /></BottomAccessory>}>',
        '    {tabs}',
        '  </TabBar>',
        '</ChromeScrollProvider>',
      ].join('\n'),
      render: props => (
        <TabBarDemo
          {...props}
          tabs={FOUR}
          hasAccessory={false}
          minimize="onScrollDown"
          bottomAccessory={
            <BottomAccessory
              label="Now playing, Morning Mix"
              onClick={() => undefined}>
              <MiniPlayer />
            </BottomAccessory>
          }
        />
      ),
    },
    {
      id: 'for-navigation',
      title:
        'In a tab navigator: the router keeps the routes, the bar draws them',
      props: {},
      source: [
        "const chrome = defineChrome({render: 'drawn', tabBar: {accessory: {icon: 'plus', label: 'Create'}}});",
        'const Tabs = createTabs();',
        '<Tabs.Navigator render="drawn" tabBar={props => <TabBar.ForNavigation {...props} label="Tabs" chrome={chrome} tabs={{Library: {icon: \'grid\'}, Activity: {icon: \'bell\'}}} onAccessory={create} />}>',
        '  {/* a Tabs.Screen for Library and for Activity */}',
        '</Tabs.Navigator>',
      ].join('\n'),
      render: () => <NavigatorDemo />,
    },
    {
      id: 'system-layout',
      title: 'The system layout: spanning the width',
      props: {},
      source:
        '<TabBar layout="system" moreValue="more" value={tab} onChange={setTab}>{tabs}</TabBar>',
      render: props => (
        <TabBarDemo
          {...props}
          tabs={FOUR}
          hasAccessory={false}
          layout="system"
        />
      ),
    },
  ],
  stories: [
    {
      id: 'minimized',
      label: 'Minimized (scrolled down)',
      render: props => (
        <TabBarDemo
          {...props}
          tabs={FOUR}
          hasAccessory={false}
          minimize="onScrollDown"
          minimized
          bottomAccessory={
            <BottomAccessory
              label="Now playing, Morning Mix"
              onClick={() => undefined}>
              <MiniPlayer />
            </BottomAccessory>
          }
        />
      ),
    },
    {
      id: 'minimized-circle',
      label: 'Minimized with the Create circle',
      render: props => (
        <TabBarDemo {...props} minimize="onScrollDown" minimized />
      ),
    },
    {
      id: 'accessory-start',
      label: 'Create at the leading edge',
      props: {accessoryEdge: 'start'},
    },
    {
      id: 'five-tabs',
      label: 'Five tabs, a count badge',
      render: props => (
        <TabBarDemo
          {...props}
          tabs={[...FOUR, {value: 'profile', label: 'Profile', icon: 'person'}]}
          hasAccessory={false}
        />
      ),
    },
    {
      id: 'more-tabs',
      label: 'Six tabs: four and More',
      render: props => (
        <TabBarDemo {...props} tabs={SIX} hasAccessory={false} />
      ),
    },
    {
      id: 'badges',
      label: 'Badges: 1, 12, 99+ and empty',
      render: props => (
        <TabBarDemo
          {...props}
          tabs={[
            {
              value: 'one',
              label: 'Inbox',
              icon: 'folder',
              badge: 1,
              badgeId: 'badge-1',
            },
            {
              value: 'twelve',
              label: 'Cart',
              icon: 'folder',
              badge: 12,
              badgeId: 'badge-12',
            },
            {
              value: 'many',
              label: 'Updates',
              icon: 'folder',
              badge: 120,
              badgeId: 'badge-many',
            },
            {
              value: 'empty',
              label: 'New',
              icon: 'folder',
              badge: 'dot',
              badgeId: 'badge-empty',
            },
            {value: 'plain', label: 'Plain', icon: 'folder'},
          ]}
          hasAccessory={false}
        />
      ),
    },
    {id: 'hidden', label: 'Hidden (slid away)', props: {isVisible: false}},
  ],
});
