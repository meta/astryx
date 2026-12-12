// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Typeahead/BaseTypeahead.doc.mjs) with this library's additions (./BaseTypeahead.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   renderItem (render function; it returns web UI)
//   anchorRef (web element reference)
//   inputXStyle (web styling input)
//   xstyle (web styling input)
//   inputTabIndex (web tab order (a legacy alias of tabIndex); touch platforms have no tab index)
//   onKeyDown (callback argument: DOM event)
//   menu (type "BaseTypeaheadMenu" has no portable definition yet)
//   handleRef (web element reference)
//   inputId (legacy alias of the web id; the base id is the field identifier here)
//   ariaDescribedBy (web described-by reference; React Native has no described-by relation)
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
import type {TypeaheadValue} from '../Typeahead/internal/searchSource';
import type {SearchSource} from '../internal/searchSource';

/** BaseTypeahead core contract: shared by iOS and Android. */
export interface BaseTypeaheadCoreProps extends AstryxSharedBaseProps {
  /** Data source providing search and bootstrap methods. `search(query, context)` may call `context.update(items)` to show matches it already has before it returns; the value it returns is the final list, and every list after the first for a query keeps the shown rows first and adds new rows after them. */
  searchSource: SearchSource;
  /** Currently selected item. */
  value: TypeaheadValue;
  /** Called when the selection changes. */
  onChange: (item: TypeaheadValue) => void;
  /** Input placeholder text. */
  placeholder?: string;
  /** Show bootstrap results on focus before typing. */
  hasEntriesOnFocus?: boolean;
  /** Maximum dropdown items to display. */
  maxMenuItems?: number;
  /** Requested dropdown width in pixels before viewport clamping. */
  menuWidth?: number;
  /** Minimum query length before the search source is queried. Below it no search runs and the menu stays closed. */
  minQueryLength?: number;
  /** Content shown when the query matched nothing. Takes a ReactNode, so the dead end can carry a link or a create row. Announced in a polite live region as the text it renders, read from the DOM; aria-hidden parts stay out of both, and content that renders no text announces nothing. null counts as not given, like undefined, and falls through to the default; pass an empty string to render nothing. */
  emptySearchText?: string;
  /** Whether the input is disabled. */
  isDisabled?: boolean;
  /** Keep a disabled input focusable with aria-disabled and readOnly so a caller-owned disabled reason remains discoverable. It blocks text entry, opening the results and picking a result, also from results that were open before it applied; Escape or Tab still closes them. */
  isFocusableDisabled?: boolean;
  /** Auto-focus the input on mount. */
  hasAutoFocus?: boolean;
  /** Debounce delay in ms before triggering search. Set to 0 for synchronous sources, and for a source that shows local matches through `context.update` and delays its own server request. */
  debounceMs?: number;
  /** Size used to scale dropdown option padding. */
  size?: 'sm' | 'md' | 'lg';
  /** Callback fired when the search query text changes. */
  onChangeQuery?: (query: string) => void;
  /** Callback when the dropdown opens or closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Legacy input-specific alias for native aria-labelledby. When provided, it takes precedence; otherwise the native attribute is preserved. */
  ariaLabelledBy?: string;
}

export const BASE_TYPEAHEAD_CONTRACT: ContractData = {
  name: 'BaseTypeahead',
  baseTarget: 'control',
  core: {
    searchSource: {kind: 'named', required: true},
    value: {kind: 'named', required: true},
    onChange: {kind: 'fn', required: true},
    placeholder: {kind: 'string', required: false, default: 'Search…'},
    hasEntriesOnFocus: {kind: 'boolean', required: false, default: false},
    maxMenuItems: {kind: 'number', required: false, default: 10},
    menuWidth: {kind: 'number', required: false},
    minQueryLength: {kind: 'number', required: false, default: 1},
    emptySearchText: {
      kind: 'string',
      required: false,
      default: 'No results found',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
    isFocusableDisabled: {kind: 'boolean', required: false, default: false},
    hasAutoFocus: {kind: 'boolean', required: false, default: false},
    debounceMs: {kind: 'number', required: false, default: 150},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    onChangeQuery: {kind: 'fn', required: false},
    onOpenChange: {kind: 'fn', required: false},
    ariaLabelledBy: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'renderItem',
    'anchorRef',
    'inputXStyle',
    'xstyle',
    'inputTabIndex',
    'onKeyDown',
    'menu',
    'handleRef',
    'inputId',
    'ariaDescribedBy',
  ],
  divergesFromUpstream: [],
  typeOverrides: ['searchSource', 'value', 'onChange'],
};
