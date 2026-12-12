// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for PowerSearch (rn-library.md section 4; authored by A §1.2: upstream has no components/PowerSearch.ts).
// Its contract is the `.contract.ts` beside it. core's config and filter types are not vendored; the records below
// are the portable part the doc and its playground show (string and enum values).
import type {PropMap, RNAdditions} from '../contract/additions';

const PowerSearchEnumValue: PropMap = {
  value: {type: {kind: 'string'}},
  label: {type: {kind: 'string'}},
};
const PowerSearchValueType: PropMap = {
  type: {
    type: {kind: 'enum', values: ['string', 'enum']},
    doc: 'What the value editor asks for: free text, or one of `values`.',
  },
  values: {
    type: {kind: 'array', of: {kind: 'named', name: 'PowerSearchEnumValue'}},
    optional: true,
  },
};
const PowerSearchOperator: PropMap = {
  key: {type: {kind: 'string'}},
  label: {type: {kind: 'string'}},
  value: {type: {kind: 'named', name: 'PowerSearchValueType'}},
};
const PowerSearchField: PropMap = {
  key: {type: {kind: 'string'}},
  label: {type: {kind: 'string'}},
  defaultOperator: {type: {kind: 'string'}, optional: true},
  operators: {
    type: {kind: 'array', of: {kind: 'named', name: 'PowerSearchOperator'}},
  },
};
const PowerSearchConfig: PropMap = {
  name: {type: {kind: 'string'}},
  fields: {
    type: {kind: 'array', of: {kind: 'named', name: 'PowerSearchField'}},
  },
};
const PowerSearchFilterValue: PropMap = {
  type: {type: {kind: 'enum', values: ['string', 'enum']}},
  value: {type: {kind: 'string'}},
};
const PowerSearchFilter: PropMap = {
  field: {type: {kind: 'string'}},
  operator: {type: {kind: 'string'}},
  value: {type: {kind: 'named', name: 'PowerSearchFilterValue'}},
  isReadOnly: {
    type: {kind: 'boolean'},
    optional: true,
    doc: 'A filter the person cannot remove or edit (core `PowerSearchFilter.isReadOnly`): its token has no remove control, its sheet row is plain, and Clear all keeps it.',
  },
};

export const additions: RNAdditions = {
  name: 'PowerSearch',
  /** The query TextInput: `id`/`isHidden` land on the typeable element. */
  baseTarget: 'control',
  types: {
    PowerSearchEnumValue,
    PowerSearchValueType,
    PowerSearchOperator,
    PowerSearchField,
    PowerSearchConfig,
    PowerSearchFilterValue,
    PowerSearchFilter,
  },
  typeOverrides: {
    /** core's `number | string` mixes kinds; the string ("displayed as-is") arm is kept (DECISIONS I2). */
    resultCount: 'string',
  },
  slots: {startIcon: 'icon', endContent: 'content'},
  /**
   * `presentation` is core's stable prop with core's default, 'adaptive' (main d34fe915): the touch sheet on a compact
   * touch screen, the anchored popover with a mouse or trackpad pointer or on a wide window.
   */
};
