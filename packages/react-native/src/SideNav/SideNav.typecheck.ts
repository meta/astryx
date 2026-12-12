// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SideNav (rn-library.md section 4). No runtime.
import type {SideNavProps} from './SideNav';

export const accepted: SideNavProps[] = [
  {},
  {
    header: null,
    topContent: 'x',
    children: null,
    footer: null,
    footerIcons: null,
    collapsible: {
      defaultIsCollapsed: true,
      onCollapsedChange: (isCollapsed: boolean) => isCollapsed,
      hasButton: false,
      buttonLabel: 'Toggle',
    },
    id: 'n',
    isHidden: false,
  },
];

export const rejected: SideNavProps[] = [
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
  // @ts-expect-error collapsible takes the config object, not core's boolean arm (DECISIONS I2)
  {collapsible: true},
  // prettier-ignore
  // @ts-expect-error resizable is web-only
  {resizable: true},
  // prettier-ignore
  // @ts-expect-error handleRef is web-only
  {handleRef: null},
];
