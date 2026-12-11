// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {Item} from '../Item/Item';
import {Text} from '../Text/Text';
import type {FloatingTabBarItem} from './FloatingTabBar.contract';
import {FloatingTabBar, type FloatingTabBarProps} from './FloatingTabBar';

const TWO: FloatingTabBarItem[] = [
  {key: 'library', label: 'Library', icon: 'grid'},
  {
    key: 'activity',
    label: 'Activity',
    icon: 'bell',
    badge: 'dot',
    badgeLabel: 'Unread',
  },
];
const FIVE: FloatingTabBarItem[] = [
  {key: 'home', label: 'Home', icon: 'home'},
  {key: 'search', label: 'Search', icon: 'search'},
  {key: 'library', label: 'Library', icon: 'folder'},
  {key: 'activity', label: 'Activity', icon: 'bell', badge: 3},
  {key: 'profile', label: 'Profile', icon: 'person'},
];

/** The bar with its own selection (a story's stage has no navigator). */
function TabBarDemo({
  hasAccessory = true,
  ...props
}: Partial<FloatingTabBarProps> & {hasAccessory?: boolean}): React.JSX.Element {
  const items = props.items ?? TWO;
  const [selected, setSelected] = React.useState(
    props.selectedKey ?? items[0]?.key ?? '',
  );
  return (
    <FloatingTabBar
      id="tab-bar"
      label="Tabs"
      placement="inline"
      {...(hasAccessory
        ? {accessory: {label: 'Create', icon: 'plus', onClick: () => undefined}}
        : null)}
      {...props}
      items={items}
      selectedKey={selected}
      onSelect={setSelected}
    />
  );
}

const styles = StyleSheet.create({
  stage: {height: 420, width: '100%', alignSelf: 'stretch', overflow: 'hidden'},
  clear: {paddingBottom: 110},
});

/**
 * The bar laid over a list (`placement="screen"`), as an app has it: the rows scroll under it, and a tap in the empty
 * area beside the pill reaches the row under it (the bar's row and its glass group pass such a touch through).
 */
function OverList(props: Partial<FloatingTabBarProps>): React.JSX.Element {
  const [tapped, setTapped] = React.useState<string | null>(null);
  return (
    <View style={styles.stage}>
      <ScrollView
        contentContainerStyle={styles.clear}
        nestedScrollEnabled
        testID="tab-bar-over-list">
        <Text type="supporting">
          {tapped === null ? 'Tap a row' : `Tapped ${tapped}`}
        </Text>
        {Array.from({length: 14}, (_, index) => `Row ${index + 1}`).map(row => (
          <Item
            key={row}
            id={`tab-bar-row-${row.split(' ')[1]}`}
            label={row}
            onClick={() => setTapped(row)}
          />
        ))}
      </ScrollView>
      <TabBarDemo {...props} placement="screen" />
    </View>
  );
}

export const examples = defineExamples<FloatingTabBarProps>({
  name: 'FloatingTabBar',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core has no app-drawn tab bar; the contract is this library’s own, in core TabList’s words (a tab list, tabs, the selected one).',
    },
    {
      kind: 'missing',
      text: 'The bar does not own navigation: the app keeps the selected tab (a tab navigator draws it through its `tabBar` render prop: TabBar.ForNavigation).',
    },
    {
      kind: 'missing',
      text: 'iOS: drawn on the library’s glass to the system bar’s sizes; it is not UITabBar, so it has no system search tab, no sidebar adaptation on iPad and no customization.',
    },
    {
      kind: 'missing',
      text: 'Android: Material 3’s navigation bar pattern, drawn; the accessory is a floating action button above its end, not a tab.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Tabs and a Create circle',
      description:
        'Two tabs in a glass pill, an unread dot on Activity, and the Create circle beside them as one group.',
      props: {},
      source: [
        "const [tab, setTab] = React.useState('library');",
        '<FloatingTabBar',
        '  label="Tabs"',
        '  items={[',
        "    {key: 'library', label: 'Library', icon: 'grid'},",
        "    {key: 'activity', label: 'Activity', icon: 'bell', badge: 'dot', badgeLabel: 'Unread'},",
        '  ]}',
        '  selectedKey={tab}',
        '  onSelect={setTab}',
        "  accessory={{label: 'Create', icon: 'plus', onClick: create}}",
        '/>',
      ].join('\n'),
      render: props => <TabBarDemo {...props} />,
    },
  ],
  stories: [
    {
      id: 'accessory-start',
      label: 'Create at the leading edge (left-handed)',
      props: {accessoryEdge: 'start'},
    },
    {
      id: 'no-accessory',
      label: 'Tabs only',
      render: props => <TabBarDemo {...props} hasAccessory={false} />,
    },
    {id: 'five-tabs', label: 'Five tabs, a count badge', props: {items: FIVE}},
    {
      id: 'second-selected',
      label: 'Second tab selected',
      props: {selectedKey: 'activity'},
    },
    {
      id: 'disabled-tab',
      label: 'A disabled tab',
      props: {items: [TWO[0]!, {...TWO[1]!, isDisabled: true}]},
    },
    {
      id: 'long-labels',
      label: 'Long tab labels',
      props: {
        items: [
          {key: 'library', label: 'Everything in my library', icon: 'grid'},
          {
            key: 'activity',
            label: 'Notifications and mentions',
            icon: 'bell',
            badge: 'dot',
          },
        ],
      },
    },
    {
      id: 'non-latin',
      label: 'Non-Latin labels',
      props: {
        items: [
          {key: 'library', label: '资料库', icon: 'grid'},
          {key: 'activity', label: 'النشاط', icon: 'bell', badge: 'dot'},
        ],
      },
    },
    {id: 'hidden', label: 'Hidden (slid away)', props: {isVisible: false}},
    {
      id: 'over-list',
      label: 'Over a list (taps beside the pill reach the rows)',
      render: props => <OverList {...props} />,
    },
  ],
});
