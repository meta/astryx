// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Button (rn-library.md section 4). No runtime.
import type {ButtonProps} from './Button';

export const accepted: ButtonProps[] = [
  // React Native's accessibilityLabel and accessibilityHint (library additions): a distinct spoken name and result.
  {
    label: 'Approve',
    accessibilityLabel: "Approve Ana's request",
    accessibilityHint: 'Gives Ana edit access',
  },
  {label: 'Save'},
  {
    label: 'Save',
    variant: 'destructive',
    size: 'lg',
    elevation: 'high',
    isLoading: true,
    isInterruptible: true,
    isDisabled: false,
    icon: 'check',
    width: 'fill',
    tooltip: 'Save',
    onClick: () => undefined,
    href: 'https://example.com',
    id: 'b',
    isHidden: false,
  },
];

export const rejected: ButtonProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {variant: 'primary'},
  // prettier-ignore
  // @ts-expect-error variant is a closed set (theme-added names are upstream gap G10)
  {label: 'x', variant: 'link'},
  // prettier-ignore
  // @ts-expect-error width projects to content | fill, not a CSS length
  {label: 'x', width: '100%'},
  // prettier-ignore
  // @ts-expect-error onClick takes no event object
  {label: 'x', onClick: (event: {nativeEvent: unknown}) => event},
  // prettier-ignore
  // @ts-expect-error the icon slot takes an icon name, not an element
  {label: 'x', icon: {}},
  // onPress is the same press as onClick: either name type-checks
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error type is web-only
  {label: 'x', type: 'submit'},
  // prettier-ignore
  // @ts-expect-error name is web-only
  {label: 'x', name: 'n'},
  // prettier-ignore
  // @ts-expect-error value is web-only
  {label: 'x', value: 'v'},
  // prettier-ignore
  // @ts-expect-error form is web-only
  {label: 'x', form: 'f'},
  // prettier-ignore
  // @ts-expect-error isIconOnly is web-only (use IconButton)
  {label: 'x', isIconOnly: true},
  // prettier-ignore
  // @ts-expect-error children are web-only (label is the words)
  {label: 'x', children: 'Save'},
  // prettier-ignore
  // @ts-expect-error endContent is web-only
  {label: 'x', endContent: null},
  // prettier-ignore
  // @ts-expect-error clickAction is web-only (returns a promise)
  {label: 'x', clickAction: async () => undefined},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {label: 'x', as: 'a'},
  // prettier-ignore
  // @ts-expect-error target is web-only
  {label: 'x', target: '_blank'},
  // prettier-ignore
  // @ts-expect-error rel is web-only
  {label: 'x', rel: 'noopener'},
];
