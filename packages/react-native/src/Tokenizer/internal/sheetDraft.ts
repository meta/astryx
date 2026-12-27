// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Tokenizer/internal/sheetDraft.ts
 * @input The selection when the sheet opened, the sheet's draft, and the last edit made in it
 * @output hasSameSelection and nameSheetDraftChange: the rules the touch sheet's Done and dismissal share (core
 *   `internal/sheetDraft.ts`, restated: library sources may not import upstream)
 * @position Tokenizer's sheet (internal/TokenizerSheet). The sheet reports its draft once, on Done, with one change: the
 *   last edit that still holds, else the nearest net add or remove. A dismissal asks before discarding only while the
 *   draft differs from the selection at open as a set: a row unchecked and checked again is no change.
 */
import type {TokenizerChange, TokenizerItem} from '../Tokenizer.contract';

export type SheetDraftChange = Omit<TokenizerChange, 'type'> & {
  readonly type: 'add' | 'create' | 'remove';
};

/** Whether two selections hold the same items, in any order. */
export function hasSameSelection(
  a: ReadonlyArray<TokenizerItem>,
  b: ReadonlyArray<TokenizerItem>,
): boolean {
  if (a.length !== b.length) {
    return false;
  }
  const ids = new Set(a.map(item => item.id));
  return b.every(item => ids.has(item.id));
}

/** The change Done reports for a draft that differs from the selection at open, or null when nothing differs (core). */
export function nameSheetDraftChange(
  valueAtOpen: ReadonlyArray<TokenizerItem>,
  draft: ReadonlyArray<TokenizerItem>,
  last: SheetDraftChange | null,
): SheetDraftChange | null {
  const wasSelected = (id: string) => valueAtOpen.some(item => item.id === id);
  const isSelected = (id: string) => draft.some(item => item.id === id);
  const added = draft.find(item => !wasSelected(item.id));
  const removed = valueAtOpen.find(item => !isSelected(item.id));
  const lastIsNet =
    last !== null &&
    (last.type === 'remove'
      ? wasSelected(last.item.id) && !isSelected(last.item.id)
      : isSelected(last.item.id) && !wasSelected(last.item.id));
  if (lastIsNet) {
    return last;
  }
  if (last?.type === 'remove' && removed !== undefined) {
    return {item: removed, type: 'remove'};
  }
  if (added !== undefined) {
    return {
      item: added,
      type:
        last?.item.id === added.id && last.type === 'create' ? 'create' : 'add',
    };
  }
  if (removed !== undefined) {
    return {item: removed, type: 'remove'};
  }
  return null;
}
