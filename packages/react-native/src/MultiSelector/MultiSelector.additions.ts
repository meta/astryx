// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for MultiSelector (rn-library.md section 4; authored by A §1.2: upstream has no components/MultiSelector.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'MultiSelector',
  doc: {file: 'MultiSelector/MultiSelector', component: 'MultiSelector'},
  /** The trigger element (the combobox); `id`/`isHidden` land on it. */
  baseTarget: 'trigger',
  typeOverrides: {
    /** core's mixed array (strings, dividers, sections) has no portable form; option objects are kept (DECISIONS I2). */
    options: 'ReadonlyArray<MultiSelectorOption>',
    /** core's optional second argument parses as required; restated with an argument type that admits undefined. */
    onChange: '(value: string[], change: MultiSelectorChangeArg) => void',
  },
  types: {
    MultiSelectorOption: {
      value: {type: {kind: 'string'}},
      label: {type: {kind: 'string'}, optional: true},
      disabled: {type: {kind: 'boolean'}, optional: true},
    },
  },
  typeImports: {MultiSelectorChangeArg: 'MultiSelector/internal/change'},
  slots: {startIcon: 'icon', emptyText: 'text', emptySearchText: 'text'},
};
