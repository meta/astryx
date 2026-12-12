// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Selector/Selector.doc.mjs) with this library's additions (./Selector.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   htmlName (HTML attribute)
//   renderOption (render function; it returns web UI)
//   renderValue (render function; it returns web UI)
//   presentation (web presentation choice; native platforms use their own control (FR11))
//   width (CSS length)
//   onClick (callback argument: DOM event)
//   onFocus (callback argument: DOM event)
//   onKeyDown (callback argument: DOM event)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// diverges from upstream:
//   startIcon (icon slot declared ahead of upstream, DECISIONS A1)
//   emptyText (text slot declared ahead of upstream (core: ReactNode); the words are drawn and announced, DECISIONS A1)
//   emptySearchText (text slot declared ahead of upstream (core: ReactNode); the words are drawn and announced, DECISIONS A1)
// type overrides: none
// checkContract warnings:
//   Selector: "menuStyle" has different values on ios and android; allowed in platform-scoped types, never in a merged type
// contract types renamed:
//   SelectorOption → SelectorOptionData (SelectorOption is a catalog name; rn-library.md section 5)
// forwarded handle: none
// Base props attach to the trigger.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

export interface SelectorOptionData {
  value: string;
  label?: string;
  disabled?: boolean;
}

/** Selector core contract: shared by iOS and Android. */
export interface SelectorCoreProps extends AstryxSharedBaseProps {
  /** Label text for accessibility. */
  label: string;
  /** Array of items: strings, objects with value/label/description/icon/disabled, dividers ({type: "divider"}), or sections ({type: "section", title, options}). */
  options: ReadonlyArray<SelectorOptionData>;
  /** Currently selected value. */
  value?: string;
  /** Callback fired when the selection changes. */
  onChange?: (value: string) => void;
  /** Shows a clear (×) button when a value is selected. When true, onChange also accepts null to signal the user cleared the selection. */
  hasClear?: boolean;
  /** Whether to show a search input for filtering options. As the user types, the match count (or "No results found") is announced to screen readers via a polite live region. The search field has built-in affordances: a leading magnifier icon and, once a query is typed, a trailing clear (✕) button that resets the query and returns focus to the input. */
  hasSearch?: boolean;
  /** Placeholder text for the search input. */
  searchPlaceholder?: string;
  /** Content shown in the dropdown panel when there are no options to show, and announced in a polite live region when the panel opens. The announcement is the text this content renders, read from the DOM, so an element is announced as written and aria-hidden parts are left out of both. Not shown while isLoading. */
  emptyText?: string;
  /** Content shown in the dropdown panel when a search query matches no options, and announced in a polite live region at the same time. The announcement is the text this content renders, read from the DOM, so an element is announced as written and aria-hidden parts are left out of both. */
  emptySearchText?: string;
  /** Placeholder text shown when no value is selected. */
  placeholder?: string;
  /** Size variant for the selector. */
  size?: 'sm' | 'md' | 'lg';
  /** Visual trigger style. input is the bordered input treatment for forms; secondary matches the secondary buttons of the active theme (borderless and neutral-filled by default) for navs and toolbars; ghost is borderless and transparent, matching ghost buttons for toolbar usage. */
  variant?: 'input' | 'secondary' | 'ghost';
  /** Disables the selector. */
  isDisabled?: boolean;
  /** Makes the selector read-only: the selected value stays visible, focusable, and included in form submission, and retains its combobox identity with aria-readonly. The selection surface, clear action, and disclosure indicator are removed. Unlike isDisabled, the control is not dimmed. isDisabled takes precedence when both are set. */
  isReadOnly?: boolean;
  /** Explains why the selector is disabled. With isDisabled, shows the reason as a tooltip on hover and keyboard focus of the trigger, which stays focusable (aria-disabled) like every disabled selector; activation stays blocked. Use this instead of wrapping a disabled Selector in Tooltip. */
  disabledMessage?: string;
  /** Visually hides the label while keeping it accessible. */
  isLabelHidden?: boolean;
  /** Helper text displayed below the label. */
  description?: string;
  /** Marks the field as optional. */
  isOptional?: boolean;
  /** Marks the field as required. */
  isRequired?: boolean;
  /** Validation status with an optional message. */
  status?: {type: 'error' | 'warning' | 'success'; message?: string};
  /** How the status message is placed relative to the input. attached overlaps directly below the bordered input and is only valid for the input variant; secondary and ghost selectors detach attached status messages by default. Use tooltip for compact toolbar controls. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
  /** Which logical edge of the option row carries a rendered selection mark. An empty mark consumes no space, so selected and unselected labels may shift or have different available width. end is the house convention shared with Typeahead and CommandPalette. */
  indicatorPosition?: 'start' | 'end';
  /** Icon displayed at the start of the selector trigger. */
  startIcon?: IconName;
  /** Shows a loading spinner in the trigger. */
  isLoading?: boolean;
}

/** Selector ios contract: offered only in the ios view. */
export interface SelectorIOSProps {
  /** How the options open: `pullDown` under the control, `popUp` over it, as UIKit pop-up and pull-down buttons do; a short plain list opens as the system menu. Unset: under the control. */
  menuStyle?: 'popUp' | 'pullDown';
}

/** Selector android contract: offered only in the android view. */
export interface SelectorAndroidProps {
  /** How the options open: `dropdown` under the control, as a Material exposed dropdown menu; `bottomSheet` in a bottom sheet. Unset: under the control. */
  menuStyle?: 'dropdown' | 'bottomSheet';
}

export const SELECTOR_CONTRACT: ContractData = {
  name: 'Selector',
  baseTarget: 'trigger',
  core: {
    label: {kind: 'string', required: true},
    options: {kind: 'array', required: true},
    value: {kind: 'string', required: false},
    onChange: {kind: 'fn', required: false},
    hasClear: {kind: 'boolean', required: false, default: false},
    hasSearch: {kind: 'boolean', required: false, default: false},
    searchPlaceholder: {kind: 'string', required: false, default: 'Search...'},
    emptyText: {kind: 'string', required: false, default: 'No options'},
    emptySearchText: {
      kind: 'string',
      required: false,
      default: 'No results found',
    },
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
    isDisabled: {kind: 'boolean', required: false, default: false},
    isReadOnly: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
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
      default: 'end',
    },
    startIcon: {kind: 'icon', required: false},
    isLoading: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: ['menuStyle'], android: ['menuStyle']},
  projections: {},
  webOnly: [
    'htmlName',
    'renderOption',
    'renderValue',
    'presentation',
    'width',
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
  divergesFromUpstream: ['startIcon', 'emptyText', 'emptySearchText'],
  typeOverrides: [],
};
