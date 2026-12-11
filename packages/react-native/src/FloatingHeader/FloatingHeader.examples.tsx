// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Animated, StyleSheet, View} from 'react-native';
import type {DropdownMenuOption} from '../DropdownMenu/DropdownMenu.contract';
import {defineExamples} from '../examples/defineExamples';
import {Icon} from '../Icon/Icon';
import {Item} from '../Item/Item';
import type {FloatingHeaderAction} from './FloatingHeader.contract';
import {useChromeScrollSource} from '../platform/chromeScroll';
import {FloatingHeader, type FloatingHeaderProps} from './FloatingHeader';

const PLACES: DropdownMenuOption[] = [
  {label: 'All files'},
  {label: 'Recently viewed'},
  {label: 'Favorites'},
  {label: 'Created by me'},
  {label: 'Shared with me'},
];
const KINDS: DropdownMenuOption[] = [
  {label: 'Documents'},
  {label: 'Images'},
  {label: 'Slides'},
];
const LAYOUTS: DropdownMenuOption[] = [
  {label: 'List', icon: 'menu'},
  {label: 'Grid', icon: 'grid'},
];
const ACTIONS: FloatingHeaderAction[] = [
  {
    key: 'select',
    label: 'Select',
    icon: 'checkDouble',
    rest: 'bar',
    onClick: () => undefined,
  },
  {
    key: 'settings',
    label: 'Settings',
    icon: 'settings',
    rest: 'bar',
    staysWhenCollapsed: false,
    onClick: () => undefined,
  },
  {
    key: 'filter',
    label: 'Filter',
    icon: 'funnel',
    rest: 'controls',
    menuItems: KINDS,
  },
  {
    key: 'display',
    label: 'Display',
    icon: 'viewColumns',
    rest: 'controls',
    menuItems: LAYOUTS,
  },
];
const ROWS = Array.from({length: 24}, (_, index) => `File ${index + 1}`);

const styles = StyleSheet.create({
  stage: {height: 560, width: '100%', alignSelf: 'stretch', overflow: 'hidden'},
  over: {position: 'absolute', top: 0, left: 0, right: 0},
});

/**
 * A list scrolling under the header (a story's stage has no screen): `offset` starts it scrolled. The example owns its
 * list, so its scroll source is its own (useChromeScrollSource, the same scrollY and onScroll useFloatingHeaderScroll
 * gives), never a host page's ChromeScrollProvider around it. Inside a host page's vertical scroller it opts into
 * Android nested scrolling (`nestedScrollEnabled`), or a drag on it moves the page.
 */
function HeaderDemo({
  offset = 0,
  hasSearch = true,
  ...props
}: Partial<FloatingHeaderProps> & {
  offset?: number;
  hasSearch?: boolean;
}): React.JSX.Element {
  const {scrollY, onScroll} = useChromeScrollSource().source;
  const [clear, setClear] = React.useState(0);
  React.useEffect(() => scrollY.setValue(offset), [scrollY, offset]);
  return (
    <View style={styles.stage}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        nestedScrollEnabled
        contentOffset={{x: 0, y: offset}}
        contentContainerStyle={{paddingTop: clear}}>
        {ROWS.map(row => (
          <Item
            key={row}
            label={row}
            description="Edited today"
            startContent={<Icon icon="fileText" />}
          />
        ))}
      </Animated.ScrollView>
      <View style={styles.over} pointerEvents="box-none">
        <FloatingHeader
          id="header"
          title="Library"
          titleMenuItems={PLACES}
          titleAccessibilityLabel={`${props.title ?? 'Library'}, places`}
          {...(hasSearch
            ? {search: {placeholder: 'Search files', onPress: () => undefined}}
            : null)}
          actions={ACTIONS}
          leading={<Icon icon="layers" />}
          placement="inline"
          {...props}
          scrollY={scrollY}
          onHeightChange={setClear}
        />
      </View>
    </View>
  );
}

export const examples = defineExamples<FloatingHeaderProps>({
  name: 'FloatingHeader',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core has no collapsing floating header; the contract is this library’s own, in core TopNav’s words (a title, actions).',
    },
    {
      kind: 'missing',
      text: 'The search field only starts a search (onPress): the app shows its own search UI; the header does not edit text.',
    },
    {
      kind: 'missing',
      text: 'With the platform’s GlassView (iOS 26) every part’s glass reshapes natively as the reference app’s frames do: the title pill lerps from the title’s width and 34 pt to its collapsed width and 44 pt, the field’s capsule into the circle, the 36 pt controls into 44 pt circles.',
    },
    {
      kind: 'missing',
      text: 'Differences from the reference app on that path: glass materializes and dematerializes (UIKit’s animation) where the reference fades its opacity: the controls and the search once the header starts moving, the title pill once collapsed past halfway, a leaving button (Settings) at the crossing.',
    },
    {
      kind: 'missing',
      text: 'Without that GlassView (iOS before 26) the collapsed title pill fades in at its collapsed width as it travels (it does not grow from the large title’s width), and the field’s capsule narrows by scaling (its ends flatten as it fades into the circle).',
    },
    {
      kind: 'missing',
      text: 'A menu button’s glyph is the DropdownMenu trigger’s own, so it does not grow with the face as a press button’s does.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Large title, search and controls',
      description:
        'Scroll the list: the title shrinks into a pill, the search field narrows into a circle and the controls rise into one row of glass circles; Settings leaves.',
      props: {},
      source: [
        'const {scrollY, onScroll} = useFloatingHeaderScroll();',
        'const [clear, setClear] = React.useState(0);',
        '<Animated.FlatList onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{paddingTop: clear}} … />',
        '<FloatingHeader',
        '  title="Library"',
        '  titleMenuItems={places}',
        "  search={{placeholder: 'Search files', onPress: startSearch}}",
        '  actions={[',
        "    {key: 'select', label: 'Select', icon: 'checkDouble', onClick: startSelecting},",
        "    {key: 'settings', label: 'Settings', icon: 'settings', staysWhenCollapsed: false, onClick: openSettings},",
        "    {key: 'filter', label: 'Filter', icon: 'funnel', rest: 'controls', menuItems: kinds},",
        "    {key: 'display', label: 'Display', icon: 'viewColumns', rest: 'controls', menuItems: layouts},",
        '  ]}',
        '  scrollY={scrollY}',
        '  onHeightChange={setClear}',
        '/>',
      ].join('\n'),
      render: props => <HeaderDemo {...props} />,
    },
  ],
  stories: [
    {
      id: 'collapsed',
      label: 'Collapsed (scrolled)',
      render: props => <HeaderDemo {...props} offset={400} />,
    },
    {
      id: 'halfway',
      label: 'Halfway through the collapse',
      render: props => <HeaderDemo {...props} offset={50} />,
    },
    {
      id: 'plain-title',
      label: 'Plain title, no controls row',
      render: props => (
        <HeaderDemo
          {...props}
          title="Activity"
          titleMenuItems={[]}
          actions={[ACTIONS[1]!]}
          hasSearch={false}
        />
      ),
    },
    {
      id: 'filter-on',
      label: 'A filter in use (tinted, with a count)',
      props: {
        actions: ACTIONS.map(action =>
          action.key === 'filter'
            ? {...action, isSelected: true, badge: 2, badgeLabel: '2 kinds'}
            : action,
        ),
      },
    },
    {
      id: 'long-title',
      label: 'Long title',
      props: {title: 'Everything shared with the planning committee'},
    },
    {
      id: 'non-latin',
      label: 'Non-Latin title',
      props: {title: 'مكتبة الملفات'},
    },
  ],
});
