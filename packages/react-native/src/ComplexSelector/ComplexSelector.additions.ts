// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ComplexSelector (rn-library.md section 4; authored by A §1.2: upstream has no components/ComplexSelector.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ComplexSelector',
  doc: {file: 'ComplexSelector/ComplexSelector', component: 'ComplexSelector'},
  /** The trigger element (the combobox); `id`/`isHidden` land on it. */
  baseTarget: 'trigger',
  webOnly: {
    disabledMessage: 'new in core 0.7.17; not offered here yet',
  },
  typeOverrides: {
    /** core's generic `Value` has no portable form; the string arm is kept (DECISIONS I2). */
    value: 'string',
    onChange: '(value: string) => void',
    /** core's render function returns web UI; plain content here, value/onChange/close reach it through the folder's useComplexSelectorContext(). */
    children: 'ReactNode',
  },
  slots: {
    children: 'content',
    triggerLabel: 'text',
    placeholder: 'text',
    startIcon: 'icon',
  },
  sameMeaning: {children: "the component's content, as on the web"},
};
