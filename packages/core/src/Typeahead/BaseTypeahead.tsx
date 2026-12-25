// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file BaseTypeahead.tsx
 * @input Uses React, StyleX, usePopover, TypeaheadItem
 * @output Exports BaseTypeahead. Empty feedback belongs to the current
 *   settled query. Focus bootstraps a replaced search source. A source shows
 *   partial lists through context.update, and later lists only append. A
 *   dismissed popup stays closed while pending work settles. A show asked for
 *   during a press on the field runs after the release
 * @position Core implementation; used by Typeahead and Tokenizer
 *
 * Pure combobox engine: input, search, keyboard navigation, dropdown.
 * No wrapper div, no border styling, no token rendering.
 * Consumers provide their own wrapper and pass anchorRef for dropdown positioning.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Typeahead/index.ts
 * - /packages/cli/assets/templates/blocks/components/Typeahead/ (showcase blocks)
 */

import React, {
  use,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {InteractiveHostContext} from '../internal/interactiveHost';
import {BaseTypeaheadFocusContext} from './BaseTypeaheadFocusContext';
import {OpeningQueryContext} from './OpeningQueryContext';
import {useBusyIndicatorLane} from './busyIndicatorLane';
import {useTrailingKeyDown} from './trailingKeyDown';
import {
  CommittedChoicesKeyContext,
  useCommittedChoices,
} from './committedChoicesKey';
import type {StyleXStyles} from '@stylexjs/stylex';
import {usePopoverInternal} from '../Popover/usePopover';
import {fieldEditorProps} from '../privateAttributes/focusOwner.stylex';
import {useAnnounce} from '../hooks/useAnnounce';
import {useAnnounceRenderedText} from '../hooks/useAnnounceRenderedText';
import {useHighlightedOptionScroll} from '../hooks/useHighlightedOptionScroll';
import {useIsomorphicLayoutEffect} from '../hooks/useIsomorphicLayoutEffect';
import {
  isFocusInsideOwnedLayer,
  isPressInsideOwnedLayer,
  noteOutsideDismissal,
  useOutsidePress,
} from '../Layer/outsidePress';
import {isImeKeyEvent} from '../utils/ime';
import {TypeaheadItem} from './TypeaheadItem';
import {Icon} from '../Icon';
import {Spinner} from '../Spinner';
import {SpinnerOwnerContext} from '../Spinner/SpinnerOwnerContext';
import {
  borderVars,
  colorVars,
  spacingVars,
  radiusVars,
  typographyVars,
  fontWeightVars,
  typeScaleVars,
} from '../theme/tokens.stylex';
import {characterCount} from '../utils/characters';
import {composeEventHandlers} from '../utils/composeEventHandlers';
import {getKey} from '../utils/getKey';
import {groupItems} from '../utils/groupItems';
import {mergeProps} from '../utils/mergeProps';
import {warnOnce} from '../utils/devWarning';
import type {BaseProps} from '../BaseProps';
import type {SearchContext, SearchableItem, SearchSource} from './types';
import {themeProps} from '../utils/themeProps';

import {useMergedRefs} from '../hooks/useMergedRefs';
import {useCommittedRefInto} from '../hooks/useCommittedRef';
import {FOCUSABLE_SELECTOR} from '../hooks/focusableSelector';
import {useBusyAnnouncement} from '../hooks/useBusyAnnouncement';
import {layerViewportInset} from '../Layer/layerViewportInset.stylex';
import {clampInlineSize} from '../Layer/clampInlineSize';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Typeahead/BaseTypeahead.generated';
import {textEntryTraitAttributes} from '../Field/textEntryTraits';
import {subscribeInput} from '../utils/inputStream';

registerEnglishFallback(english);
// =============================================================================
// Types
// =============================================================================

/** What a listbox-role menu's `render` receives. */
export interface BaseTypeaheadListboxMenuInfo {
  /** The result list. Render it once; the arrow keys move through it. */
  listbox: ReactNode;
  /** The query in the input. */
  query: string;
  /** Whether a search or focus load is running. */
  isBusy: boolean;
  /** Whether the search for the query completed with no results (an empty search). */
  isEmptySearch: boolean;
  /** Closes the menu. */
  close: () => void;
}

/** What a dialog-role menu's `render` receives. */
export interface BaseTypeaheadDialogMenuInfo {
  /** The query in the input. */
  query: string;
  /** Closes the menu and returns focus to where it was when it opened. */
  close: () => void;
}

/**
 * What the typeahead's menu shows. Astryx owns the menu's layer: its
 * position, top layer, outside press, Escape, focus return, and the ARIA that
 * ties it to the input. The caller only fills it.
 *
 * - `listbox`: the result list, with focus kept in the input. `render` may
 *   put information around the list, such as a header or a hint. Anything a
 *   person acts on goes in the list as a result, so the arrow keys reach it.
 * - `dialog`: content that takes focus, named by `label`. Switching from
 *   `listbox` to `dialog` keeps the menu open on the same anchor.
 */
export type BaseTypeaheadMenu =
  | {
      role: 'listbox';
      render?: (info: BaseTypeaheadListboxMenuInfo) => ReactNode;
    }
  | {
      role: 'dialog';
      /** The dialog's accessible name. */
      label: string;
      render: (info: BaseTypeaheadDialogMenuInfo) => ReactNode;
    };

/** Imperative handle for BaseTypeahead `handleRef`. */
export interface BaseTypeaheadHandle {
  /**
   * Opens the menu. A dialog-role menu opens at once; a listbox-role menu
   * shows its results, loading them first if needed. Called from `onChange`,
   * it keeps the menu open through the pick.
   */
  open(): void;
  /** Closes the menu. */
  close(): void;
}

export interface BaseTypeaheadProps<T extends SearchableItem> extends Omit<
  BaseProps<HTMLElement>,
  'onChange'
> {
  ref?: React.Ref<HTMLInputElement>;
  /**
   * Search source providing items.
   */
  searchSource: SearchSource<T>;

  /**
   * Currently selected item (null = nothing selected).
   */
  value: T | null;

  /**
   * Callback when selection changes.
   */
  onChange: (item: T | null) => void;

  /**
   * Render function for dropdown items. Default: TypeaheadItem.
   */
  renderItem?: (item: T) => ReactNode;

  /**
   * Placeholder text.
   */
  placeholder?: string;

  /**
   * Show results on focus before typing.
   * @default false
   */
  hasEntriesOnFocus?: boolean;

  /**
   * Max dropdown items to display.
   * @default 10
   */
  maxMenuItems?: number;

  /** Requested dropdown width in pixels before viewport clamping. */
  menuWidth?: number;

  /**
   * Minimum query length before the search source is queried. Below it no
   * search runs and the menu stays closed, so a remote source is not asked
   * for a result set that cannot be meaningful yet — and the user does not
   * see "no results" for a query that was never searched.
   *
   * Measured by grapheme cluster, so one visible character counts once even
   * when JavaScript represents it with multiple UTF-16 code units.
   *
   * @default 1 — every non-empty query is searched.
   */
  minQueryLength?: number;

  /**
   * Content shown when the query matched nothing.
   * Takes a `ReactNode`, so a dead end can carry a link or a create row.
   *
   * The message is announced in a polite live region as the text it renders,
   * read from the DOM. So an element is announced as written, and anything
   * marked `aria-hidden` is left out of both. Content that renders no text
   * announces nothing, matching the screen.
   *
   * `null` means "not given", exactly as `undefined` does, so it falls
   * through to the default. Pass an empty string to render nothing.
   *
   * @default 'No results found'
   */
  emptySearchText?: ReactNode;

  /**
   * Whether the input is disabled.
   * @default false
   */
  isDisabled?: boolean;

  /**
   * When disabled, the input stays focusable through `aria-disabled` and
   * `readOnly`, not the native `disabled` attribute. So the field keeps its tab
   * stop, and keyboard and assistive technology users can still find a
   * disabled-reason tooltip. Query and text changes, opening the list, and
   * picks by Enter or a press are blocked. This holds also for a list that was
   * open before. Escape or Tab still closes it. Consumers (Typeahead) own the
   * tooltip and wrapper.
   * @default false
   */
  isFocusableDisabled?: boolean;

  /**
   * Auto-focus on mount.
   * @default false
   */
  hasAutoFocus?: boolean;

  /**
   * The typed query. When set, the field is controlled: it shows this text
   * and reports every change through `onChangeQuery`, including a pick and
   * a clear. Hold this value after a pick to keep the text. A change from
   * outside does not move focus. It does not open the listbox or announce a
   * result count unless the field is enabled and has focus.
   */
  query?: string;

  /**
   * Initial typed query when `query` is not set.
   */
  defaultQuery?: string;

  /**
   * Query change callback. Fires for every text change, including a pick and
   * a clear, so a controlled field stays in sync.
   */
  onChangeQuery?: (query: string) => void;

  /**
   * Callback when dropdown opens/closes. It reports changes only; drive the
   * menu with `handleRef`.
   */
  onOpenChange?: (isOpen: boolean) => void;

  /**
   * What the menu shows: the result list (`role: 'listbox'`, the default),
   * optionally with information around it, or content that takes focus
   * (`role: 'dialog'`). See {@link BaseTypeaheadMenu}.
   */
  menu?: BaseTypeaheadMenu;

  /** Imperative handle to open and close the menu. */
  handleRef?: React.Ref<BaseTypeaheadHandle>;

  /**
   * Entries derived from the query text rather than fetched for it — today,
   * Tokenizer's "Create ...".
   *
   * They are appended to whatever the search returned, and they are offered
   * whatever `minQueryLength` says: that threshold exists to avoid a fetch
   * that is too broad to be worth making, and these cost no fetch. A field
   * that can create `QA` should not stop being able to just because a search
   * for `QA` would match too much.
   *
   * Receives the results they will be appended to, so a caller can decline to
   * offer an entry that duplicates one.
   *
   * Underscored and `@internal`: `BaseTypeaheadProps` is re-exported from the
   * package entry point, so anything named on it ships as public API at the
   * next cut. This is a wiring detail between Tokenizer and the base — the
   * same reason `DefinedTheme.__inputTokens` carries its prefix.
   *
   * @internal
   */
  __queryEntries?: (query: string, results: T[]) => T[];

  /**
   * Debounce delay in ms before triggering search after typing.
   * Set to 0 for synchronous/local search sources that don't need debouncing.
   * @default 150
   */
  debounceMs?: number;

  /**
   * Legacy input-specific alias for the native `id` prop. When provided, this
   * alias takes precedence; otherwise the native prop is preserved.
   */
  inputId?: string;

  /**
   * Legacy input-specific alias for native `aria-describedby`. When provided,
   * this alias takes precedence; otherwise the native prop is preserved.
   */
  ariaDescribedBy?: string;

  /**
   * Legacy input-specific alias for native `aria-labelledby`. When provided,
   * this alias takes precedence; otherwise the native prop is preserved.
   */
  ariaLabelledBy?: string;

  /**
   * The input's accessible name, for a direct caller that shows no visible
   * label. A composed owner's visible label, given through `aria-labelledby`,
   * names the input instead.
   */
  label?: string;

  /**
   * Additional StyleX styles for the input element.
   */
  inputXStyle?: StyleXStyles;

  /**
   * Legacy input-specific alias for native `tabIndex`. When provided, this
   * alias takes precedence; otherwise the native prop is preserved. Typeahead
   * passes `-1` while its selected-value token is shown: the input is visually
   * collapsed (width 0 / opacity 0) but must stay programmatically focusable
   * for token edit/clear interactions, so removing it from the Tab order is
   * what prevents an invisible tab stop (WCAG 2.4.3 / 2.4.7). The input remains
   * focusable via `.focus()` regardless of this value.
   */
  inputTabIndex?: number;

  /**
   * Ref to the anchor element for dropdown positioning.
   * The dropdown will be positioned relative to this element.
   * If not provided, the input itself is used as the anchor.
   */
  anchorRef?: RefObject<HTMLElement | null>;

  /**
   * Additional keydown handler called before internal keyboard navigation.
   * If the handler calls `e.preventDefault()`, internal handling is skipped.
   */
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;

  /**
   * Size of the typeahead, used to scale dropdown item padding.
   * When 'sm', items get compact padding to match the trigger size.
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';
}

// =============================================================================
// Styles
// =============================================================================

const styles = stylex.create({
  input: {
    display: 'block',
    flex: 1,
    minWidth: '60px',
    borderWidth: 0,
    borderStyle: 'none',
    padding: 0,
    fontFamily: typographyVars['--font-family-body'],
    // The 16px floor is iOS-only: iOS Safari zooms the page when a focused
    // control sits under 16px, and only iOS WebKit implements
    // -webkit-touch-callout to key the coarse-pointer floor to it.
    fontSize: {
      default: typeScaleVars['--text-body-size'],
      '@media (pointer: coarse)': {
        '@supports (-webkit-touch-callout: none)': `max(1rem, ${typeScaleVars['--text-body-size']})`,
      },
    },
    lineHeight: typeScaleVars['--text-body-leading'],
    color: colorVars['--color-text-primary'],
    backgroundColor: 'transparent',
    outline: 'none',
    '::placeholder': {
      color: colorVars['--color-text-secondary'],
    },
  },
  inputDisabled: {
    cursor: 'default',
  },
  dropdown: {
    boxSizing: 'border-box',
    // Matches DROPDOWN_MAX_HEIGHT, which the room-below cap uses. It is no
    // taller than its layer's block-size cap either, which folds in the
    // software keyboard: the list ends above the keyboard with the layer.
    maxHeight: stylex.firstThatWorks(
      `min(300px, ${layerViewportInset.maxBlockSize})`,
      `min(300px, ${layerViewportInset.maxBlockSizeFallback})`,
    ),
    overflowY: 'auto',
    padding: spacingVars['--spacing-1'],
  },
  // Once a later list for the same query arrives, the popup holds its height
  // above the field, or the room below it.
  dropdownHeld: (height: number) => ({
    maxHeight: `${height}px`,
  }),
  // The menu prefers the input's width and renders an explicit menuWidth at its
  // size. The layer runtime's viewport cap clamps both, not the room beside the
  // input.
  popover: {
    boxSizing: 'border-box',
    minWidth: stylex.firstThatWorks(
      `min(anchor-size(width), ${layerViewportInset.maxInlineSize})`,
      `min(anchor-size(width), ${layerViewportInset.maxInlineSizeFallback})`,
      'anchor-size(width)',
    ),
  },
  popoverCustomWidth: (width: string) => ({
    width,
  }),
  groupHeading: {
    paddingInline: spacingVars['--spacing-2'],
    paddingBlockStart: spacingVars['--spacing-2'],
    paddingBlockEnd: spacingVars['--spacing-1'],
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
    color: colorVars['--color-text-secondary'],
    userSelect: 'none',
  },
  item: {
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    padding: spacingVars['--spacing-2'],
    borderRadius: radiusVars['--radius-element'],
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
    outline: 'none',
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderStyle: 'none',
    textAlign: 'start',
  },
  itemHighlighted: {
    backgroundColor: colorVars['--color-overlay-hover'],
    outlineColor: {
      default: null,
      '@media (forced-colors: active)': 'Highlight',
    },
    outlineStyle: {
      default: null,
      '@media (forced-colors: active)': 'solid',
    },
    outlineWidth: {
      default: null,
      '@media (forced-colors: active)': borderVars['--border-width'],
    },
  },
  itemSelected: {
    fontWeight: fontWeightVars['--font-weight-medium'],
  },
  itemContent: {
    display: 'flex',
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  defaultItem: {
    minWidth: 0,
    width: '100%',
  },
  emptyState: {
    padding: spacingVars['--spacing-3'],
    textAlign: 'center',
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
    color: colorVars['--color-text-secondary'],
  },
  // The indicator a direct caller gets. In flow, where it has always been, so
  // it reserves its own width and the input's text never runs under it.
  // Typeahead and Tokenizer take the indicator over and paint it in their own
  // inline-end lane instead; this is what renders for everyone else.
  loadingStatus: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    padding: spacingVars['--spacing-1'],
  },
});

/**
 * Size-specific overrides for dropdown list items.
 * Matches the pattern used by DropdownMenuItem / Selector so that
 * an `sm` typeahead renders compact list items.
 */
const itemSizeStyles = stylex.create({
  sm: {
    paddingBlock: spacingVars['--spacing-1'],
    paddingInline: spacingVars['--spacing-2'],
  },
  md: {
    paddingBlock: spacingVars['--spacing-1-5'],
  },
  lg: {
    paddingBlock: spacingVars['--spacing-2'],
  },
});

// =============================================================================
// Helpers
// =============================================================================

/** The result popup's maximum height in CSS pixels (`styles.dropdown`). */
const DROPDOWN_MAX_HEIGHT = 300;

/**
 * The menu's popover element. The element the input controls (the list, or
 * the dialog's layer) sits inside it, or is it.
 */
function findMenuLayer(input: HTMLInputElement | null): HTMLElement | null {
  const controlsId = input?.getAttribute('aria-controls');
  if (input == null || controlsId == null) {
    return null;
  }
  // The field may sit in a shadow root, so look the id up there.
  const root = input.getRootNode() as Document | ShadowRoot;
  return (
    root.getElementById(controlsId)?.closest<HTMLElement>('[popover]') ?? null
  );
}

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file, as in `utils/devWarning.ts`.
declare const process: {readonly env: {readonly NODE_ENV?: string}};
const isDevBuild = process.env.NODE_ENV !== 'production';

/**
 * Rows in the order the popup displays them: ungrouped source rows, then each
 * group. The trailing entries derived from the typed text, such as Tokenizer's
 * create row, always follow the rows.
 */
function displayOrder<T extends SearchableItem>(
  list: T[],
  queryEntryCount = 0,
): T[] {
  const end = list.length - queryEntryCount;
  return [
    ...groupItems(list.slice(0, end), {ungroupedFirst: true}).flatMap(
      group => group.items,
    ),
    ...list.slice(end),
  ];
}

/**
 * Whether `next` starts with `shown`, item by item and in order, by `id`. A
 * later list for the same query follows this append-only rule, applied to
 * displayed order.
 */
function startsWithRows<T extends SearchableItem>(
  next: ReadonlyArray<T>,
  shown: ReadonlyArray<T>,
): boolean {
  return (
    next.length >= shown.length &&
    shown.every((item, index) => next[index].id === item.id)
  );
}

function clearSearchTimeout(timer: {
  current: ReturnType<typeof setTimeout> | null;
}) {
  if (timer.current != null) {
    clearTimeout(timer.current);
    timer.current = null;
  }
}

/**
 * A query that has been typed but is still shorter than the caller's
 * threshold. An empty query is not "below the minimum" — it is the
 * untouched state, and `hasEntriesOnFocus` owns what happens there.
 */
function isBelowMinQueryLength(query: string, minQueryLength: number): boolean {
  const length = characterCount(query);
  return length > 0 && length < minQueryLength;
}

// =============================================================================
// Component
// =============================================================================

/**
 * Combobox engine: input, search, keyboard navigation, and dropdown.
 *
 * Renders only the `<input>` and the dropdown popover. No wrapper div,
 * no border styling, no token rendering. Consumers (Typeahead,
 * Tokenizer) provide their own wrapper and pass `anchorRef` for
 * dropdown positioning.
 *
 * @example
 * ```
 * <BaseTypeahead
 *   searchSource={source}
 *   value={selected}
 *   onChange={setSelected}
 *   label="Search frameworks"
 *   anchorRef={wrapperRef}
 *   placeholder="Search..."
 * />
 * ```
 */
export const BaseTypeahead = function BaseTypeahead<T extends SearchableItem>({
  searchSource,
  value,
  onChange,
  renderItem,
  placeholder: placeholderFromProps,
  hasEntriesOnFocus = false,
  maxMenuItems = 10,
  menuWidth,
  minQueryLength = 1,
  emptySearchText: emptySearchTextFromProps,
  isDisabled = false,
  isFocusableDisabled = false,
  hasAutoFocus = false,
  query: queryProp,
  defaultQuery,
  onChangeQuery,
  onOpenChange,
  menu,
  handleRef,
  __queryEntries,
  inputId: externalInputId,
  ariaDescribedBy,
  ariaLabelledBy,
  label,
  inputXStyle,
  inputTabIndex,
  anchorRef,
  onKeyDown: externalOnKeyDown,
  debounceMs = 150,
  size = 'md',
  xstyle,
  className,
  style,
  onPointerDown: onPointerDownProp,
  onFocus: onFocusProp,
  onBlur: onBlurProp,
  onClick: onClickProp,
  id: nativeInputId,
  'aria-describedby': nativeAriaDescribedBy,
  'aria-label': nativeAriaLabel,
  'aria-labelledby': nativeAriaLabelledBy,
  tabIndex: nativeInputTabIndex,
  ref,
  ...rest
}: BaseTypeaheadProps<T>) {
  // A composing field's focus wiring is for this typeahead only; a typeahead
  // inside its menu gets none.
  const focusWiring = use(BaseTypeaheadFocusContext);
  const menuFocusReturnRef = focusWiring?.menuFocusReturn;
  const pressedOpenerRef = focusWiring?.pressedOpener;
  const t = useComponentTranslator();
  const placeholder =
    placeholderFromProps ?? t('@astryx.typeahead.searchPlaceholder');
  const emptySearchText =
    emptySearchTextFromProps ?? t('@astryx.typeahead.emptySearchResults');
  // The empty-state row carries the message visually, and the live region has
  // to speak the same words. `emptySearchText` takes a ReactNode, so the words
  // are read off the row after it renders, not guessed from the prop. A default
  // announced over a caller's element tells a screen-reader user something the
  // sighted user does not see.
  const emptyStateRef = useRef<HTMLDivElement>(null);
  const generatedId = useId();
  // Keep the released input-specific aliases authoritative when a caller uses
  // them, but do not let an omitted alias erase the equivalent native BaseProp.
  const inputId = externalInputId ?? nativeInputId ?? generatedId;
  const inputAriaDescribedBy = ariaDescribedBy ?? nativeAriaDescribedBy;
  const inputAriaLabelledBy = ariaLabelledBy ?? nativeAriaLabelledBy;
  const resolvedInputTabIndex = inputTabIndex ?? nativeInputTabIndex;
  const listboxId = useId();

  const inputRef = useRef<HTMLInputElement>(null);
  const fallbackAnchorRef = useRef<HTMLInputElement>(null);

  // Announce result counts / "no results" to screen readers via a persistent
  // live region (comboboxes-6). The combobox's own popup carries no working
  // live region, so highlight/result changes were previously silent.
  const announce = useAnnounce();

  // A Core owner can mount the input holding text. It is read once: a later
  // change waits for the next mount. A field that mounts with a selected value
  // (Typeahead's token) reads none.
  const openingQueryFromContext = use(OpeningQueryContext);
  const [openingQuery] = useState(
    () => (value == null && openingQueryFromContext) || '',
  );
  const isQueryControlled = queryProp !== undefined;
  const [uncontrolledQuery, setUncontrolledQuery] = useState(
    defaultQuery ?? openingQuery,
  );
  const query = queryProp ?? uncontrolledQuery;
  // Keep the rows and their query together. A new answer can be queued
  // while the previous rows still receive events.
  const [resultList, setResultList] = useState<{
    items: T[];
    query: string | null;
  }>({items: [], query: null});
  const {items: results, query: listQuery} = resultList;

  // `action` is declared on `SearchableItem` for the grid-adopting hosts. This
  // panel has not adopted it, so it renders the item without the control and
  // says so.
  useEffect(() => {
    if (results.some(item => item.action != null)) {
      warnOnce(
        'base-typeahead:item-action',
        'BaseTypeahead',
        'A result carries `action`, which the typeahead panel does not render ' +
          'yet; the item is shown without it.',
      );
    }
  }, [results]);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  // Bumped whenever the rows are replaced, not appended to. So the
  // highlighted-row scroll runs for a new list, but not when a later list for
  // the same query appends rows.
  const [listKey, setListKey] = useState(0);
  // How many trailing rows are entries derived from the typed text rather
  // than source results; they display after every group.
  const [queryEntryCount, setQueryEntryCount] = useState(0);
  const replaceResults = useCallback(
    (next: T[], entryCount = 0, query: string | null = null) => {
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- the query-sync layout effect drops a stale list in the same commit
      setResultList({items: next, query});
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- the entry count goes with the replaced rows
      setQueryEntryCount(entryCount);
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- a replaced list gets a new key in the same commit
      setListKey(key => key + 1);
    },
    [],
  );
  // Highlight indexes count rows in displayed order (ungrouped first, then
  // groups), which is how the popup renders them.
  const displayedResults = useMemo(
    () => displayOrder(results, queryEntryCount),
    [results, queryEntryCount],
  );
  // Committed values (Tokenizer's tokens) leave the shown rows in the same
  // render that commits them, before any reload answers, so a list never
  // offers a token (component:Tokenizer FR13). Until the reload answers, the
  // highlight stays on its item when that item remains; the reloaded list
  // highlights its first row. The previous key is remembered in state, like
  // `sourceOfState` below.
  const committedChoices = useCommittedChoices();
  const committedChoicesKey = committedChoices?.key;
  const isAtCommitLimit = committedChoices?.isAtLimit === true;
  const [committedKeyOfState, setCommittedKeyOfState] =
    useState(committedChoicesKey);
  if (committedKeyOfState !== committedChoicesKey) {
    setCommittedKeyOfState(committedChoicesKey);
    const committedIds = committedChoices?.ids;
    const kept =
      committedIds == null
        ? results
        : results.filter(item => !committedIds.has(item.id));
    if (kept.length !== results.length) {
      const highlightedId = displayedResults[highlightedIndex]?.id;
      const keptOrder = displayOrder(kept, queryEntryCount);
      const keptIndex =
        highlightedId == null
          ? -1
          : keptOrder.findIndex(item => item.id === highlightedId);
      setResultList({...resultList, items: kept});
      setHighlightedIndex(
        keptIndex >= 0 ? keptIndex : keptOrder.length > 0 ? 0 : -1,
      );
    }
  }
  // The popup's listbox, measured when a later list arrives. The appended rows
  // then scroll, so the shown rows stay in place and the popup stays on its
  // side of the field.
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [heldHeight, setHeldHeight] = useState<number | null>(null);
  // The search generation the popup's close cancelled, so that search's
  // rejection settles silently.
  const closedGenRef = useRef(-1);
  const isMountedRef = useRef(false);
  const holdPopupInPlace = useCallback(() => {
    const dropdown = dropdownRef.current;
    const anchor = anchorRef?.current ?? fallbackAnchorRef.current;
    if (dropdown == null || anchor == null) {
      return;
    }
    const box = dropdown.getBoundingClientRect();
    if (box.height <= 0) {
      return;
    }
    if (box.bottom <= anchor.getBoundingClientRect().top + 1) {
      // Above the field the popup grows upward, so any growth moves the
      // shown rows: keep the height it has.
      setHeldHeight(current => current ?? box.height);
      return;
    }
    // Below the field, grow only within the room below, so the layer runtime
    // never flips the popup above the field.
    const layer = dropdown.closest<HTMLElement>('[popover]') ?? dropdown;
    const layerBox = layer.getBoundingClientRect();
    const gutter = parseFloat(getComputedStyle(layer).marginBlockEnd) || 0;
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const room =
      viewportHeight -
      box.top -
      Math.max(0, layerBox.bottom - box.bottom) -
      gutter;
    setHeldHeight(
      current =>
        current ?? Math.min(DROPDOWN_MAX_HEIGHT, Math.max(box.height, room)),
    );
  }, [anchorRef]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  // `isLoading` starts with the request, after debouncing. Until then the
  // cached empty answer belongs to the old query, not the text now typed.
  const [lastSearchedQuery, setLastSearchedQuery] = useState('');
  const isSearchPending = isLoading || query !== lastSearchedQuery;

  // An empty query reports nothing: an empty focus bootstrap is not a failed
  // search. A newer query stays silent through debounce and pending work;
  // only its settled empty row supplies the words to announce.
  useAnnounceRenderedText(
    emptyStateRef,
    results.length === 0 && hasSearched && query.length > 0 && !isSearchPending,
    query,
  );

  // Report the busy state to a wrapper that has taken the indicator over.
  //
  // Through a ref, and at the call site rather than from an effect: an effect
  // would run after this component had already committed, so the wrapper's
  // own state change landed in a second commit — two renders of the whole
  // field per transition, four across a search. Called here, the wrapper's
  // setState batches with ours into the one commit that React was already
  // doing. The ref keeps the identity of a caller's inline arrow from
  // mattering, and the guard makes the report edge-triggered: the redundant
  // `false` on every keystroke below the query threshold reports nothing.
  //
  // The ref is synced in a layout effect rather than during render, following
  // `onMotionStartRef` in BottomSheetPanel — a render that React discards
  // must not leave the ref pointing at the callback from the abandoned pass.
  // This effect only writes a ref, so it commits nothing and no wrapper
  // re-renders for it; every caller of `setLoading` runs from an event or an
  // awaited continuation, long after the first commit.
  // A wrapper that owns the inline-end lane subscribes through context; see
  // busyIndicatorLane.tsx for why this is not a prop.
  const busyLane = useBusyIndicatorLane();
  // Without a wrapper that took the indicator over, this input announces each
  // search's busy start; its Spinner stays named but is not a live region.
  const settleBusyAnnouncement = useBusyAnnouncement(
    isLoading && busyLane == null,
    t('@astryx.typeahead.loading'),
    inputRef,
  );
  const onLoadingChangeRef = useRef(busyLane?.onBusyChange);
  useIsomorphicLayoutEffect(() => {
    onLoadingChangeRef.current = busyLane?.onBusyChange;
  }, [busyLane]);
  const loadingRef = useRef(false);
  const setLoading = useCallback((next: boolean) => {
    if (loadingRef.current === next) {
      return;
    }
    loadingRef.current = next;
    setIsLoading(next);
    onLoadingChangeRef.current?.(next);
  }, []);

  // A list that opens during a press on the field waits for the release. Its
  // outside-press watch then never judges that press.
  const pressRef = useRef<{
    isShowPending: boolean;
    unsubscribe: () => void;
  } | null>(null);
  const showFrameRef = useRef<number | null>(null);

  // Whether the input was ALREADY the active element the moment the current
  // click gesture began, captured at pointerdown -- before the browser's own
  // focus-on-pointerdown behavior can move focus onto it. pointerdown always
  // fires before focus in a mouse/touch-driven click (pointerdown -> focus ->
  // pointerup -> click), so this reflects the pre-click focus state exactly,
  // with no dependency on event-loop timing between focus and click (a
  // microtask-based flag cleared between the two was tried and measured
  // clearing before the click arrived for an async bootstrap source,
  // double-firing it). A click that itself just caused the input to gain
  // focus reads false here and is left to handleFocus, which already opens
  // it; a click on an input that was already focused -- closing the
  // dropdown (selecting a result, committing a token elsewhere in a
  // composing component) often re-focuses the same input programmatically,
  // which dispatches no focus event at all -- reads true and reopens it in
  // handleClick.
  const wasAlreadyFocusedRef = useRef(false);

  // Debounce ref
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Monotonic counter incremented on selection, query-clear, and source
  // replacement. Async searches that resolve afterwards compare their
  // captured generation to the current value and discard stale results.
  const searchGenRef = useRef(0);
  // The generation at which results were last populated. handleFocus
  // compares this to searchGenRef — if they differ, the cached results
  // in the closure are stale (a selection cleared them) and shouldn't
  // be re-shown.
  const resultsGenRef = useRef(0);
  // The generation at which the current searchSource took over. Results
  // populated before it (resultsGenRef below this) came from a replaced
  // source: they can never be re-shown, so focus bootstraps the new source.
  const sourceGenRef = useRef(0);
  // Set when the popup is dismissed (Escape, an outside click, Tab, or focus
  // leaving) and cleared by the next search, bootstrap, or open the person
  // asks for. Work still pending while it is set settles without opening the
  // popup; a search's answer is kept for the next open of the same query, so
  // reopening does not search again.
  const dismissedRef = useRef(false);
  const isFocusedRef = useRef(false);
  // The query as typed, readable from a search's continuation.
  const queryRef = useRef(query);
  useCommittedRefInto(queryRef, query);
  // Previous `query` prop, so the sync effect reacts only when the prop changes.
  const prevQueryPropRef = useRef(queryProp);
  // App-supplied text waiting for focus to search it.
  const unsearchedAppQueryRef = useRef((queryProp ?? defaultQuery) || null);
  // True only for the commit right after a controlled pick reports `''`.
  const pickClearedRef = useRef(false);
  // The search still awaiting its answer, if any.
  const searchInFlightRef = useRef<{gen: number; query: string} | null>(null);
  // The result count of an answer kept while the popup was dismissed, for the
  // next open to announce.
  const keptCountRef = useRef<number | null>(null);
  // True while an answer that arrived with the popup dismissed waits for the
  // next open, including an empty answer.
  const keptAnswerRef = useRef(false);
  // The typed text whose search a dismissal dropped: a debounce it cleared, or
  // a request it aborted. The next open searches it.
  // The opening query waits for the first open, as text typed just before a
  // dismissal does.
  const droppedQueryRef = useRef<string | null>(openingQuery || null);

  // The previous source is remembered in state, not a ref, so a render React
  // discards cannot consume the comparison without its state updates.
  const [sourceOfState, setSourceOfState] = useState(searchSource);
  if (sourceOfState !== searchSource) {
    setSourceOfState(searchSource);
    if (isLoading) {
      setIsLoading(false);
      setHasSearched(false);
    }
  }
  // A field that becomes disabled stops showing a search as busy in the same
  // render, and the dropped query shows no outcome, so no empty state; the
  // layout effect below drops the work itself.
  const [disabledOfState, setDisabledOfState] = useState(isDisabled);
  if (disabledOfState !== isDisabled) {
    setDisabledOfState(isDisabled);
    if (isDisabled && isLoading) {
      setIsLoading(false);
      setHasSearched(false);
    }
  }

  // Results that arrive from a replaced source must not land in the new
  // source's menu, so the replacement starts a new generation. That happens
  // when the replacement commits, not in render. React can render a
  // replacement and then discard it, for example when a transition suspends
  // and a newer update replaces it. The source that stays then keeps its read.
  // An insertion effect runs before every layout effect and ref callback of
  // its commit. A read that one of them starts against the replacement gets a
  // later generation, after the replaced source stopped its requests.
  const prevSearchSourceRef = useRef(searchSource);
  const isSourceReplacedRef = useRef(false);
  useInsertionEffect(() => {
    if (prevSearchSourceRef.current === searchSource) {
      return;
    }
    prevSearchSourceRef.current.cancel?.();
    prevSearchSourceRef.current = searchSource;
    sourceGenRef.current = ++searchGenRef.current;
    // The replacing render cleared the busy state.
    loadingRef.current = false;
    isSourceReplacedRef.current = true;
  }, [searchSource]);
  // Syncs the wrapper's busy lane. A read of the replacement that already
  // started keeps the lane busy.
  useIsomorphicLayoutEffect(() => {
    if (!isSourceReplacedRef.current) {
      return;
    }
    isSourceReplacedRef.current = false;
    if (!loadingRef.current) {
      onLoadingChangeRef.current?.(false);
    }
  }, [searchSource]);

  // Dismissal also abandons a search still waiting on its debounce, so it
  // cannot start, turn busy, or open the popup afterwards. The results on
  // hand then answer older text, so the generation moves past them and the
  // next open searches what the field holds.
  const dismiss = useCallback(() => {
    dismissedRef.current = true;
    // The cancelled search's rejection is not a failed answer.
    closedGenRef.current = searchGenRef.current;
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = null;
      searchGenRef.current++;
      droppedQueryRef.current = queryRef.current;
    } else if (searchInFlightRef.current != null && searchSource.cancel) {
      droppedQueryRef.current = searchInFlightRef.current.query;
    }
    searchSource.cancel?.();
    setLoading(false);
  }, [searchSource, setLoading]);

  // True from the moment the list is asked to open until it closes, including
  // a show that waits for the press's release, so committed values that change in
  // the same event that opened the list still reload it.
  const isShowingRef = useRef(false);

  // Set by the handle's `open()`. A pick reads it to keep the menu open. The
  // open runs after the commit, so it uses the menu the caller rendered in
  // the same event.
  const openRequestedRef = useRef(false);
  const [openRequest, setOpenRequest] = useState(0);
  // Set when a pick kept the menu open; the open after the commit then
  // reloads a listbox or lets a dialog take focus.
  const pickKeptOpenRef = useRef(false);
  // The ids picked from a kept focus list since the last committed change.
  // The caller's next committed change decides what happens to the list. When
  // it adds one of these ids, the list keeps the rows that the commit's render
  // filtered. The source is not asked again. Otherwise the list closes, as
  // after any other pick. Typing, a close, or a pick that closes the list
  // clears the set.
  const keptFocusListPicksRef = useRef<Set<string> | null>(null);
  // True while a list that a pick kept open is shown. That list closes when
  // the field becomes disabled.
  const isFocusListKeptRef = useRef(false);
  const isDialogMenu = menu?.role === 'dialog';

  // Layer for dropdown. The list is a manual popover (see usePopover below).
  // While it is open, a press on the combobox, its input or its buttons, or in
  // the list is inside. A press anywhere else closes it. The watch starts when
  // the list shows and stops when it hides or the field unmounts
  // (useOutsidePress owns that). An outside press hides the popover element
  // directly, which useLayer reconciles like the browser's own light dismiss.
  const outsidePress = useOutsidePress();
  // A dialog-role menu holds focus. A load, an empty query or an input blur
  // does not open or close it. Only the handle opens it. Read when it is
  // needed, like `isDisabledRef`.
  const isDialogMenuRef = useRef(isDialogMenu);
  useIsomorphicLayoutEffect(() => {
    isDialogMenuRef.current = isDialogMenu;
  }, [isDialogMenu]);
  // True while the dialog's close moves focus back to the input. That focus
  // does not open the list, as a pick's own focus return does not.
  const isDialogFocusReturnRef = useRef(false);
  // Every dialog close returns focus here. When the field hides its input,
  // the field's stand-in (Typeahead's token) takes the focus instead.
  const restoreFocusTo = useCallback(
    (element: HTMLElement) => {
      const target =
        element === inputRef.current
          ? (focusWiring?.inputReturnTarget?.() ?? element)
          : element;
      isDialogFocusReturnRef.current = target === inputRef.current;
      if (menuFocusReturnRef != null) {
        menuFocusReturnRef.current = true;
      }
      try {
        target.focus();
      } finally {
        isDialogFocusReturnRef.current = false;
        if (menuFocusReturnRef != null) {
          menuFocusReturnRef.current = false;
        }
      }
    },
    [focusWiring, menuFocusReturnRef],
  );
  // The element focused when the handle's `open()` ran. The open runs after
  // the commit, and a click's own handlers can move focus before it (a token
  // button inside the field), so the menu returns focus here. It holds until
  // the menu closes, so every show in that open reads it.
  const openerAtRequestRef = useRef<HTMLElement | null>(null);
  const getOpener = useCallback(() => {
    const opener = openerAtRequestRef.current;
    return opener?.isConnected === true ? opener : null;
  }, []);
  const handleLayerShow = useCallback(() => {
    isShowingRef.current = true;
    dismissedRef.current = false;
    const keptCount = keptCountRef.current;
    keptCountRef.current = null;
    keptAnswerRef.current = false;
    if (keptCount != null && keptCount > 0) {
      announce(t('@astryx.typeahead.resultCount', {count: keptCount}));
    }
    onOpenChange?.(true);
    const anchorEl = anchorRef?.current ?? fallbackAnchorRef.current;
    if (anchorEl == null) {
      outsidePress.stop();
      return;
    }
    const findLayer = () => findMenuLayer(inputRef.current);
    outsidePress.start(
      anchorEl,
      path =>
        isPressInsideOwnedLayer(
          path,
          anchorRef?.current ?? fallbackAnchorRef.current ?? anchorEl,
          findLayer()?.id ?? '',
        ),
      () => findLayer()?.hidePopover(),
    );
  }, [onOpenChange, anchorRef, outsidePress, announce, t]);

  const handleLayerHide = useCallback(() => {
    isShowingRef.current = false;
    isFocusListKeptRef.current = false;
    if (keptFocusListPicksRef.current != null) {
      // The list closed before a commit decided a pick. Its rows drop, as
      // after a pick that closes the list, so a later focus does not show
      // them again.
      keptFocusListPicksRef.current = null;
      searchGenRef.current++;
      replaceResults([]);
      setHasSearched(false);
    }
    openerAtRequestRef.current = null;
    outsidePress.stop();
    onOpenChange?.(false);
    setHighlightedIndex(-1);
    closedGenRef.current = searchGenRef.current;
    setHeldHeight(null);
    dismiss();
  }, [onOpenChange, dismiss, outsidePress, replaceResults]);

  const popover = usePopoverInternal({
    surfaceTarget: 'typeahead-popup',
    onShow: handleLayerShow,
    onHide: handleLayerHide,
    // A manual popover: the browser's light dismiss counts a press in the input
    // as outside, because a text input cannot be an invoker. So light dismiss
    // would close the list on every press in the field. The handleLayerShow
    // callback watches for a press outside instead. Escape stays on the shared
    // layer stack.
    hasLightDismiss: false,
    hasCloseButton: false,
    // A listbox-role menu: the popup's own role="listbox" is the exposed
    // semantics and the input keeps DOM focus, so the popover takes no role
    // and no focus. A dialog-role menu: the popover is the named dialog, takes
    // focus, and returns it on close, to the input when the opener is gone.
    hasAutoFocus: isDialogMenu,
    role: isDialogMenu ? 'dialog' : 'none',
    dialogLabel: menu?.role === 'dialog' ? menu.label : undefined,
    getRestoreFallback: () => inputRef.current,
    restoreFocusTo,
    getOpener,
  });

  const hideList = useCallback(() => {
    if (!isDialogMenuRef.current) {
      popover.hide();
    }
  }, [popover]);
  // The latest hideList, read by the effect that runs when the field becomes
  // disabled, as an effect event.
  const hideListRef = useRef(hideList);
  useIsomorphicLayoutEffect(() => {
    hideListRef.current = hideList;
  });
  // Show the layer, or during a press on the field, after its release (see
  // pressRef).
  // Read at show time, so a search or bootstrap that settles after the field
  // became disabled does not open the list.
  const isDisabledRef = useRef(isDisabled);
  useIsomorphicLayoutEffect(() => {
    isDisabledRef.current = isDisabled;
    if (!isDisabled) {
      return;
    }
    // Search work scheduled or in flight when the field became disabled is
    // dropped: a later answer lists, announces and spins nothing. Bumping the
    // generation fails its checks.
    searchGenRef.current++;
    clearSearchTimeout(searchTimeoutRef);
    prevSearchSourceRef.current.cancel?.();
    // The busy state itself cleared in the render that disabled the field.
    if (loadingRef.current) {
      loadingRef.current = false;
      onLoadingChangeRef.current?.(false);
    }
    if (isFocusListKeptRef.current) {
      hideListRef.current();
    }
  }, [isDisabled]);
  const showLayer = useCallback(() => {
    if (isDisabledRef.current || isDialogMenuRef.current) {
      return;
    }
    isShowingRef.current = true;
    if (pressRef.current != null) {
      pressRef.current.isShowPending = true;
    } else {
      popover.show();
    }
  }, [popover]);

  const trackPress = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      pressRef.current?.unsubscribe();
      const view = event.currentTarget.ownerDocument.defaultView ?? window;
      const {pointerId} = event;
      const end = (isReleased: boolean) => {
        const press = pressRef.current;
        if (press !== thisPress) {
          return;
        }
        press.unsubscribe();
        pressRef.current = null;
        if (!press.isShowPending) {
          return;
        }
        if (!isReleased) {
          isShowingRef.current = false;
          return;
        }
        if (showFrameRef.current != null) {
          cancelAnimationFrame(showFrameRef.current);
        }
        showFrameRef.current = requestAnimationFrame(() => {
          showFrameRef.current = null;
          if (
            isShowingRef.current &&
            !isDisabledRef.current &&
            !isDialogMenuRef.current
          ) {
            popover.show();
          }
        });
      };
      const stopRelease = subscribeInput(view, 'pointerup', released => {
        if (released.pointerId === pointerId) {
          end(true);
        }
      });
      const stopCancel = subscribeInput(view, 'pointercancel', cancelled => {
        if (cancelled.pointerId === pointerId) {
          end(false);
        }
      });
      const thisPress = {
        isShowPending: false,
        unsubscribe: () => {
          stopRelease();
          stopCancel();
        },
      };
      pressRef.current = thisPress;
    },
    [popover],
  );

  // Set up anchor on the provided anchorRef or fall back to the input itself
  useEffect(() => {
    const el = anchorRef?.current ?? fallbackAnchorRef.current;
    if (el) {
      popover.triggerRef(el);
    }
    return () => {
      popover.triggerRef(null);
    };
  }, [popover, anchorRef]);

  // Perform search. A source may show lists for the query before it settles
  // through `context.update`, and the value it returns is the final list. The
  // first list shown for a query may replace the rows. Every later one keeps
  // the shown rows first, so nothing moves under the pointer or the highlight.
  // Merging is the source's work: a later list that breaks that rule is shown
  // as given, with a development warning.
  const performSearch = useCallback(
    async (searchQuery: string) => {
      searchSource.cancel?.();
      // Claim a new generation so overlapping searches can't race: an
      // in-flight response for an older query fails the gen check below
      // instead of overwriting the newer results.
      const gen = ++searchGenRef.current;
      setLastSearchedQuery(searchQuery);
      dismissedRef.current = false;
      keptCountRef.current = null;
      keptAnswerRef.current = false;
      droppedQueryRef.current = null;
      searchInFlightRef.current = {gen, query: searchQuery};
      setLoading(true);
      setHasSearched(true);
      let isSettled = false;
      // The capped source rows last shown for this query, and the array handed
      // to React for them. Null until the query's first non-empty list.
      let shownRows: T[] | null = null;
      let shownState: T[] | null = null;
      let shownEntryCount = 0;
      // The result count names every match, not only the rows shown.
      let hiddenMatchCount = 0;

      const showList = (list: T[], isFinal: boolean): T[] => {
        const fetched = list.slice(0, maxMenuItems);
        // A kept list is already capped, so it keeps the earlier count.
        if (list !== shownRows) {
          hiddenMatchCount = list.length - fetched.length;
        }
        if (
          shownRows != null &&
          !startsWithRows(displayOrder(fetched), displayOrder(shownRows))
        ) {
          warnOnce(
            'base-typeahead:append-only',
            'BaseTypeahead',
            'A later list for the same query moved, removed, or inserted ' +
              'above rows already shown. After the first list for a query, ' +
              'a search source keeps the shown rows first and in order and ' +
              'adds new rows after them (spec:AST-092 FR2).',
          );
        }
        // Entries derived from the typed text (Tokenizer's create row) wait
        // for the query to settle: before then a pending server result may
        // still show the value they would offer to create.
        const entries = isFinal
          ? (__queryEntries?.(searchQuery, fetched) ?? [])
          : [];
        const shown = [...fetched, ...entries];
        resultsGenRef.current = gen;
        const firstRow = shown.length > 0 ? 0 : -1;
        const previous = shownState;
        const previousEntryCount = shownEntryCount;
        if (previous == null) {
          setHeldHeight(null);
          replaceResults(shown, entries.length, searchQuery);
          setHighlightedIndex(firstRow);
        } else {
          holdPopupInPlace();
          const previousOrder = displayOrder(previous, previousEntryCount);
          const nextOrder = displayOrder(shown, entries.length);
          if (startsWithRows(nextOrder, previousOrder)) {
            setResultList({items: shown, query: searchQuery});
            setQueryEntryCount(entries.length);
          } else {
            replaceResults(shown, entries.length, searchQuery);
          }
          // Within one query only this function sets the rows, so the updater's
          // index points into `previous`. The highlighted item keeps its
          // highlight wherever it now sits.
          setHighlightedIndex(index => {
            const id = previousOrder[index]?.id;
            const kept =
              id == null ? -1 : nextOrder.findIndex(item => item.id === id);
            return kept >= 0 ? kept : firstRow;
          });
        }
        if (fetched.length > 0) {
          shownRows = fetched;
          shownState = shown;
          shownEntryCount = entries.length;
        }
        return shown;
      };

      const announceCount = (count: number) => {
        // Announce the outcome only for an active query (not the initial
        // focus-open), so screen-reader users hear result counts / no-results.
        // An empty result is announced from the rendered row instead, so the
        // region speaks whatever the caller put there.
        if (isMountedRef.current && searchQuery.length > 0 && count > 0) {
          announce(t('@astryx.typeahead.resultCount', {count}));
        }
      };

      const context: SearchContext<T> = {
        update(items) {
          // An empty list leaves the shown rows in place; a list for a query
          // that is no longer current, or after it settled, is dropped.
          if (isSettled || searchGenRef.current !== gen || items.length === 0) {
            return;
          }
          // After a dismissal a partial list waits for the next open, like the
          // final answer; one for text the field no longer holds is dropped.
          const dismissed = dismissedRef.current;
          if (dismissed && searchQuery !== queryRef.current) {
            return;
          }
          showList(items, false);
          if (!dismissed) {
            showLayer();
          }
        },
      };

      try {
        const searchResults = await searchSource.search(searchQuery, context);
        if (searchGenRef.current !== gen) {
          return;
        }
        isSettled = true;
        const dismissed = dismissedRef.current;
        // Typed since the dismissal, with the next search still debouncing:
        // this answer is for text the field no longer holds.
        if (dismissed && searchQuery !== queryRef.current) {
          return;
        }
        const shown = showList(searchResults, true);
        if (dismissed) {
          keptAnswerRef.current = true;
          if (searchQuery.length > 0) {
            keptCountRef.current = shown.length + hiddenMatchCount;
          }
          return;
        }
        if (searchResults.length > 0 || searchQuery.length > 0) {
          showLayer();
        }
        if (searchQuery.length > 0) {
          // This query's outcome is announced now (a count) or from the
          // rendered row (an empty result). A busy start not yet announced
          // would follow it, so it is dropped.
          settleBusyAnnouncement();
        }
        announceCount(shown.length + hiddenMatchCount);
      } catch {
        if (searchGenRef.current !== gen) {
          return;
        }
        isSettled = true;
        if (closedGenRef.current === gen) {
          // The popup closed and cancelled this search, so its rejection is
          // not a failed answer: announce nothing, and keep only this query's
          // own rows.
          if (shownRows != null) {
            showList(shownRows, true);
          } else {
            replaceResults([]);
            setHighlightedIndex(-1);
            setHasSearched(false);
          }
        } else {
          // A failure settles this query. Its outcome is announced now (the
          // kept rows' count) or from the rendered empty row. So a busy start
          // not yet announced is dropped, as on success.
          if (searchQuery.length > 0) {
            settleBusyAnnouncement();
          }
          if (shownRows != null) {
            // A failed server answer keeps the last non-empty list the source
            // showed for this query, which settles it.
            announceCount(showList(shownRows, true).length + hiddenMatchCount);
          } else {
            replaceResults([]);
            setHighlightedIndex(-1);
          }
        }
      } finally {
        if (searchInFlightRef.current?.gen === gen) {
          searchInFlightRef.current = null;
        }
        if (searchGenRef.current === gen) {
          setLoading(false);
        }
      }
    },
    [
      searchSource,
      maxMenuItems,
      showLayer,
      announce,
      __queryEntries,
      setLoading,
      settleBusyAnnouncement,
      t,
      holdPopupInPlace,
      replaceResults,
    ],
  );

  const applyBootstrapResults = useCallback(
    (bootstrapResults: T[], gen: number) => {
      if (searchGenRef.current !== gen) {
        return;
      }
      resultsGenRef.current = gen;
      const shown = bootstrapResults.slice(0, maxMenuItems);
      const nextHighlightedIndex = shown.length > 0 ? 0 : -1;
      // A focus load that yields no choice, or fails (it arrives here empty),
      // closes the list rather than leaving it open and empty. A typed
      // query's empty search is not a focus load and keeps its empty-search
      // message.
      if (
        results.length === 0 &&
        shown.length === 0 &&
        highlightedIndex === -1
      ) {
        hideList();
        return;
      }
      setHeldHeight(null);
      replaceResults(shown, 0, '');
      setHighlightedIndex(nextHighlightedIndex);
      if (bootstrapResults.length > 0 && !dismissedRef.current) {
        showLayer();
      } else {
        hideList();
      }
    },
    [
      highlightedIndex,
      maxMenuItems,
      results.length,
      showLayer,
      replaceResults,
      hideList,
    ],
  );

  // Perform bootstrap
  const performBootstrap = useCallback(async () => {
    const gen = ++searchGenRef.current;
    setHasSearched(false);
    setLastSearchedQuery('');
    dismissedRef.current = false;
    let bootstrapResult: T[] | Promise<T[]>;
    try {
      bootstrapResult = searchSource.bootstrap();
    } catch {
      // A failed request offers nothing: an open list closes (FR15).
      applyBootstrapResults([], gen);
      if (searchGenRef.current === gen) {
        setLoading(false);
      }
      return;
    }

    if (Array.isArray(bootstrapResult)) {
      setLoading(false);
      applyBootstrapResults(bootstrapResult, gen);
      return;
    }

    setLoading(true);
    try {
      applyBootstrapResults(await bootstrapResult, gen);
    } catch {
      applyBootstrapResults([], gen);
    } finally {
      if (searchGenRef.current === gen) {
        setLoading(false);
      }
    }
  }, [searchSource, applyBootstrapResults, setLoading]);

  // A list shown before the caller's committed values changed is no longer
  // current (component:Tokenizer FR13, spec:AST-092 FR4). While the list is
  // open, it reloads the same query, its typed text or the focus list, from
  // the source those values now filter. A closed list stays closed; opening it loads that source.
  // Decided from the state at the moment the committed values change, with no
  // remembered outcome:
  // - at the limit: close, whatever the query (FR15);
  // - a closed list with no search waiting: stays closed, and opening it
  //   loads the current source;
  // - typed text: search it again, also replacing a search still waiting
  //   for its debounce; an empty answer shows the empty-search message;
  // - a focus list the commit emptied (no row left, no load waiting): close
  //   (FR15); with rows left, or a load waiting: load the focus list again;
  //   an empty or failed answer closes (FR15);
  // - a focus list with focus entries off: close.
  const reloadForCommittedChoices = useCallback(() => {
    const keptFocusListPicks = keptFocusListPicksRef.current;
    keptFocusListPicksRef.current = null;
    // A search waiting for its debounce would use the source from before the
    // commit, so the reload replaces it.
    const hadPendingSearch = searchTimeoutRef.current != null;
    clearSearchTimeout(searchTimeoutRef);
    if (isDisabled || !isMountedRef.current) {
      return;
    }
    if (isAtCommitLimit) {
      hideList();
      return;
    }
    if (keptFocusListPicks != null) {
      const committedIds = committedChoices?.ids;
      const isPickCommitted =
        committedIds != null &&
        [...keptFocusListPicks].some(id => committedIds.has(id));
      if (!isPickCommitted || results.length === 0) {
        // The close drops the rows, as after a pick that closes the list.
        if (isShowingRef.current) {
          keptFocusListPicksRef.current = keptFocusListPicks;
        }
        hideList();
        return;
      }
      // The commit replaced the filtered source, and the pick's render
      // already filtered the rows the same way. They stay current, so the
      // next pick keeps the list too.
      resultsGenRef.current = searchGenRef.current;
      return;
    }
    if (!isShowingRef.current && !hadPendingSearch) {
      return;
    }
    if (query.length > 0) {
      if (!isBelowMinQueryLength(query, minQueryLength)) {
        void performSearch(query);
      }
      return;
    }
    if (!hasEntriesOnFocus || (results.length === 0 && !hadPendingSearch)) {
      hideList();
      return;
    }
    void performBootstrap();
  }, [
    isDisabled,
    isAtCommitLimit,
    committedChoices,
    query,
    minQueryLength,
    hasEntriesOnFocus,
    results.length,
    performSearch,
    performBootstrap,
    hideList,
  ]);
  // The latest reload, read when the key changes, as an effect event.
  const reloadForCommittedChoicesRef = useRef(reloadForCommittedChoices);
  useIsomorphicLayoutEffect(() => {
    reloadForCommittedChoicesRef.current = reloadForCommittedChoices;
  });
  const reloadedKeyRef = useRef(committedChoicesKey);
  useIsomorphicLayoutEffect(() => {
    if (reloadedKeyRef.current === committedChoicesKey) {
      return;
    }
    reloadedKeyRef.current = committedChoicesKey;
    // The reload is a source request, started after the commit like one a
    // keystroke starts. Queued from a layout effect, it runs before paint, so
    // a list the commit emptied closes without showing empty.
    queueMicrotask(() => {
      if (reloadedKeyRef.current === committedChoicesKey) {
        reloadForCommittedChoicesRef.current();
      }
    });
  }, [committedChoicesKey]);

  // Sync the search source, layer, and live region with a query change.
  const handleQueryChange = useCallback(
    (newQuery: string) => {
      isFocusListKeptRef.current = false;
      keptFocusListPicksRef.current = null;
      queryRef.current = newQuery;
      keptCountRef.current = null;
      keptAnswerRef.current = false;
      droppedQueryRef.current = null;
      unsearchedAppQueryRef.current = null;

      clearSearchTimeout(searchTimeoutRef);

      // Nothing to search: either the field was emptied, or the query is
      // still shorter than `minQueryLength`. Both drop stale results and
      // close the menu — showing the empty state for a query that was never
      // searched would report "no results" that nobody looked for.
      if (
        (newQuery.length === 0 && !hasEntriesOnFocus) ||
        isBelowMinQueryLength(newQuery, minQueryLength)
      ) {
        searchGenRef.current++;
        searchSource.cancel?.();
        // A query too short to search can still carry entries derived from
        // the text itself. `hasSearched` stays false either way, so the menu
        // never reports "no results" for a query nobody looked for.
        const derived = __queryEntries?.(newQuery, []) ?? [];
        resultsGenRef.current = searchGenRef.current;
        replaceResults(derived, derived.length, newQuery);
        // A query the app sets while focused must close the listbox before
        // paint, as emptying the field does. The focused layout effect shares
        // this path to update the popover layer and live region and abandon
        // the search source's timer and request.
        // eslint-disable-next-line @eslint-react/set-state-in-effect -- close the popover layer in the same commit as the query the focused layout effect synchronized
        setHeldHeight(null);
        // eslint-disable-next-line @eslint-react/set-state-in-effect -- drop the highlight with the popover layer in the same commit as the query
        setHighlightedIndex(derived.length > 0 ? 0 : -1);
        // eslint-disable-next-line @eslint-react/set-state-in-effect -- drop results and the live-region search state in the same commit as the query
        setHasSearched(false);
        // eslint-disable-next-line @eslint-react/set-state-in-effect -- clear the searched query with the cleared results in the same commit
        setLastSearchedQuery('');
        // Bumping the generation abandons any in-flight search, which means
        // its own `finally` will decline to clear this — so clear it here or
        // the field spins forever. Backspacing below the threshold on a remote
        // source is the everyday way to hit that.
        setLoading(false);
        // Clear any lingering result-count / no-results announcement.
        announce('');
        if (derived.length > 0) {
          showLayer();
        } else {
          hideList();
        }
        return;
      }

      const triggerSearch = () => {
        if (newQuery.length > 0) {
          void performSearch(newQuery);
        } else if (hasEntriesOnFocus) {
          void performBootstrap();
        }
      };

      if (debounceMs <= 0) {
        triggerSearch();
      } else {
        searchTimeoutRef.current = setTimeout(() => {
          searchTimeoutRef.current = null;
          triggerSearch();
        }, debounceMs);
      }
    },
    [
      replaceResults,
      hasEntriesOnFocus,
      minQueryLength,
      __queryEntries,
      showLayer,
      performSearch,
      performBootstrap,
      hideList,
      debounceMs,
      searchSource,
      announce,
      setLoading,
    ],
  );

  // No field event fires when the app changes `query` while the input has
  // focus. Expire the pick-echo flag after its commit. Sync an enabled,
  // focused `query` change with the search source, layer, and live region.
  useIsomorphicLayoutEffect(() => {
    const wasPickClear = pickClearedRef.current;
    pickClearedRef.current = false;
    if (prevQueryPropRef.current === queryProp) {
      return;
    }
    prevQueryPropRef.current = queryProp;
    if (queryProp === undefined) {
      return;
    }
    if (wasPickClear && queryProp === '') {
      unsearchedAppQueryRef.current = null;
      return;
    }
    const input = inputRef.current;
    const isInputFocused =
      isFocusedRef.current ||
      (input != null && input.ownerDocument.activeElement === input);
    if (isDisabled || !isInputFocused) {
      unsearchedAppQueryRef.current = queryProp || null;
      // A list left open when the field became disabled answers a query that
      // is no longer current once the app changes `query`. Its rows drop and
      // the layer closes, without a search or an announcement.
      if (
        isDisabled &&
        isShowingRef.current &&
        !isDialogMenuRef.current &&
        listQuery !== queryProp
      ) {
        resultsGenRef.current = ++searchGenRef.current;
        replaceResults([]);
        setHasSearched(false);
        setLastSearchedQuery('');
        hideListRef.current();
      }
      return;
    }
    handleQueryChange(queryProp);
  }, [
    query,
    queryProp,
    listKey,
    isDisabled,
    handleQueryChange,
    replaceResults,
  ]);

  // Controlled fields report keystrokes without starting a search. The focused
  // layout effect searches the value the app keeps in `query`.
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      pickClearedRef.current = false;
      const next = e.target.value;
      onChangeQuery?.(next);
      if (!isQueryControlled) {
        setUncontrolledQuery(next);
        handleQueryChange(next);
      }
    },
    [isQueryControlled, onChangeQuery, handleQueryChange],
  );

  // A caller can recreate the source without changing its visible results.
  // Source changes still invalidate pending work and cached rows on reopen.
  const hasCurrentRows = useCallback(
    () => listQuery === queryRef.current,
    [listQuery],
  );

  // Handle item selection
  const handleSelect = useCallback(
    (item: T, option?: HTMLDivElement) => {
      if (isDisabled) {
        return;
      }
      if (!hasCurrentRows()) {
        // The row can gain focus on press, then become stale before release.
        if (option?.matches(':focus')) {
          inputRef.current?.focus({preventScroll: true});
        }
        return;
      }
      // A pick from the settled focus list of a field with committed choices
      // keeps the input focused and the list open while another loaded choice
      // remains. The next choice in the shown order becomes active, or the
      // one before it when the pick was last. The list keeps its rows, so a
      // press elsewhere or Tab still closes it as usual.
      const pickedIndex = displayedResults.findIndex(
        other => other.id === item.id,
      );
      const nextIndex =
        pickedIndex + 1 < displayedResults.length
          ? pickedIndex + 1
          : pickedIndex - 1;
      const keepsFocusList =
        committedChoices != null &&
        !isAtCommitLimit &&
        hasEntriesOnFocus &&
        query === '' &&
        !isLoading &&
        searchTimeoutRef.current == null &&
        !isDialogMenu &&
        popover.isOpen &&
        resultsGenRef.current === searchGenRef.current &&
        pickedIndex >= 0 &&
        nextIndex >= 0;
      if (keepsFocusList) {
        keptFocusListPicksRef.current = new Set([
          ...(keptFocusListPicksRef.current ?? []),
          item.id,
        ]);
        isFocusListKeptRef.current = true;
        openRequestedRef.current = false;
        onChange(item);
        openRequestedRef.current = false;
        setHighlightedIndex(nextIndex);
        inputRef.current?.focus();
        return;
      }
      keptFocusListPicksRef.current = null;
      // Bump generation to invalidate any in-flight async searches
      searchGenRef.current++;
      clearSearchTimeout(searchTimeoutRef);
      searchSource.cancel?.();
      // A caller that opens the menu from `onChange` (to switch it to a
      // dialog, say) keeps it open through the pick, so it does not flicker.
      openRequestedRef.current = false;
      onChange(item);
      const keepsMenuOpen = openRequestedRef.current;
      openRequestedRef.current = false;
      // The pick empties the input, which is a change to the query like any
      // typed one. A query that was already empty (a pick from the focus list)
      // did not change. A controlled field reports the empty text and leaves
      // the shown value to the app: hold `query` to keep the text.
      if (!isQueryControlled) {
        setUncontrolledQuery('');
        queryRef.current = '';
      } else if (query !== '') {
        pickClearedRef.current = true;
      }
      if (query !== '') {
        onChangeQuery?.('');
      }
      replaceResults([]);
      setHeldHeight(null);
      setHasSearched(false);
      setLastSearchedQuery('');
      // A pick can cancel a search while its partial results are visible.
      // The invalidated search will not clear the busy state itself.
      setLoading(false);
      if (keepsMenuOpen) {
        pickKeptOpenRef.current = true;
        return;
      }
      popover.hide();
      inputRef.current?.focus();
    },
    [
      isDisabled,
      hasCurrentRows,
      displayedResults,
      committedChoices,
      isAtCommitLimit,
      hasEntriesOnFocus,
      isLoading,
      isDialogMenu,
      onChange,
      onChangeQuery,
      query,
      isQueryControlled,
      popover,
      searchSource,
      setLoading,
      replaceResults,
    ],
  );

  // A pick from a list that can stay open keeps DOM focus on the input. A
  // press on an option then does not move focus into the popup, so the
  // popup does not return focus to the input when a later press elsewhere
  // closes it.
  const canKeepFocusList =
    committedChoices != null &&
    hasEntriesOnFocus &&
    query === '' &&
    !isDialogMenu;
  const handleOptionMouseDown = (event: React.MouseEvent) => {
    if (canKeepFocusList || !hasCurrentRows()) {
      event.preventDefault();
    }
  };

  // Shared by handleFocus and handleClick: bootstrap entries if none are
  // loaded yet, or re-show cached results that haven't been invalidated by
  // a selection since (comparing the two generation refs catches that).
  // Results cached from a replaced search source count as none, so focusing
  // an empty field bootstraps the new source instead of opening nothing.
  // Results a selection invalidated still keep the menu closed when the
  // selection returns focus to the input.
  // An open request while the typed text's search is still running waits for
  // that answer instead of starting another one.
  const resumePendingSearch = useCallback(() => {
    const inFlight = searchInFlightRef.current;
    if (
      inFlight == null ||
      inFlight.gen !== searchGenRef.current ||
      inFlight.query !== queryRef.current
    ) {
      return false;
    }
    dismissedRef.current = false;
    setLoading(true);
    return true;
  }, [setLoading]);

  // The one reopen path for every open trigger. The field is busy again only
  // while the query's search is still pending. Rows on hand for the text the
  // field holds show at once, and the layer's show announces a kept count. An
  // empty answer shows only when it arrived while the popup was dismissed.
  // Results a replaced source or an older query left behind count as none.
  // Text whose search a dismissal dropped is searched now. Returns false when
  // nothing is on hand or pending, so the caller loads.
  const openWithKeptAnswer = useCallback(
    (highlightFirst: boolean) => {
      const isPending = resumePendingSearch();
      const isCurrent =
        resultsGenRef.current >= sourceGenRef.current &&
        resultsGenRef.current === searchGenRef.current &&
        listQuery === query;
      const hasRows =
        results.length > 0 && (query.length > 0 || hasEntriesOnFocus);
      if (isCurrent && (hasRows || (keptAnswerRef.current && !isPending))) {
        showLayer();
        if (highlightFirst) {
          setHighlightedIndex(results.length > 0 ? 0 : -1);
        }
        return true;
      }
      if (isPending) {
        return true;
      }
      // Text typed just before a dismissal is never left unsearched.
      const dropped = droppedQueryRef.current;
      if (
        dropped != null &&
        dropped === queryRef.current &&
        dropped.length > 0 &&
        !isBelowMinQueryLength(dropped, minQueryLength)
      ) {
        droppedQueryRef.current = null;
        void performSearch(dropped);
        return true;
      }
      return false;
    },
    [
      resumePendingSearch,
      results.length,
      query,
      listQuery,
      hasEntriesOnFocus,
      showLayer,
      minQueryLength,
      performSearch,
    ],
  );

  const openIfEligible = useCallback(() => {
    if (isDisabled) {
      return;
    }
    if (openWithKeptAnswer(false)) {
      unsearchedAppQueryRef.current = null;
      return;
    }
    const hasBootstrapResults =
      results.length > 0 &&
      resultsGenRef.current >= sourceGenRef.current &&
      listQuery === '';
    if (hasEntriesOnFocus && !hasBootstrapResults && query.length === 0) {
      void performBootstrap();
    } else if (unsearchedAppQueryRef.current === query) {
      handleQueryChange(query);
    }
  }, [
    isDisabled,
    openWithKeptAnswer,
    hasEntriesOnFocus,
    results.length,
    query,
    listQuery,
    performBootstrap,
    handleQueryChange,
  ]);

  // Handle focus
  const handleFocus = useCallback(() => {
    isFocusedRef.current = true;
    if (isDialogFocusReturnRef.current) {
      return;
    }
    openIfEligible();
  }, [openIfEligible]);

  // Handle click — a click that focuses a previously-unfocused input is already
  // covered by handleFocus. A click on an input that is already focused
  // dispatches no focus event. That is common: selecting a result or committing
  // a token elsewhere focuses this input from code and closes the dropdown.
  // Without this handler, the dropdown does not reopen until the user clicks
  // away and back. See wasAlreadyFocusedRef above for how the two cases are
  // told apart.
  const handleClick = useCallback(() => {
    if (isDisabled || !wasAlreadyFocusedRef.current || popover.isOpen) {
      return;
    }
    if (
      hasEntriesOnFocus &&
      query.length === 0 &&
      resultsGenRef.current !== searchGenRef.current
    ) {
      void performBootstrap();
      return;
    }
    openIfEligible();
  }, [
    isDisabled,
    popover.isOpen,
    hasEntriesOnFocus,
    query.length,
    performBootstrap,
    openIfEligible,
  ]);

  // Handle blur — close the dropdown when focus leaves the input for an
  // element that is neither inside the field wrapper (anchor) nor inside the
  // dropdown popover. The outside-press watch only answers pointer presses
  // and Escape stays on the layer stack; neither closes the list when focus
  // moves away via the keyboard (Tab) or programmatically, which would
  // otherwise leave an orphaned open menu. Clicking a result moves focus onto the option (it is
  // tabIndex={-1}, so it lives inside the popover) and selection re-focuses the
  // input, so this only closes on a genuine focus-out of the whole field.
  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLInputElement>) => {
      isFocusedRef.current = false;
      pickClearedRef.current = false;
      // A dialog-role menu takes focus from the input, so a blur keeps it.
      if (isDialogMenuRef.current) {
        return;
      }
      if (
        !popover.isOpen &&
        !loadingRef.current &&
        searchTimeoutRef.current == null
      ) {
        return;
      }
      const anchorEl = anchorRef?.current ?? fallbackAnchorRef.current;
      if (isFocusInsideOwnedLayer(e.relatedTarget, anchorEl, popover.id)) {
        return;
      }
      if (popover.isOpen) {
        noteOutsideDismissal(e.currentTarget.ownerDocument);
        popover.hide();
        return;
      }
      // Focus left before pending or scheduled work opened the popup; it
      // must not open it afterwards.
      dismiss();
    },
    [popover, anchorRef, dismiss],
  );

  // Keyboard navigation
  const trailingKeyDown = useTrailingKeyDown();
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      externalOnKeyDown?.(e);
      if (e.defaultPrevented) {
        return;
      }

      // An IME candidate window uses Enter to commit the composition and
      // Escape/ArrowUp/ArrowDown/Home/End to navigate its own candidates.
      // Without this guard, a composing Enter both fires handleSelect AND
      // clears the input, so the IME's
      // subsequent compositionend then writes the still-pending syllable
      // into the freshly-cleared field -- producing a second, spurious
      // selection on the next real Enter.
      if (isImeKeyEvent(e.nativeEvent)) {
        return;
      }

      // A focusable-disabled field opens no list and picks nothing; it only
      // lets a list that was open before it became disabled close.
      if (isDisabled) {
        // Enter on a list that is still open picks nothing, and must not
        // submit an enclosing form either, as it would not while enabled.
        if (popover.isOpen && e.key === 'Enter') {
          e.preventDefault();
        }
        if (popover.isOpen && (e.key === 'Escape' || e.key === 'Tab')) {
          if (e.key === 'Escape') {
            e.preventDefault();
          }
          popover.hide();
        }
        return;
      }

      if (!popover.isOpen) {
        if (isDialogMenu) {
          return;
        }
        // Escape before the first list shows still dismisses: the answer of a
        // search that runs or waits on its debounce must not open the popup.
        if (
          e.key === 'Escape' &&
          (loadingRef.current || searchTimeoutRef.current != null)
        ) {
          dismiss();
          return;
        }
        if (e.key === 'ArrowDown' && (hasEntriesOnFocus || query.length > 0)) {
          e.preventDefault();
          // Results held from a replaced search source are not current, and
          // results an older query left behind are not shown either: both
          // count as none.
          if (openWithKeptAnswer(true)) {
            // Rows on hand or the pending search's answer open the popup.
          } else if (
            query.length > 0 &&
            !isBelowMinQueryLength(query, minQueryLength)
          ) {
            clearSearchTimeout(searchTimeoutRef);
            void performSearch(query);
          } else if (query.length === 0 && hasEntriesOnFocus) {
            // Only an empty field falls back to the bootstrap entries; for
            // typed text they would be suggestions that ignore it.
            void performBootstrap();
          }
        }
        return;
      }

      // A dialog-role menu has no options for the input to move through, so
      // the input only closes it.
      if (isDialogMenu) {
        if (e.key === 'Escape') {
          e.preventDefault();
          popover.hide();
        }
        return;
      }

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          if (results.length > 0) {
            setHighlightedIndex(prev =>
              prev < results.length - 1 ? prev + 1 : 0,
            );
          }
          break;
        case 'ArrowUp':
          e.preventDefault();
          if (results.length > 0) {
            setHighlightedIndex(prev =>
              prev > 0 ? prev - 1 : results.length - 1,
            );
          }
          break;
        case 'Enter':
          e.preventDefault();
          if (e.repeat) {
            // A list kept open after a pick moves its highlight. Each repeat of
            // a held Enter would then pick the next row.
            break;
          }
          if (highlightedIndex >= 0 && highlightedIndex < results.length) {
            handleSelect(displayedResults[highlightedIndex]);
          }
          break;
        case 'Escape':
          e.preventDefault();
          popover.hide();
          break;
        case 'Tab':
          // Dismiss here rather than from the blur this press produces:
          // hiding a top-layer popover during the focusout makes Chrome
          // abandon the in-flight focus move and drop focus to <body>, so the
          // user's Tab appears to do nothing. Selector and MultiSelector
          // already dismiss on this keydown.
          popover.hide();
          break;
        case 'Home':
          if (popover.isOpen) {
            e.preventDefault();
            if (results.length > 0) {
              setHighlightedIndex(0);
            }
          }
          break;
        case 'End':
          if (popover.isOpen) {
            e.preventDefault();
            if (results.length > 0) {
              setHighlightedIndex(results.length - 1);
            }
          }
          break;
      }
    },
    [
      isDisabled,
      isDialogMenu,
      popover,
      results,
      displayedResults,
      highlightedIndex,
      handleSelect,
      hasEntriesOnFocus,
      query,
      minQueryLength,
      performBootstrap,
      performSearch,
      openWithKeptAnswer,
      dismiss,
      externalOnKeyDown,
    ],
  );

  // The handle's listbox open: show current results, or load them.
  const openListbox = useCallback(() => {
    if (openWithKeptAnswer(false)) {
      return;
    }
    const isQueryBelowMinLength = isBelowMinQueryLength(query, minQueryLength);
    if (query.length > 0 && !isQueryBelowMinLength) {
      void performSearch(query);
    } else if (hasEntriesOnFocus && !isQueryBelowMinLength) {
      void performBootstrap();
    }
  }, [
    query,
    minQueryLength,
    hasEntriesOnFocus,
    performSearch,
    performBootstrap,
    openWithKeptAnswer,
  ]);

  useImperativeHandle(
    handleRef,
    () => ({
      open() {
        openRequestedRef.current = true;
        const pressed = pressedOpenerRef?.current;
        if (pressedOpenerRef != null) {
          pressedOpenerRef.current = null;
        }
        const active = inputRef.current?.ownerDocument.activeElement;
        openerAtRequestRef.current =
          pressed?.isConnected === true
            ? pressed
            : active instanceof HTMLElement &&
                findMenuLayer(inputRef.current)?.contains(active) !== true
              ? active
              : null;
        setOpenRequest(request => request + 1);
      },
      close() {
        popover.hide();
      },
    }),
    [popover, pressedOpenerRef],
  );

  const handledOpenRequestRef = useRef(openRequest);
  useIsomorphicLayoutEffect(() => {
    if (handledOpenRequestRef.current === openRequest) {
      return;
    }
    handledOpenRequestRef.current = openRequest;
    const isAfterPick = pickKeptOpenRef.current;
    pickKeptOpenRef.current = false;
    if (isDisabled) {
      openerAtRequestRef.current = null;
      return;
    }
    if (isAfterPick && !isDialogMenu) {
      // The pick emptied the list. Focus goes back to the input. The list
      // loads its focus entries, or closes when there are none.
      inputRef.current?.focus();
      if (hasEntriesOnFocus) {
        void performBootstrap();
      } else {
        popover.hide();
      }
      return;
    }
    if (popover.isOpen) {
      return;
    }
    if (isDialogMenu) {
      popover.show();
    } else {
      openListbox();
    }
  }, [
    openRequest,
    isDisabled,
    popover,
    isDialogMenu,
    hasEntriesOnFocus,
    performBootstrap,
    openListbox,
  ]);

  // A listbox-role menu's content outside the list is information only:
  // anything a person acts on must be a result, so the arrow keys reach it.
  useEffect(() => {
    if (
      !isDevBuild ||
      !popover.isOpen ||
      menu?.role !== 'listbox' ||
      menu.render == null
    ) {
      return;
    }
    const list = dropdownRef.current;
    const layer = list?.closest<HTMLElement>('[popover]');
    if (list == null || layer == null) {
      return;
    }
    const outsideList = Array.from(
      layer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ).filter(element => !list.contains(element));
    if (outsideList.length > 0) {
      warnOnce(
        'base-typeahead:menu-control-outside-list',
        'BaseTypeahead',
        'A listbox menu renders a control outside the result list. The arrow ' +
          'keys cannot reach it: make it a result in the list instead.',
      );
    }
  });

  // Option ids follow the item, not the row. So the active descendant keeps
  // naming the same option while rows are added after it, and a screen reader
  // does not re-read it. A repeated id in one list falls back to its row so DOM
  // ids stay unique.
  const optionIds = useMemo(() => {
    const seen = new Set<string>();
    return displayedResults.map((item, index) => {
      const byItem = `${listboxId}-option-${encodeURIComponent(item.id)}`;
      const id = seen.has(byItem) ? `${byItem}-${index}` : byItem;
      seen.add(byItem);
      return id;
    });
  }, [displayedResults, listboxId]);
  const getItemId = useCallback(
    (index: number) => optionIds[index] ?? `${listboxId}-option-${index}`,
    [optionIds, listboxId],
  );

  // Keep the highlighted option visible during keyboard navigation; hover
  // highlights never scroll. Both sides live in useHighlightedOptionScroll. The
  // scroll follows the highlighted option's id and its list. So rows that a
  // later list appends below do not scroll a list the person has scrolled.
  const highlightedOptionId = optionIds[highlightedIndex];
  const getHighlightedOptionId = useCallback(
    (index: number) => highlightedOptionId ?? `${listboxId}-option-${index}`,
    [highlightedOptionId, listboxId],
  );
  const highlightOnHover = useHighlightedOptionScroll({
    isOpen: popover.isOpen,
    highlightedIndex,
    setHighlightedIndex,
    getOptionId: getHighlightedOptionId,
    itemCount: listKey,
  });

  const selectedKey =
    value == null ? null : getKey(value.id, () => results.indexOf(value));

  // The caret goes to the end of the opening query when the input mounts, as
  // after typing.
  const placeOpeningCaret = useCallback(
    (input: HTMLInputElement | null) => {
      if (input != null && openingQuery !== '') {
        input.setSelectionRange(openingQuery.length, openingQuery.length);
      }
    },
    [openingQuery],
  );

  // Unmount: clear the pending debounce, cancel in-flight work and a press's
  // pending show, and stop announcing for a field that is gone. A flag rather than a generation bump,
  // so StrictMode's simulated unmount keeps a search or bootstrap started
  // during mount.
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearSearchTimeout(searchTimeoutRef);
      prevSearchSourceRef.current.cancel?.();
      pressRef.current?.unsubscribe();
      pressRef.current = null;
      if (showFrameRef.current != null) {
        cancelAnimationFrame(showFrameRef.current);
        showFrameRef.current = null;
      }
    };
  }, []);

  const listbox = (
    <div
      ref={dropdownRef}
      id={listboxId}
      role="listbox"
      aria-label={t('@astryx.typeahead.searchResults')}
      {...mergeProps(
        themeProps('typeahead-dropdown'),
        stylex.props(
          styles.dropdown,
          heldHeight != null && styles.dropdownHeld(heldHeight),
        ),
      )}>
      {results.length === 0 && hasSearched && !isSearchPending ? (
        <div
          ref={emptyStateRef}
          role="option"
          aria-disabled="true"
          {...mergeProps(
            themeProps('typeahead-empty-state'),
            stylex.props(styles.emptyState),
          )}>
          {emptySearchText}
        </div>
      ) : (
        (() => {
          let flatIndex = 0;
          const renderOption = (item: T) => {
            const index = flatIndex++;
            const itemKey = getKey(item.id, index);
            const isSelected = itemKey === selectedKey;
            return (
              <div
                key={itemKey}
                id={getItemId(index)}
                role="option"
                aria-selected={isSelected}
                tabIndex={-1}
                onMouseDown={handleOptionMouseDown}
                onClick={event => handleSelect(item, event.currentTarget)}
                // Highlight follows pointer movement, not pointer
                // presence: a menu that opens or reflows under a resting
                // pointer keeps its keyboard highlight, so Enter acts on
                // the option the user was shown, not the one that
                // happened to appear under the cursor.
                onMouseMove={() => highlightOnHover(index)}
                {...mergeProps(
                  themeProps('typeahead-option', {
                    size,
                    highlighted:
                      index === highlightedIndex ? 'highlighted' : null,
                    selected: isSelected ? 'selected' : null,
                  }),
                  stylex.props(
                    styles.item,
                    itemSizeStyles[size],
                    index === highlightedIndex && styles.itemHighlighted,
                    isSelected && styles.itemSelected,
                  ),
                )}>
                <span {...stylex.props(styles.itemContent)}>
                  <InteractiveHostContext value={true}>
                    {renderItem ? (
                      renderItem(item)
                    ) : (
                      <TypeaheadItem item={item} xstyle={styles.defaultItem} />
                    )}
                  </InteractiveHostContext>
                </span>
                {isSelected && <Icon icon="check" size="sm" color="primary" />}
              </div>
            );
          };

          const sourceEnd = results.length - queryEntryCount;
          const grouped = groupItems(results.slice(0, sourceEnd), {
            ungroupedFirst: true,
          }).map(group => {
            const options = group.items.map(renderOption);
            if (group.heading == null) {
              return options;
            }
            return (
              <div
                key={`group-${group.heading}`}
                role="group"
                aria-label={group.heading}>
                <div aria-hidden="true" {...stylex.props(styles.groupHeading)}>
                  {group.heading}
                </div>
                {options}
              </div>
            );
          });
          // Entries derived from the typed text follow every group.
          return [...grouped, ...results.slice(sourceEnd).map(renderOption)];
        })()
      )}
    </div>
  );
  const closeMenu = () => popover.hide();
  let menuContent: ReactNode = listbox;
  if (menu?.role === 'dialog') {
    // The popover itself is the named dialog (usePopover's dialog role).
    menuContent = menu.render({query, close: closeMenu});
  } else if (menu?.render != null) {
    menuContent = menu.render({
      listbox,
      query,
      isBusy: isLoading,
      isEmptySearch: results.length === 0 && hasSearched && !isSearchPending,
      close: closeMenu,
    });
  }

  const content = (
    <>
      <input
        {...fieldEditorProps}
        {...rest}
        ref={useMergedRefs(ref, inputRef, fallbackAnchorRef, placeOpeningCaret)}
        id={inputId}
        type="text"
        role="combobox"
        aria-expanded={popover.isOpen}
        aria-controls={isDialogMenu ? popover.id : listboxId}
        aria-haspopup={isDialogMenu ? 'dialog' : undefined}
        aria-activedescendant={
          popover.isOpen &&
          !isDialogMenu &&
          highlightedIndex >= 0 &&
          highlightedIndex < results.length
            ? getItemId(highlightedIndex)
            : undefined
        }
        aria-autocomplete="list"
        aria-busy={isLoading || undefined}
        aria-describedby={inputAriaDescribedBy}
        aria-label={label ?? nativeAriaLabel}
        aria-labelledby={inputAriaLabelledBy}
        aria-disabled={isFocusableDisabled ? 'true' : undefined}
        tabIndex={resolvedInputTabIndex}
        value={query}
        onChange={handleInputChange}
        onPointerDown={composeEventHandlers(event => {
          // Captured before the browser's own default action moves focus
          // onto the input as part of this same pointerdown — see
          // wasAlreadyFocusedRef above.
          wasAlreadyFocusedRef.current =
            event.currentTarget.ownerDocument.activeElement ===
            event.currentTarget;
          trackPress(event);
        }, onPointerDownProp)}
        onFocus={composeEventHandlers(handleFocus, onFocusProp)}
        onClick={composeEventHandlers(handleClick, onClickProp)}
        onBlur={composeEventHandlers(handleBlur, onBlurProp)}
        onKeyDown={
          trailingKeyDown
            ? event => {
                handleKeyDown(event);
                trailingKeyDown(event);
              }
            : handleKeyDown
        }
        placeholder={placeholder}
        // When a disabled-reason tooltip is shown the input keeps focusability
        // via aria-disabled + readOnly instead of the native disabled
        // attribute. Query and text mutation, opening and picking are blocked
        // by the handlers above.
        disabled={isDisabled && !isFocusableDisabled}
        readOnly={isFocusableDisabled || undefined}
        autoFocus={hasAutoFocus}
        data-autofocus={hasAutoFocus || undefined}
        autoComplete="off"
        // Autocorrect would rewrite names and identifiers. The key is only a
        // label: Enter still commits the highlighted option.
        {...textEntryTraitAttributes({
          enterKeyHint: 'search',
          hasAutoCorrect: false,
        })}
        {...mergeProps(
          stylex.props(
            styles.input,
            isDisabled && styles.inputDisabled,
            inputXStyle,
            xstyle,
          ),
          className,
          style,
        )}
      />
      {isLoading && busyLane == null && (
        <span {...stylex.props(styles.loadingStatus)}>
          {/* Named, never live: the typeahead announces its search. */}
          <SpinnerOwnerContext value={true}>
            <Spinner
              size="sm"
              aria-label={t('@astryx.typeahead.loading')}
              role="img"
            />
          </SpinnerOwnerContext>
        </span>
      )}
      {popover.render(
        // The committed values and the opening query belong to this field. A
        // field rendered in its menu has its own, so it does not read them.
        <CommittedChoicesKeyContext value={undefined}>
          <OpeningQueryContext value={null}>{menuContent}</OpeningQueryContext>
        </CommittedChoicesKeyContext>,
        {
          placement: 'below',
          alignment: 'start',
          offset: spacingVars['--spacing-1'],
          xstyle: [
            styles.popover,
            menuWidth != null &&
              styles.popoverCustomWidth(
                clampInlineSize(
                  menuWidth,
                  layerViewportInset.maxInlineSizeFallback,
                ),
              ),
          ],
        },
      )}
    </>
  );
  return focusWiring == null ? (
    content
  ) : (
    <BaseTypeaheadFocusContext value={null}>
      {content}
    </BaseTypeaheadFocusContext>
  );
} as <T extends SearchableItem>(
  props: BaseTypeaheadProps<T>,
) => React.ReactElement;

(BaseTypeahead as {displayName?: string}).displayName = 'BaseTypeahead';
