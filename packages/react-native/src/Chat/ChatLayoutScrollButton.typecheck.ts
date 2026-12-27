// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatLayoutScrollButton (rn-library.md section 4). No runtime.
import type {ChatLayoutScrollButtonProps} from './ChatLayoutScrollButton';

export const accepted: ChatLayoutScrollButtonProps[] = [
  {isVisible: true, onClick: () => undefined},
  {
    isVisible: false,
    label: 'New messages',
    onClick: () => undefined,
    id: 's',
    isHidden: false,
  },
];

export const rejected: ChatLayoutScrollButtonProps[] = [
  // prettier-ignore
  // @ts-expect-error isVisible is required
  {onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error onClick is required
  {isVisible: true},
  // onPress is the same press as onClick: either name type-checks
  {isVisible: true, onClick: () => undefined, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {isVisible: true, onClick: () => undefined, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {isVisible: true, onClick: () => undefined, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {isVisible: true, onClick: () => undefined, accessibilityLabel: 'x'},
];
