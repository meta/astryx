// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SideNavCollapseButton (rn-library.md section 4). No runtime.
import type {SideNavCollapseButtonProps} from './SideNavCollapseButton';

export const accepted: SideNavCollapseButtonProps[] = [
  {},
  {
    collapsible: {
      isCollapsed: false,
      onCollapsedChange: (isCollapsed: boolean) => isCollapsed,
    },
    label: 'Collapse',
    size: 'sm',
    children: null,
    id: 'c',
    isHidden: false,
  },
];

export const rejected: SideNavCollapseButtonProps[] = [
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error the config needs both members of the controlled pair
  {collapsible: {isCollapsed: true}},
  // prettier-ignore
  // @ts-expect-error handleRef is web-only
  {handleRef: null},
  // prettier-ignore
  // @ts-expect-error size is a closed set
  {size: 'xl'},
];
