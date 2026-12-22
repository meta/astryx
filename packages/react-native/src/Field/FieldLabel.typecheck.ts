// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for FieldLabel (rn-library.md section 4). No runtime.
import type {FieldLabelProps} from './FieldLabel';

export const accepted: FieldLabelProps[] = [
  {label: 'Email'},
  {
    label: 'Plan',
    labelID: 'plan-label',
    description: 'Billed monthly',
    descriptionID: 'plan-help',
    isOptional: true,
    labelIcon: 'info',
    labelTooltip: 'x',
    isDisabled: true,
    isLabelHidden: false,
    id: 'l',
    isHidden: false,
  },
];

export const rejected: FieldLabelProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {labelID: 'x'},
  // prettier-ignore
  // @ts-expect-error inputID is web-only (RN labels cannot point at a control)
  {label: 'x', inputID: 'x'},
  // prettier-ignore
  // @ts-expect-error isGroupLabel is web-only (HTML element choice)
  {label: 'x', isGroupLabel: true},
  // prettier-ignore
  // @ts-expect-error description is words here (a text slot), not elements
  {label: 'x', description: {}},
  // prettier-ignore
  // @ts-expect-error labelIcon takes an icon name, not an element
  {label: 'x', labelIcon: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {label: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', accessibilityLabel: 'x'},
];
