// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Tokenizer/Tokenizer.doc.mjs) with this library's additions (./Tokenizer.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   renderToken (render function; it returns web UI)
//   renderItem (render function; it returns web UI)
//   htmlName (HTML attribute)
//   handleRef (web element reference)
//   menu (type "BaseTypeaheadMenu" has no portable definition yet)
//   onOpenChange (new in core 0.7.17; not offered here yet)
//   width (CSS length)
//   onFocus (callback argument: DOM event)
//   onBlur (callback argument: DOM event)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// diverges from upstream:
//   startIcon (icon slot declared ahead of upstream, DECISIONS A1)
// type overrides:
//   searchSource (doc type replaced by `TokenizerSearchSource`, DECISIONS A5)
//   value (doc type replaced by `TokenizerItem[]`, DECISIONS A5)
//   onChange (doc type replaced by `(items: TokenizerItem[], change: TokenizerChange) => void`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   TokenizerSearchSource (src/Tokenizer/TokenizerSearchSource)
// forwarded handle: none
// Base props attach to the control.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';
import type {TokenizerSearchSource} from '../Tokenizer/TokenizerSearchSource';

export interface TokenizerItem {
  id: string;
  label: string;
}

export interface TokenizerChange {
  type: 'add' | 'create' | 'remove' | 'reorder';
  item: TokenizerItem;
}

/** Tokenizer core contract: shared by iOS and Android. */
export interface TokenizerCoreProps extends AstryxSharedBaseProps {
  /** Accessible label for the input. */
  label: string;
  /** Data source providing search and bootstrap methods. `search(query, context)` may call `context.update(items)` to show matches it already has before it returns; the value it returns is the final list, and every list after the first for a query keeps the shown rows first and adds new rows after them. */
  searchSource: TokenizerSearchSource;
  /** Array of currently selected items. */
  value: ReadonlyArray<TokenizerItem>;
  /** Called when selection changes. The change argument includes the affected item and type ('add' | 'create' | 'remove' | 'reorder'). Additions and removals (including Backspace on an empty input) are announced to screen readers via a polite live region. */
  onChange: (
    items: ReadonlyArray<TokenizerItem>,
    change: TokenizerChange,
  ) => void;
  /** Input placeholder text. Only shown when no tokens are selected. */
  placeholder?: string;
  /** Maximum number of selections allowed. Input is hidden when the limit is reached. */
  maxEntries?: number;
  /** Show a clear-all button for bulk removal of all tokens. */
  hasClear?: boolean;
  /** Disables the input and all token interactions. The input keeps its tab stop: it is announced as disabled (aria-disabled), is read-only, and opens and picks nothing. With tokenOverflowBehavior="unfocusedLayer" and no disabledMessage, the input is natively disabled and out of the tab order. */
  isDisabled?: boolean;
  /** Explains why the tokenizer is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the input focusable via aria-disabled (input stays blocked). Use this instead of wrapping a disabled Tokenizer in Tooltip, so the reason is attached to the field itself. */
  disabledMessage?: string;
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
  /** Show bootstrap results on focus before typing. After a pick from that list, the input keeps focus and the list stays open with the next choice active, while another choice remains. */
  hasEntriesOnFocus?: boolean;
  /** Maximum number of search results to display. The hasCreate entry is offered on top of them, so a menu can show one more than this. */
  maxMenuItems?: number;
  /** Fixed dropdown width in pixels. The menu never shrinks below its anchor width. */
  menuWidth?: number;
  /** Minimum query length before the search source is queried. Below it no search runs, and the menu stays closed — unless hasCreate is set, in which case the "Create ..." entry is still offered, being derived from the typed text rather than fetched for it. */
  minQueryLength?: number;
  /** Content shown when the query matched nothing. Takes a ReactNode, so the dead end can carry a link or a create row. Announced in a polite live region as the text it renders, read from the DOM; aria-hidden parts stay out of both, and content that renders no text announces nothing. null counts as not given, like undefined, and falls through to the default; pass an empty string to render nothing. */
  emptySearchText?: string;
  /** Auto-focus the input on mount. */
  hasAutoFocus?: boolean;
  /** Input and token size. Inside an InputGroup the group's size applies instead. */
  size?: 'sm' | 'md' | 'lg';
  /** Debounce delay in ms before triggering search. Set to 0 for synchronous sources, and for a source that shows local matches through `context.update` and delays its own server request. */
  debounceMs?: number;
  /** Allow users to create new tokens from free-text input. When true, a "Create" option appears in the dropdown for typed text that doesn't match existing results. The onChange change type is 'create' for these items. */
  hasCreate?: boolean;
  /** Callback fired when the search query text changes. */
  onChangeQuery?: (query: string) => void;
  /** Icon to display at the start of the input, before any tokens. Accepts a semantic icon name, an SVG icon component, or a ReactNode directly. */
  startIcon?: IconName;
  /** Content to display at the end of the input row. Useful for buttons, result counts, or other controls. */
  endContent?: React.ReactNode;
  /** Controls how tokens overflow when the container is too narrow. */
  tokenOverflowBehavior?: 'none' | 'unfocusedInline' | 'unfocusedLayer';
  /** How the field presents its choices. adaptive (the default) uses the bottom sheet on compact touch screens and the popover otherwise, resolved the same way Selector resolves it; the server render and the hydrating render are the popover. popover is the inline combobox with its anchored suggestion menu on every device. bottom-sheet replaces it on every device with a field showing the selected tokens, whose trigger opens one tall modal sheet: a search row on top, full-width checkbox rows that keep their place while the sheet is open, a Create row with hasCreate, and a footer pinned in every state with a confirmed Clear all and Save; the sheet edits a draft, so onChange fires once, when Save commits it, and a swipe, scrim or Escape close of a changed draft asks before discarding. In the sheet presentation the field box holds the trigger, the tokens and endContent, and keeps the box, theming target and focus ring of the inline field; the trigger is the control: ref, id, aria-* and data-* reach it, and ref receives the trigger button there, so type it Ref<HTMLInputElement | HTMLButtonElement>, which the component accepts (TokenizerProps keeps its released input ref type). endContent sits at the inline end of the field and renderToken renders its tokens, as in the inline field; their own controls act without opening the sheet. renderItem, hasClear (the sheet has its own Clear all), hasEntriesOnFocus, menuWidth, menu, onOpenChange, tokenOverflowBehavior (the field wraps its tokens) and hasAutoFocus have no surface in the sheet, and the field warns once in development when they are passed. Pass presentation="popover" to keep the inline field and those props on every device. */
  presentation?: 'popover' | 'bottom-sheet' | 'adaptive';
}

