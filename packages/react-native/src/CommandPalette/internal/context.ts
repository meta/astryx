// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CommandPalette/internal/context.ts
 * @input The palette root's search state
 * @output CommandPaletteContext and `useCommandPalette()`: query, highlight, picker value, select/submit and the
 *   pending/results flags the parts read when they sit inside a CommandPalette (core: the context "supplies selection,
 *   highlight, identity, and close behavior")
 * @position Provided by CommandPalette; read by CommandPaletteInput, CommandPaletteList, CommandPaletteItem and
 *   CommandPaletteEmpty. Only this batch's folder reads it, so it stays internal (never exported). Outside a palette the
 *   hook returns null and each part uses its explicit props.
 */
import React from 'react';

export interface CommandPaletteContextValue {
  /** The words in the query field. */
  readonly query: string;
  /** Writes the query (CommandPaletteInput with no `value`) and runs the search. */
  setQuery(query: string): void;
  /** The active result (the one Enter selects); null while there is none. */
  readonly highlighted: string | null;
  /** Moves the highlight (pointer hover on an item). */
  setHighlighted(value: string): void;
  /** The root's picker-mode `value`. */
  readonly selectedValue: string | undefined;
  /** Reports the value through onValueChange and closes the palette. */
  select(value: string): void;
  /** Enter in the query field: selects the highlighted result, if any. */
  submit(): void;
  readonly isInline: boolean;
  /** A search or bootstrap answer is outstanding. */
  readonly isPending: boolean;
  /** Selectable results exist: the list is a list element and the query field is expanded. */
  readonly hasResults: boolean;
}

export const CommandPaletteContext =
  React.createContext<CommandPaletteContextValue | null>(null);

export function useCommandPalette(): CommandPaletteContextValue | null {
  return React.useContext(CommandPaletteContext);
}
