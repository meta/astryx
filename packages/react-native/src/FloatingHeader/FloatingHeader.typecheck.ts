// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for FloatingHeader (rn-library.md section 4). No runtime.
import {Animated} from 'react-native';
import type {FloatingHeaderProps} from './FloatingHeader';

const scrollY = new Animated.Value(0);

export const accepted: FloatingHeaderProps[] = [
  {title: 'Library', scrollY},
  // scrollY is optional: the screen's chrome scroll source
  {title: 'Library'},
  {
    title: 'Library',
    titleMenuItems: [{label: 'All files'}],
    titleMenuTitle: 'Places',
    titleAccessibilityLabel: 'Library, places',
    leading: null,
    search: {placeholder: 'Search files', onPress: () => undefined},
    actions: [
      {
        key: 'settings',
        label: 'Settings',
        icon: 'settings',
        onClick: () => undefined,
        staysWhenCollapsed: false,
      },
      {
        key: 'filter',
        label: 'Filter',
        icon: 'funnel',
        rest: 'controls',
        menuItems: [{label: 'Images'}],
        menuTitle: 'Kinds',
        isSelected: true,
        badge: 2,
        badgeLabel: '2 kinds',
      },
      {
        key: 'select',
        label: 'Select',
        icon: 'checkDouble',
        badge: 'dot',
        isDisabled: true,
        onClick: () => undefined,
      },
    ],
    scrollY,
    placement: 'inline',
    onHeightChange: (_height: number) => undefined,
    id: 'header',
    isHidden: false,
  },
];

export const rejected: FloatingHeaderProps[] = [
  // prettier-ignore
  // @ts-expect-error an action rests in the bar or the controls row
  {title: 'Library', scrollY, actions: [{key: 'a', label: 'A', icon: 'settings', rest: 'top', onClick: () => undefined}]},
  // prettier-ignore
  // @ts-expect-error an action is a press or a menu: it needs one of them
  {title: 'Library', scrollY, actions: [{key: 'a', label: 'A', icon: 'settings'}]},
  // prettier-ignore
  // @ts-expect-error and never both
  {title: 'Library', scrollY, actions: [{key: 'a', label: 'A', icon: 'settings', onClick: () => undefined, menuItems: [{label: 'B'}]}]},
  // prettier-ignore
  // @ts-expect-error the search starter needs its placeholder
  {title: 'Library', scrollY, search: {onPress: () => undefined}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {title: 'Library', scrollY, style: {}},
];
