// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/MultiSelector/MultiSelector.doc.mjs) with this library's additions (./MultiSelector.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   changeAction (callback returns a value; only void callbacks are portable today)
//   formatValue (callback returns a value; only void callbacks are portable today)
//   htmlName (HTML attribute)
//   renderOption (render function; it returns web UI)
//   width (CSS length)
//   renderTrigger (render function; it returns web UI)
//   handleRef (web element reference)
//   onClick (callback argument: DOM event)
//   onFocus (callback argument: DOM event)
//   onKeyDown (callback argument: DOM event)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// diverges from upstream: none
// type overrides:
//   options (doc type replaced by `ReadonlyArray<MultiSelectorOption>`, DECISIONS A5)
//   onChange (doc type replaced by `(value: string[], change: MultiSelectorChangeArg) => void`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   MultiSelectorChangeArg (src/MultiSelector/internal/change)
// forwarded handle: none
// Base props attach to the trigger.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';
import type {MultiSelectorChangeArg} from '../MultiSelector/internal/change';

export interface MultiSelectorOption {
  value: string;
  label?: string;
  disabled?: boolean;
}

/** MultiSelector core contract: shared by iOS and Android. */
export interface MultiSelectorCoreProps extends AstryxSharedBaseProps {
  /** Label text for accessibility. */
  label: string;
  /** Array of items: strings, objects with value/label/icon/disabled, dividers, or sections. An option may carry `action`: one node — an IconButton, a Button, a menu trigger — the caller renders and names. Once any option does, the popup is a grid whose rows pair the option with its action: Up/Down move rows, the inline-end arrow reaches the action, Enter fires it, pointer and touch press it directly, and pressing it never changes the selection. */
  options: ReadonlyArray<MultiSelectorOption>;
  /** Currently selected values. */
  value: ReadonlyArray<string>;
  /** Called when the selection changes. A creation (hasCreate) arrives with `{type: "create", query}` as the second argument and the query appended to value; the caller adds the matching option in that same update. Every other change passes no descriptor, so a one-argument handler keeps working. */
  onChange: (
    value: ReadonlyArray<string>,
    change: MultiSelectorChangeArg,
  ) => void;
  /** Placeholder text shown when no value is selected. */
  placeholder?: string;
  /** Size variant for the selector. */
  size?: 'sm' | 'md' | 'lg';
  /** Visual trigger style. input is the bordered input treatment for forms; secondary matches the secondary buttons of the active theme (borderless and neutral-filled by default) for navs and toolbars; ghost is borderless and transparent, matching ghost buttons for toolbar usage. */
  variant?: 'input' | 'secondary' | 'ghost';
  /** How to display selected items in the trigger. */
  triggerDisplay?: 'count' | 'labels' | 'badges';
  /** Maximum badges to show before "+N". Only for triggerDisplay="badges". */
  maxBadges?: number;
  /** Whether to show a select-all checkbox. */
  hasSelectAll?: boolean;
  /** Label for the select-all checkbox. */
  selectAllLabel?: string;
  /** Whether to show a search input for filtering options. As the user types, the match count (or "No results found") is announced to screen readers via a polite live region. The search field has built-in affordances: a leading magnifier icon and, once a query is typed, a trailing clear (✕) button that resets the query and returns focus to the input. */
  hasSearch?: boolean;
  /** Placeholder text for the search input. */
  searchPlaceholder?: string;
  /** Content shown in the dropdown panel when there are no options to show, and announced in a polite live region when the panel opens. The announcement is the text this content renders, read from the DOM, so an element is announced as written and aria-hidden parts are left out of both. Not shown while isLoading. */
  emptyText?: string;
  /** Content shown in the dropdown panel when a search query matches no options, and announced in a polite live region at the same time. The announcement is the text this content renders, read from the DOM, so an element is announced as written and aria-hidden parts are left out of both. */
  emptySearchText?: string;
  /** With hasSearch, offers a `Create "<query>"` row first in the list when the typed text equals no option label under the search’s case-insensitive matching. Picking it, or Enter with nothing highlighted, calls onChange with the query appended to value and a `{type: "create", query}` descriptor, then clears the search; the caller must add an option for the new value in that update. Nothing is offered while isLoading. Without hasSearch it warns in development and offers nothing. */
  hasCreate?: boolean;
  /** Disables the selector. */
  isDisabled?: boolean;
  /** Makes the selector read-only: the selected values stay visible, focusable, and included in form submission, and retain their combobox identity with aria-readonly. The selection surface, clear action, and disclosure indicator are removed. Unlike isDisabled, the control is not dimmed. isDisabled takes precedence when both are set. */
  isReadOnly?: boolean;
  /** Explains why the selector is disabled. With isDisabled, shows the reason as a tooltip on hover and keyboard focus of the trigger, which stays focusable (aria-disabled) like every disabled selector; activation stays blocked. Use this instead of wrapping a disabled MultiSelector in Tooltip. */
  disabledMessage?: string;
  /** Visually hides the label while keeping it accessible. */
  isLabelHidden?: boolean;
  /** Helper text displayed below the label. */
  description?: string;
  /** Marks the field as optional. */
  isOptional?: boolean;
  /** Marks the field as required. */
  isRequired?: boolean;
  /** Shows a loading spinner in the trigger. */
  isLoading?: boolean;
  /** Validation status with an optional message. */
  status?: {type: 'error' | 'warning' | 'success'; message?: string};
  /** How the status message is placed relative to the input. attached overlaps directly below the bordered input and is only valid for the input variant; secondary and ghost selectors detach attached status messages by default. Use tooltip for compact toolbar controls. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
  /** Which edge of the option row carries the checkbox. end pushes it to the far edge of the row, including on the select-all row. */
  indicatorPosition?: 'start' | 'end';
  /** How the option list is presented. adaptive uses a bottom sheet on compact touch screens and an anchored popover otherwise. */
  presentation?: 'popover' | 'bottom-sheet' | 'adaptive';
  /** Icon displayed at the start of the selector trigger. */
  startIcon?: IconName;
  /** Shows a clear button when values are selected. */
  hasClear?: boolean;
  /** Whether the dropdown starts open on mount. */
  isDefaultOpen?: boolean;
  /** Called whenever the panel opens or closes, however it happened: the trigger, the keyboard, a light dismiss, Escape, or the handle. */
  onOpenChange?: (isOpen: boolean) => void;
}

