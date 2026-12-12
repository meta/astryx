// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Typeahead/Typeahead.doc.mjs) with this library's additions (./Typeahead.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   renderItem (render function; it returns web UI)
//   menu (type "BaseTypeaheadMenu" has no portable definition yet)
//   handleRef (web element reference)
//   width (CSS length)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// diverges from upstream: none
// type overrides:
//   searchSource (doc type replaced by `SearchSource`, DECISIONS A5)
//   value (doc type replaced by `TypeaheadValue`, DECISIONS A5)
//   onChange (doc type replaced by `(item: TypeaheadValue) => void`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   SearchSource (src/internal/searchSource)
//   TypeaheadValue (src/Typeahead/internal/searchSource)
// forwarded handle: InputHandle on the control (DECISIONS A6)
// Base props attach to the control.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';
import type {TypeaheadValue} from '../Typeahead/internal/searchSource';
import type {SearchSource} from '../internal/searchSource';

/** Typeahead core contract: shared by iOS and Android. */
export interface TypeaheadCoreProps extends AstryxSharedBaseProps {
  /** Accessible label for the input. */
  label: string;
  /** Data source providing search and bootstrap methods. `search(query, context)` may call `context.update(items)` to show matches it already has before it returns; the value it returns is the final list, and every list after the first for a query keeps the shown rows first and adds new rows after them. */
  searchSource: SearchSource;
  /** Currently selected item, or null if nothing is selected. */
  value: TypeaheadValue;
  /** Called when the selection changes. */
  onChange: (item: TypeaheadValue) => void;
  /** Input placeholder text. */
  placeholder?: string;
  /** Show bootstrap results on focus before typing. */
  hasEntriesOnFocus?: boolean;
  /** Show clear button to deselect the current value. */
  hasClear?: boolean;
  /** Disables the input. The field keeps its tab stop: it is announced as disabled (aria-disabled), is read-only, and opens and picks nothing. */
  isDisabled?: boolean;
  /** Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus, and the reason describes the field (activation stays blocked). Use this instead of wrapping a disabled Typeahead in Tooltip, so the reason is attached to the field itself. */
  disabledMessage?: string;
  /** Maximum number of dropdown items to display. */
  maxMenuItems?: number;
  /** Minimum query length before the search source is queried. Below it no search runs and the menu stays closed. */
  minQueryLength?: number;
  /** Validation status object with type and message for error/warning/success states. */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip reveals the message in an info-tip button. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
  /** Visually hides the label while keeping it accessible. */
  isLabelHidden?: boolean;
  /** Helper text displayed below the label. */
  description?: string;
  /** Marks the field as required. */
  isRequired?: boolean;
  /** Shows an optional indicator on the label. */
  isOptional?: boolean;
  /** Tooltip text shown on the label. */
  labelTooltip?: string;
  /** Content shown when the query matched nothing. Takes a ReactNode, so the dead end can carry a link or a create row. Announced in a polite live region as the text it renders, read from the DOM; aria-hidden parts stay out of both, and content that renders no text announces nothing. null counts as not given, like undefined, and falls through to the default; pass an empty string to render nothing. */
  emptySearchText?: string;
  /** Auto-focus the input on mount. */
  hasAutoFocus?: boolean;
  /** Input and token size. */
  size?: 'sm' | 'md' | 'lg';
  /** Debounce delay in ms before triggering search. Set to 0 for synchronous sources, and for a source that shows local matches through `context.update` and delays its own server request. */
  debounceMs?: number;
  /** Callback fired when the search query text changes. */
  onChangeQuery?: (query: string) => void;
  /** Callback when the dropdown opens or closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** SVG icon component displayed at the start of the input. */
  startIcon?: IconName;
}

export const TYPEAHEAD_CONTRACT: ContractData = {
  name: 'Typeahead',
  baseTarget: 'control',
  core: {
    label: {kind: 'string', required: true},
    searchSource: {kind: 'named', required: true},
    value: {kind: 'named', required: true},
    onChange: {kind: 'fn', required: true},
    placeholder: {kind: 'string', required: false},
    hasEntriesOnFocus: {kind: 'boolean', required: false, default: false},
    hasClear: {kind: 'boolean', required: false, default: true},
    isDisabled: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    maxMenuItems: {kind: 'number', required: false, default: 10},
    minQueryLength: {kind: 'number', required: false, default: 1},
    status: {kind: 'record', required: false},
    statusVariant: {
      kind: 'enum',
      required: false,
      values: ['attached', 'detached', 'tooltip'],
      default: 'attached',
    },
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    labelTooltip: {kind: 'string', required: false},
    emptySearchText: {
      kind: 'string',
      required: false,
      default: 'No results found',
    },
    hasAutoFocus: {kind: 'boolean', required: false, default: false},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    debounceMs: {kind: 'number', required: false, default: 150},
    onChangeQuery: {kind: 'fn', required: false},
    onOpenChange: {kind: 'fn', required: false},
    startIcon: {kind: 'icon', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'renderItem',
    'menu',
    'handleRef',
    'width',
    'containerXstyle',
    'containerClassName',
    'containerStyle',
    'controlXstyle',
    'controlClassName',
    'controlStyle',
  ],
  divergesFromUpstream: [],
  typeOverrides: ['searchSource', 'value', 'onChange'],
};
