// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DialogHeader (rn-library.md section 4). No runtime.
import type {DialogHeaderProps} from './DialogHeader';

export const accepted: DialogHeaderProps[] = [
  {},
  {
    title: 'Delete file?',
    subtitle: 'Cannot be undone.',
    onOpenChange: (isOpen: boolean) => isOpen,
    startContent: null,
    endContent: null,
    endContentEdgeCompensation: 'block',
    hasDivider: false,
    id: 'h',
    isHidden: false,
  },
];

export const rejected: DialogHeaderProps[] = [
  // prettier-ignore
  // @ts-expect-error endContentEdgeCompensation is a closed set
  {endContentEdgeCompensation: 'start'},
  // prettier-ignore
  // @ts-expect-error onOpenChange returns nothing portable (DECISIONS A5 override) and takes a boolean
  {onOpenChange: (event: {nativeEvent: unknown}) => event},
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
  // @ts-expect-error accessibilityLabel is not a platform override
  {accessibilityLabel: 'x'},
];
