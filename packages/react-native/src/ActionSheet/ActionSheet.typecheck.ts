// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ActionSheet (rn-library.md section 4). No runtime.
import type {ActionSheetProps} from './ActionSheet';

const close = (_isOpen: boolean) => undefined;

export const accepted: ActionSheetProps[] = [
  {
    isOpen: true,
    onOpenChange: close,
    actions: [
      {
        label: 'Discard Draft',
        variant: 'destructive',
        onClick: () => undefined,
      },
    ],
  },
  {
    isOpen: false,
    onOpenChange: close,
    actions: [],
    title: 'Discard this draft?',
    description: 'It will not be saved.',
    cancelLabel: 'Keep Editing',
    id: 's',
    isHidden: false,
  },
];

export const rejected: ActionSheetProps[] = [
  // prettier-ignore
  // @ts-expect-error actions are required
  {isOpen: true, onOpenChange: close},
  // prettier-ignore
  // @ts-expect-error an action needs onClick
  {isOpen: true, onOpenChange: close, actions: [{label: 'Delete'}]},
  // prettier-ignore
  // @ts-expect-error variant is default or destructive
  {isOpen: true, onOpenChange: close, actions: [{label: 'Delete', onClick: () => undefined, variant: 'primary'}]},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {isOpen: true, onOpenChange: close, actions: [], style: {}},
];
