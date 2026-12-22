// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file hooks.ts
 * @input Uses React hooks, the shared useTypeahead hook, MultiSelectorOptionData type
 * @output Exports useMultiCombobox hook, and the internal
 *   useMultiComboboxInternal and useMultiSelectorActiveOptionAnnouncement that
 *   MultiSelector.tsx uses
 * @position Public hook, exported from the MultiSelector entry point; the
 *   internal hooks are not exported there
 *
 * SYNC: When modified, update:
 * - /packages/core/src/MultiSelector/index.ts
 * - /packages/core/src/MultiSelector/useMultiCombobox.doc.mjs
 */

import {useCallback, useState} from 'react';
import {useAnnounce} from '../hooks/useAnnounce';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/MultiSelector/hooks.generated';
import {isIosWebKit} from '../utils/touchQueries';
import {isRtlElement} from '../hooks/isRtlElement';
import {useHighlightedOptionHover} from '../hooks/useHighlightedOptionScroll';
import type {MultiSelectorOptionData} from './types';
import {useTypeahead} from '../hooks/useTypeahead';
import {enabledEdgeIndex} from '../utils/enabledEdgeIndex';

interface UseMultiComboboxOptions {
  selectableItems: MultiSelectorOptionData[];
  isDisabled?: boolean;
  isOpen: boolean;
  hasSearch?: boolean;
  onOpen: () => unknown;
  onClose: () => void;
  onToggle: (itemValue: string) => void;
  /**
   * Clear all selected values. When provided, pressing Delete or Backspace on
   * the closed trigger clears the selection — a keyboard equivalent of the
   * clear button (comboboxes-2). No-op when the popup is open or search is on.
   */
  onClear?: () => void;
  /**
   * Whether at least one value is selected (i.e. there is something to clear).
   * The Delete/Backspace clear path is skipped when false.
   */
  hasValue?: boolean;
  listboxId: string;
  /**
   * Whether the popup is a grid. Its rows pair an option cell with an action
   * cell. The inline-end arrow moves the highlight from the option to the
   * action, and the inline-start arrow moves it back. Enter on the action cell
   * activates the caller's control instead of toggling.
   */
  isGrid?: boolean;
  /** Whether the row at `index` carries an action to move to. */
  rowHasAction?: (index: number) => boolean;
  /** Activate the control in the highlighted row's action cell. */
  onActivateAction?: (index: number) => void;
}

// The options MultiSelector's own trigger passes: those of the public hook,
// and whether the open list is in the document.
interface UseMultiComboboxInternalOptions extends UseMultiComboboxOptions {
  /**
   * Whether the open list is in the document. False while an open waits for
   * its surface to load. A second press, Enter, Space, the highlight keys and
   * a typed letter then leave that open as it is.
   * Defaults to `isOpen`.
   */
  isListShown?: boolean;
}