export const TOKENIZER_CONTRACT: ContractData = {
  name: 'Tokenizer',
  baseTarget: 'control',
  core: {
    label: {kind: 'string', required: true},
    searchSource: {kind: 'named', required: true},
    value: {kind: 'array', required: true},
    onChange: {kind: 'fn', required: true},
    placeholder: {kind: 'string', required: false},
    maxEntries: {kind: 'number', required: false},
    hasClear: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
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
    hasEntriesOnFocus: {kind: 'boolean', required: false, default: false},
    maxMenuItems: {kind: 'number', required: false, default: 10},
    menuWidth: {kind: 'number', required: false},
    minQueryLength: {kind: 'number', required: false, default: 1},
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
    hasCreate: {kind: 'boolean', required: false, default: false},
    onChangeQuery: {kind: 'fn', required: false},
    startIcon: {kind: 'icon', required: false},
    endContent: {kind: 'content', required: false},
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
  webOnly: [
    'renderToken',
    'renderItem',
    'htmlName',
    'handleRef',
    'menu',
    'onOpenChange',
    'width',
    'onFocus',
    'onBlur',
    'containerXstyle',
    'containerClassName',
    'containerStyle',
    'controlXstyle',
    'controlClassName',
    'controlStyle',
  ],
  divergesFromUpstream: ['startIcon'],
  typeOverrides: ['searchSource', 'value', 'onChange'],
};