export const MULTI_SELECTOR_CONTRACT: ContractData = {
  name: 'MultiSelector',
  baseTarget: 'trigger',
  core: {
    label: {kind: 'string', required: true},
    options: {kind: 'array', required: true},
    value: {kind: 'array', required: true},
    onChange: {kind: 'fn', required: true},
    placeholder: {kind: 'string', required: false, default: 'Select...'},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    variant: {
      kind: 'enum',
      required: false,
      values: ['input', 'secondary', 'ghost'],
      default: 'input',
    },
    triggerDisplay: {
      kind: 'enum',
      required: false,
      values: ['count', 'labels', 'badges'],
      default: 'count',
    },
    maxBadges: {kind: 'number', required: false, default: 3},
    hasSelectAll: {kind: 'boolean', required: false},
    selectAllLabel: {kind: 'string', required: false, default: 'Select all'},
    hasSearch: {kind: 'boolean', required: false},
    searchPlaceholder: {kind: 'string', required: false, default: 'Search...'},
    emptyText: {kind: 'string', required: false, default: 'No options'},
    emptySearchText: {
      kind: 'string',
      required: false,
      default: 'No results found',
    },
    hasCreate: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false},
    isReadOnly: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    isLabelHidden: {kind: 'boolean', required: false},
    description: {kind: 'string', required: false},
    isOptional: {kind: 'boolean', required: false},
    isRequired: {kind: 'boolean', required: false},
    isLoading: {kind: 'boolean', required: false},
    status: {kind: 'record', required: false},
    statusVariant: {
      kind: 'enum',
      required: false,
      values: ['attached', 'detached', 'tooltip'],
    },
    indicatorPosition: {
      kind: 'enum',
      required: false,
      values: ['start', 'end'],
      default: 'start',
    },
    presentation: {
      kind: 'enum',
      required: false,
      values: ['popover', 'bottom-sheet', 'adaptive'],
      default: 'popover',
    },
    startIcon: {kind: 'icon', required: false},
    hasClear: {kind: 'boolean', required: false, default: false},
    isDefaultOpen: {kind: 'boolean', required: false, default: false},
    onOpenChange: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'changeAction',
    'formatValue',
    'htmlName',
    'renderOption',
    'width',
    'renderTrigger',
    'handleRef',
    'onClick',
    'onFocus',
    'onKeyDown',
    'containerXstyle',
    'containerClassName',
    'containerStyle',
    'controlXstyle',
    'controlClassName',
    'controlStyle',
  ],
  divergesFromUpstream: [],
  typeOverrides: ['options', 'onChange'],
};