/** The keys that move the highlight across the options of an open list. */
const HIGHLIGHT_KEYS: ReadonlySet<string> = new Set([
  'ArrowDown',
  'ArrowUp',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

/** Which cell of the highlighted row the highlight is on. */
export type MultiComboboxCell = 'option' | 'action';

interface UseMultiComboboxResult {
  highlightedIndex: number;
  setHighlightedIndex: (index: number) => void;
  /** `'action'` only in a grid, while the highlight is on the action cell. */
  highlightedCell: MultiComboboxCell;
  getItemId: (index: number) => string;
  /** Id of the action cell of the row at `index` (the active descendant there). */
  getActionCellId: (index: number) => string;
  /** The element `aria-activedescendant` names, or undefined. */
  activeDescendantId: string | undefined;
  onTriggerClick: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onItemMouseEnter: (
    item: MultiSelectorOptionData,
    index: number,
    cell?: MultiComboboxCell,
  ) => void;
}

registerEnglishFallback(english);

/**
 * The keyboard-move callback for MultiSelector: on iOS WebKit it announces
 * the active option politely, with its name, `selected` when it is, and its
 * position. In a grid, a move to an option's action cell announces the
 * action's name, which `getActionName` reads. iOS VoiceOver ignores `aria-activedescendant`; elsewhere screen
 * readers follow it, and an announcement would say each move twice. Remove
 * the announcement once iOS VoiceOver follows `aria-activedescendant`. A new
 * move replaces a name not yet spoken. `items` are the options in list
 * order; `isSelected` tells whether one is selected.
 *
 * SYNC: Selector's useActiveOptionAnnouncement (Selector/hooks.ts) makes the
 * same announcement. Keep the words, the count, the iOS gate and the removal
 * condition the same in both.
 */
export function useMultiSelectorActiveOptionAnnouncement<
  I extends {readonly value: string; readonly label?: string},
>(
  items: ReadonlyArray<I>,
  isSelected: (item: I) => boolean,
  getActionName?: (index: number) => string | undefined,
): (index: number, cell?: MultiComboboxCell) => void {
  const t = useComponentTranslator();
  const announce = useAnnounce({hasReplace: true});
  return useCallback(
    (index: number, cell: MultiComboboxCell = 'option') => {
      const item = items[index];
      if (item == null || !isIosWebKit()) {
        return;
      }
      if (cell === 'action') {
        const name = getActionName?.(index);
        if (name) {
          announce(name);
        }
        return;
      }
      announce(
        t(
          isSelected(item)
            ? '@astryx.selector.activeOptionSelected'
            : '@astryx.selector.activeOption',
          {
            label: item.label ?? item.value,
            position: index + 1,
            total: items.length,
          },
        ),
      );
    },
    [announce, items, isSelected, getActionName, t],
  );
}

/**
 * Handles keyboard navigation and toggle logic for multi-select combobox.
 * Works like useCombobox (index-based) but toggling does NOT close the dropdown.
 *
 * The caller must ensure selectableItems is in the same order as the rendered DOM.
 */
export function useMultiCombobox({
  ...options
}: UseMultiComboboxOptions): UseMultiComboboxResult {
  return useMultiComboboxInternal(options);
}

/**
 * The mouse entry returns whether it takes the highlight. A disabled option
 * cell does not.
 */
interface UseMultiComboboxInternalResult extends Omit<
  UseMultiComboboxResult,
  'onItemMouseEnter'
> {
  onItemMouseEnter: (
    item: MultiSelectorOptionData,
    index: number,
    cell?: MultiComboboxCell,
  ) => boolean;
}

/**
 * `useMultiCombobox` with MultiSelector's held open: an open whose list is not
 * in the document yet. `onKeyboardHighlight` runs after each move of the
 * highlight by a key, with the new index, so the caller can announce the
 * active option; a grid's move between a row's cells passes the cell it
 * moved to. Internal; not exported from the package.
 */
export function useMultiComboboxInternal(
  {
    selectableItems,
    isDisabled = false,
    isOpen,
    isListShown = isOpen,
    hasSearch = false,
    onOpen,
    onClose,
    onToggle,
    onClear,
    hasValue = false,
    listboxId,
    isGrid = false,
    rowHasAction,
    onActivateAction,
  }: UseMultiComboboxInternalOptions,
  onKeyboardHighlight?: (index: number, cell?: MultiComboboxCell) => void,
): UseMultiComboboxInternalResult {
  const [highlightedIndex, setHighlightedIndexState] = useState<number>(-1);
  const [highlightedCell, setHighlightedCell] =
    useState<MultiComboboxCell>('option');
  // Every move between rows lands on the option cell.
  const setHighlightedIndex = useCallback((index: number) => {
    setHighlightedIndexState(index);
    setHighlightedCell('option');
  }, []);
  const highlightByKey = useCallback(
    (index: number) => {
      setHighlightedIndex(index);
      if (index >= 0) {
        onKeyboardHighlight?.(index);
      }
    },
    [onKeyboardHighlight, setHighlightedIndex],
  );

  // A match on the closed control opens the list on that option.
  const typeahead = useTypeahead({
    getItemLabels: () => selectableItems.map(item => item.label),
    isDisabled: index => selectableItems[index]?.disabled === true,
    getCurrentIndex: () => (isOpen ? highlightedIndex : -1),
    onMatch: index => {
      // A held open shows no option yet, so it keeps its opening option.
      if (isOpen && !isListShown) {
        return;
      }
      if (isOpen || onOpen() !== false) {
        highlightByKey(index);
      }
    },
  });
  const resetTypeahead = typeahead.reset;

  const getItemId = useCallback(
    (index: number) => `${listboxId}-item-${index}`,
    [listboxId],
  );
  const getActionCellId = useCallback(
    (index: number) => `${listboxId}-item-${index}-action`,
    [listboxId],
  );
  const activeDescendantId =
    isOpen && highlightedIndex >= 0
      ? isGrid && highlightedCell === 'action'
        ? getActionCellId(highlightedIndex)
        : getItemId(highlightedIndex)
      : undefined;

  const getEnabledIndices = useCallback(() => {
    return selectableItems
      .map((item, i) => (!item.disabled ? i : -1))
      .filter(i => i >= 0);
  }, [selectableItems]);

  /** Opening never lands on a disabled option; -1 when none is enabled. */
  const findOpeningIndex = useCallback(
    (fromEnd: boolean) => enabledEdgeIndex(selectableItems, fromEnd),
    [selectableItems],
  );

  const closeAndReset = useCallback(() => {
    // Clear the typed prefix on close. Otherwise the next key extends it.
    resetTypeahead();
    setHighlightedIndex(-1);
    onClose();
  }, [onClose, resetTypeahead, setHighlightedIndex]);

  const onTriggerClick = useCallback(() => {
    if (isDisabled) {
      return;
    }
    if (isOpen && !isListShown) {
      // The held open stays: a second press repeats it.
      return;
    }
    if (isOpen) {
      closeAndReset();
    } else {
      const didOpen = onOpen() !== false;
      if (didOpen && !hasSearch) {
        setHighlightedIndex(findOpeningIndex(false));
      }
    }
  }, [
    isDisabled,
    isOpen,
    isListShown,
    onOpen,
    closeAndReset,
    hasSearch,
    setHighlightedIndex,
    findOpeningIndex,
  ]);

  // The scroll effect lives here, the highlight owner, so the hover/keyboard
  // split is shared instead of re-implemented in MultiSelector.tsx. It
  // follows the shown list. A held open's options mount later, so the opening
  // option scrolls into view then.
  const {highlightFromHover: highlightOnHover, holdHighlight} =
    useHighlightedOptionHover({
      isOpen: isListShown,
      highlightedIndex,
      setHighlightedIndex,
      getOptionId: getItemId,
    });

  const onItemMouseEnter = useCallback(
    (
      item: MultiSelectorOptionData,
      index: number,
      cell: MultiComboboxCell = 'option',
    ) => {
      // The action cell is the caller's control, usable whether or not the
      // option itself is disabled.
      if (cell === 'action') {
        highlightOnHover(index, () => setHighlightedCell('action'));
        return true;
      }
      if (item.disabled) {
        return false;
      }
      highlightOnHover(index, () => setHighlightedCell('option'));
      return true;
    },
    [highlightOnHover],
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (isDisabled) {
        return;
      }

      // With hasSearch the query input owns typing, so type-to-select is off.
      // Space stays the toggle: after a letter jumps to an option, Space picks
      // it, so Space never extends the typed prefix here.
      if (!hasSearch && e.key !== ' ' && typeahead.onKeyDown(e)) {
        e.preventDefault();
        // A held open drops the letter, so it cannot extend a later search.
        if (isOpen && !isListShown) {
          typeahead.reset();
        }
        return;
      }

      // While an open waits for its list, no option shows. The open keeps its
      // opening option. In a grid, the inline arrows cannot reach an action.
      if (
        isOpen &&
        !isListShown &&
        (HIGHLIGHT_KEYS.has(e.key) ||
          (isGrid && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')))
      ) {
        e.preventDefault();
        return;
      }

      const enabledIndices = getEnabledIndices();

      // In a grid the horizontal arrows move between the row's two cells,
      // following visual direction under RTL. Outside a grid, or with no row
      // highlighted, they keep their default meaning (the caret, in a search
      // input).
      if (isGrid && isOpen && highlightedIndex >= 0) {
        const isRtl = isRtlElement(e.currentTarget as HTMLElement);
        const inlineEnd = isRtl ? 'ArrowLeft' : 'ArrowRight';
        const inlineStart = isRtl ? 'ArrowRight' : 'ArrowLeft';
        if (e.key === inlineEnd) {
          if (
            highlightedCell === 'option' &&
            rowHasAction?.(highlightedIndex) === true
          ) {
            e.preventDefault();
            setHighlightedCell('action');
            holdHighlight();
            onKeyboardHighlight?.(highlightedIndex, 'action');
          }
          return;
        }
        if (e.key === inlineStart) {
          if (highlightedCell === 'action') {
            e.preventDefault();
            setHighlightedCell('option');
            holdHighlight();
            onKeyboardHighlight?.(highlightedIndex, 'option');
          }
          return;
        }
      }

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          if (!isOpen) {
            if (onOpen() !== false) {
              highlightByKey(findOpeningIndex(false));
            }
          } else {
            const currentEnabledPos = enabledIndices.indexOf(highlightedIndex);
            const nextPos = Math.min(
              currentEnabledPos + 1,
              enabledIndices.length - 1,
            );
            highlightByKey(enabledIndices[nextPos] ?? highlightedIndex);
          }
          break;

        case 'ArrowUp':
          e.preventDefault();
          if (!isOpen) {
            if (onOpen() !== false) {
              highlightByKey(findOpeningIndex(true));
            }
          } else {
            const currentEnabledPos = enabledIndices.indexOf(highlightedIndex);
            const prevPos = Math.max(currentEnabledPos - 1, 0);
            highlightByKey(enabledIndices[prevPos] ?? highlightedIndex);
          }
          break;

        case 'Enter':
        case ' ':
          // Don't intercept Space when search input is focused
          if (e.key === ' ' && hasSearch) {
            break;
          }
          e.preventDefault();
          if (isOpen && !isListShown) {
            // The held open stays, and nothing unseen is toggled.
            break;
          }
          if (isOpen && highlightedIndex >= 0) {
            if (isGrid && highlightedCell === 'action') {
              // The highlight is on the caller's control: fire it, and only
              // it — the selection does not change.
              onActivateAction?.(highlightedIndex);
              break;
            }
            const item = selectableItems[highlightedIndex];
            if (item && !item.disabled) {
              onToggle(item.value);
            }
          } else if (!isOpen) {
            const didOpen = onOpen() !== false;
            if (didOpen && !hasSearch) {
              highlightByKey(findOpeningIndex(false));
            }
          }
          break;

        case 'Tab':
          if (isOpen) {
            closeAndReset();
          }
          break;

        case 'Escape':
          if (isOpen) {
            e.preventDefault();
            closeAndReset();
          }
          break;

        case 'Home':
          e.preventDefault();
          if (isOpen && enabledIndices.length > 0) {
            highlightByKey(enabledIndices[0]);
          }
          break;

        case 'End':
          e.preventDefault();
          if (isOpen && enabledIndices.length > 0) {
            highlightByKey(enabledIndices[enabledIndices.length - 1]);
          }
          break;

        // PageUp/PageDown mirror Home/End. In search mode Home/End stay on
        // the input for caret movement (APG editable combobox), so these are
        // the sanctioned substitute for jumping to the first/last option.
        case 'PageUp':
          e.preventDefault();
          if (isOpen && enabledIndices.length > 0) {
            highlightByKey(enabledIndices[0]);
          }
          break;

        case 'PageDown':
          e.preventDefault();
          if (isOpen && enabledIndices.length > 0) {
            highlightByKey(enabledIndices[enabledIndices.length - 1]);
          }
          break;

        case 'Delete':
        case 'Backspace':
          // Keyboard equivalent of the clear button (comboboxes-2): clear all
          // selected values from the closed trigger so clearing is not
          // mouse-only. Skipped in search mode (keys edit the query) and while
          // the popup is open (arrow navigation owns interaction).
          if (!hasSearch && !isOpen && onClear != null && hasValue) {
            e.preventDefault();
            onClear();
          }
          break;
      }
    },
    [
      isDisabled,
      isOpen,
      isListShown,
      onOpen,
      holdHighlight,
      closeAndReset,
      selectableItems,
      highlightedIndex,
      highlightedCell,
      isGrid,
      rowHasAction,
      onActivateAction,
      highlightByKey,
      onKeyboardHighlight,
      onToggle,
      getEnabledIndices,
      findOpeningIndex,
      hasSearch,
      typeahead,
      onClear,
      hasValue,
    ],
  );

  return {
    highlightedIndex,
    setHighlightedIndex,
    highlightedCell,
    getItemId,
    getActionCellId,
    activeDescendantId,
    onTriggerClick,
    onKeyDown,
    onItemMouseEnter,
  };
}
