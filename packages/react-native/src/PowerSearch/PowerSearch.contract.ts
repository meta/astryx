// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/PowerSearch/PowerSearch.doc.mjs) with this library's additions (./PowerSearch.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   handleRef (web element reference)
//   onFocus (callback argument: DOM event)
//   onBlur (callback argument: DOM event)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides:
//   resultCount (doc type replaced by `string`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the control.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

export interface PowerSearchEnumValue {
  value: string;
  label: string;
}

export interface PowerSearchValueType {
  /** What the value editor asks for: free text, or one of `values`. */
  type: 'string' | 'enum';
  values?: ReadonlyArray<PowerSearchEnumValue>;
}

export interface PowerSearchOperator {
  key: string;
  label: string;
  value: PowerSearchValueType;
}

export interface PowerSearchField {
  key: string;
  label: string;
  defaultOperator?: string;
  operators: ReadonlyArray<PowerSearchOperator>;
}

export interface PowerSearchConfig {
  name: string;
  fields: ReadonlyArray<PowerSearchField>;
}

export interface PowerSearchFilterValue {
  type: 'string' | 'enum';
  value: string;
}

export interface PowerSearchFilter {
  field: string;
  operator: string;
  value: PowerSearchFilterValue;
  /** A filter the person cannot remove or edit (core `PowerSearchFilter.isReadOnly`): its token has no remove control, its sheet row is plain, and Clear all keeps it. */
  isReadOnly?: boolean;
}

/** PowerSearch core contract: shared by iOS and Android. */
export interface PowerSearchCoreProps extends AstryxSharedBaseProps {
  /** Configuration defining available fields, operators, and their value types. */
  config: PowerSearchConfig;
  /** Currently active filters. */
  filters: ReadonlyArray<PowerSearchFilter>;
  /** Called when filters change. changeType is 'add', 'edit', or 'remove'. index is the affected filter's position. */
  onChange: (
    filters: ReadonlyArray<PowerSearchFilter>,
    changeType: 'add' | 'edit' | 'remove',
    index: number,
  ) => void;
  /** Accessible label for the search input. */
  label?: string;
  /** Visually hides the label while keeping it accessible. */
  isLabelHidden?: boolean;
  /** Placeholder text shown when no filters are selected. */
  placeholder?: string;
  /** Auto-focus the input on mount. */
  hasAutoFocus?: boolean;
  /** Show a clear-all button that removes every editable filter. Read-only filters stay. */
  hasClear?: boolean;
  /** Prevent adding, editing, or removing filters. */
  isReadOnly?: boolean;
  /** Disables the entire component. */
  isDisabled?: boolean;
  /** Explains why the search is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the input focusable via aria-disabled (input stays blocked). Use this instead of wrapping a disabled PowerSearch in Tooltip. Disabled controls swallow the hover events an external Tooltip needs. */
  disabledMessage?: string;
  /** Validation status object with type and optional message. */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** Icon to display at the start of the input, before any filter tokens. Forwarded to the internal Tokenizer. Accepts a semantic icon name, an SVG icon component, or a ReactNode directly. */
  startIcon?: IconName;
  /** How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing. */
  statusVariant?: 'attached' | 'detached';
  /** Max character length for filter value display in tokens. */
  maxTokenLength?: number;
  /** Maximum number of items displayed in the operator dropdown. */
  maxOperatorMenuItems?: number;
  /** Max ranked results for a non-empty query. Does not affect a field value editor. Browsing with an empty query shows up to 1,000 fields. */
  maxSearchResults?: number;
  /** Maximum width for the operator/value dropdown menu in pixels. */
  menuWidth?: number;
  /** Label for the save button in the edit popover. */
  popoverSaveButtonLabel?: string;
  /** IANA zone a date-only date_absolute value, and each absolute part of a date_range, is read and written in: the day shows, edits and stores (as that midnight) in it; unset, a day is its UTC day. A date_absolute with isDateOnly: false shows and edits its date and time in it; unset, in the viewer's zone. E.g. "America/New_York". Date values are written in the InternationalizationProvider calendar, such as calendar="persian"; filter values stay Unix seconds. */
  timezoneID?: string;
  /** Content to display at the end of the input row. Useful for action buttons or other controls. */
  endContent?: React.ReactNode;
  /** Number of results matching the current filters. When a number, formatted as "N results". When a string, displayed as-is. Changes are announced to screen readers via a polite live region. */
  resultCount?: string;
  /** Size of the search input and tokens. */
  size?: 'sm' | 'md' | 'lg';
  /** Controls how tokens overflow when the container is too narrow. Forwarded to Tokenizer. */
  tokenOverflowBehavior?: 'none' | 'unfocusedInline' | 'unfocusedLayer';
  /** How the field presents filter editing. adaptive (the default) uses the bottom sheet on compact touch screens and the popover otherwise, resolved the same way Selector resolves it; the server render and the hydrating render are the popover. popover is the tokenizer field with its typeahead and the editor popover on every device. bottom-sheet makes the whole field, on every device, one trigger showing display-only filter tokens: it opens a Filters sheet listing the filters as rows that edit or remove a filter, with Add filter, Done, and Clear all (which asks first and keeps read-only filters); an Add filter sheet with the fields (or the content search with inline suggestions) opens above it, and a value step that stages operator → value and confirms from its footer opens above that. Dismissing a step reveals the one beneath. The flow edits a draft: adding, editing and removing filters and Clear all change the draft, and onChange is called when Done applies it, once per edit in order; dismissing the flow with a changed draft asks before discarding it. List values edit through the Tokenizer's own sheet. In the sheet presentation menuWidth and tokenOverflowBehavior have no surface to act on and warn in development. Pass presentation="popover" to keep the tokenizer field and the editor popover on every device. */
  presentation?: 'popover' | 'bottom-sheet' | 'adaptive';
}

export const POWER_SEARCH_CONTRACT: ContractData = {
  name: 'PowerSearch',
  baseTarget: 'control',
  core: {
    config: {kind: 'named', required: true},
    filters: {kind: 'array', required: true},
    onChange: {kind: 'fn', required: true},
    label: {kind: 'string', required: false, default: 'Search'},
    isLabelHidden: {kind: 'boolean', required: false, default: true},
    placeholder: {kind: 'string', required: false, default: 'Search...'},
    hasAutoFocus: {kind: 'boolean', required: false, default: false},
    hasClear: {kind: 'boolean', required: false, default: true},
    isReadOnly: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    status: {kind: 'record', required: false},
    startIcon: {kind: 'icon', required: false},
    statusVariant: {
      kind: 'enum',
      required: false,
      values: ['attached', 'detached'],
      default: 'attached',
    },
    maxTokenLength: {kind: 'number', required: false, default: 40},
    maxOperatorMenuItems: {kind: 'number', required: false, default: 10},
    maxSearchResults: {kind: 'number', required: false, default: 10},
    menuWidth: {kind: 'number', required: false},
    popoverSaveButtonLabel: {kind: 'string', required: false, default: 'Apply'},
    timezoneID: {kind: 'string', required: false},
    endContent: {kind: 'content', required: false},
    resultCount: {kind: 'string', required: false},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    tokenOverflowBehavior: {
      kind: 'enum',
      required: false,
      values: ['none', 'unfocusedInline', 'unfocusedLayer'],
      default: 'none',
    },
    presentation: {
      kind: 'enum',
      required: false,
      values: ['popover', 'bottom-sheet', 'adaptive'],
      default: 'adaptive',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['handleRef', 'onFocus', 'onBlur', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: ['resultCount'],
};
