// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for AlertDialog (rn-library.md section 4). No runtime.
import type {AlertDialogProps} from './AlertDialog';

const base = {
  isOpen: true,
  onOpenChange: (isOpen: boolean) => isOpen,
  title: 'Delete?',
  description: 'Gone for good.',
  actionLabel: 'Delete',
  onAction: () => undefined,
};

export const accepted: AlertDialogProps[] = [
  base,
  {
    ...base,
    cancelLabel: 'Keep',
    actionVariant: 'primary',
    isActionLoading: true,
    isInline: true,
    id: 'a',
    isHidden: false,
  },
];

// The actions list: a choice per action, then Cancel.
export const actionsList: AlertDialogProps[] = [
  {
    isOpen: true,
    onOpenChange: () => undefined,
    actions: [
      {label: 'Delete', variant: 'destructive', onClick: () => undefined},
    ],
  },
  {
    isOpen: true,
    onOpenChange: () => undefined,
    title: 'Discard draft?',
    description: 'It is not saved.',
    cancelLabel: 'Keep',
    actions: [
      {label: 'Discard', onPress: () => undefined},
      {label: 'Save', onClick: () => undefined},
    ],
    id: 'a',
  },
];

export const rejected: AlertDialogProps[] = [
  // prettier-ignore
  // @ts-expect-error the actions list has no single action button
  {isOpen: true, onOpenChange: () => undefined, actions: [], actionLabel: 'Delete'},
  // prettier-ignore
  // @ts-expect-error title is required
  {isOpen: true, onOpenChange: base.onOpenChange, description: 'x', actionLabel: 'x', onAction: base.onAction},
  // prettier-ignore
  // @ts-expect-error onAction is required
  {isOpen: true, onOpenChange: base.onOpenChange, title: 'x', description: 'x', actionLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error actionVariant is Button's closed variant set (typeOverrides)
  {...base, actionVariant: 'link'},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {...base, width: 400},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {...base, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {...base, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {...base, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {...base, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {...base, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a platform override
  {...base, accessibilityLabel: 'x'},
];
