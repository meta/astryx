// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for IconButton (rn-library.md section 4). No runtime.
import React from 'react';
import {Icon} from '../Icon/Icon';
import type {IconButtonProps} from './IconButton';

export const accepted: IconButtonProps[] = [
  {
    label: 'Close',
    icon: 'close',
    accessibilityLabel: 'Close the editor',
    accessibilityHint: 'Discards your draft',
  },
  {label: 'Close', icon: 'close'},
  {
    label: 'Close',
    icon: 'close',
    variant: 'ghost',
    size: 'sm',
    elevation: 'low',
    isLoading: true,
    isInterruptible: true,
    isDisabled: true,
    tooltip: 'Close',
    onClick: () => undefined,
    width: 'fill',
    href: 'https://example.com',
    id: 'ib',
    isHidden: false,
  },
  // Library additions (gap wave 3): an element in the icon slot, a toggle with core ToggleButton's names, size xl.
  {
    label: 'Like',
    icon: React.createElement(Icon, {icon: 'heart'}),
    isPressed: true,
    onPressedChange: (_isPressed: boolean) => undefined,
    pressedIcon: 'heart',
  },
  {label: 'Play', icon: 'play', size: 'xl'},
];

export const rejected: IconButtonProps[] = [
  // prettier-ignore
  // @ts-expect-error label (the accessible name) is required
  {icon: 'close'},
  // prettier-ignore
  // @ts-expect-error icon is required
  {label: 'Close'},
  // prettier-ignore
  // @ts-expect-error the icon slot takes an icon name or an element, not a plain object
  {label: 'Close', icon: {}},
  // prettier-ignore
  // @ts-expect-error onPressedChange takes the next state, not an event
  {label: 'Like', icon: 'heart', isPressed: false, onPressedChange: (_event: {nativeEvent: unknown}) => undefined},
  // prettier-ignore
  // @ts-expect-error xxl is not a size
  {label: 'Play', icon: 'play', size: 'xxl'},
  // prettier-ignore
  // @ts-expect-error width projects to content | fill
  {label: 'Close', icon: 'close', width: 40},
  // onPress is the same press as onClick: either name type-checks
  {label: 'Close', icon: 'close', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'Close', icon: 'close', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'Close', icon: 'close', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error clickAction is web-only
  {label: 'Close', icon: 'close', clickAction: async () => undefined},
  // prettier-ignore
  // @ts-expect-error type is web-only
  {label: 'Close', icon: 'close', type: 'button'},
  // prettier-ignore
  // @ts-expect-error name is web-only
  {label: 'Close', icon: 'close', name: 'n'},
  // prettier-ignore
  // @ts-expect-error value is web-only
  {label: 'Close', icon: 'close', value: 1},
  // prettier-ignore
  // @ts-expect-error form is web-only
  {label: 'Close', icon: 'close', form: 'f'},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {label: 'Close', icon: 'close', as: 'a'},
  // prettier-ignore
  // @ts-expect-error target is web-only
  {label: 'Close', icon: 'close', target: '_blank'},
  // prettier-ignore
  // @ts-expect-error rel is web-only
  {label: 'Close', icon: 'close', rel: 'noopener'},
];
