// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ToggleButton (rn-library.md section 4). No runtime.
import type {ToggleButtonProps} from './ToggleButton';

const states: boolean[] = [];

export const accepted: ToggleButtonProps[] = [
  {
    label: 'Bold',
    accessibilityLabel: 'Bold text',
    accessibilityHint: 'Applies to the selection',
  },
  {label: 'Mute'},
  {
    label: 'Star',
    isPressed: true,
    onPressedChange: (isPressed: boolean) => {
      states.push(isPressed);
    },
    size: 'lg',
    elevation: 'low',
    isDisabled: false,
    isLoading: true,
    icon: 'check',
    isIconOnly: true,
    pressedIcon: 'checkDouble',
    children: 'Star',
    tooltip: 'x',
    value: 'star',
    id: 't',
    isHidden: false,
  },
];

export const rejected: ToggleButtonProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {isPressed: true},
  // prettier-ignore
  // @ts-expect-error the icon slot takes an icon name, not an element
  {label: 'x', icon: {}},
  // prettier-ignore
  // @ts-expect-error visible words are a text slot
  {label: 'x', children: {}},
  // prettier-ignore
  // @ts-expect-error pressedChangeAction returns a promise: web-only
  {label: 'x', pressedChangeAction: async () => undefined},
  // prettier-ignore
  // @ts-expect-error onPressedChange receives the next state, not an event
  {label: 'x', onPressedChange: (event: {nativeEvent: unknown}) => event},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only
  {label: 'x', 'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error onClick is not a ToggleButton prop
  {label: 'x', onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
];
