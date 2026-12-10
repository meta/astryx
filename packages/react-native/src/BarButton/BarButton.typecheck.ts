// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for BarButton (rn-library.md section 4). No runtime.
import type {BarButtonProps} from './BarButton';

const noop = () => undefined;

export const accepted: BarButtonProps[] = [
  {label: 'Share', icon: 'share', onClick: noop},
  {
    label: 'Edit',
    onClick: noop,
    drawnSize: 'compact',
    prominent: true,
    badge: 'dot',
    badgeLabel: 'New',
    isSelected: true,
    isDisabled: false,
    id: 'edit',
    isHidden: false,
  },
  {
    type: 'menu',
    label: 'More',
    icon: 'moreHorizontal',
    menu: [{label: 'Rename'}],
    menuTitle: 'Actions',
    sharesBackground: false,
    hidesSharedBackground: true,
    accessibilityLabel: 'More actions',
  },
];

export const rejected: BarButtonProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {icon: 'share', onClick: noop},
  // prettier-ignore
  // @ts-expect-error a press and a menu are exclusive
  {label: 'More', onClick: noop, type: 'menu', menu: [{label: 'A'}]},
  // prettier-ignore
  // @ts-expect-error drawnSize is regular or compact
  {label: 'Share', onClick: noop, drawnSize: 'large'},
  // onPress is the same press as onClick: either name type-checks
  {label: 'Share', onPress: noop},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'Share', onClick: noop, style: {}},
];
