// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/sheetTitle.ts
 * @input Whether the content a BottomSheet presents draws its own visible title heading (a bottom-sheet DropdownMenu)
 * @output `SheetOwnTitleContext`: read by BottomSheet (drawn and native) to skip its invisible iOS name heading, so
 *   VoiceOver meets one heading — the visible title — instead of the sheet's name heading, then the same words again.
 *   `SheetTitleReportContext`: given by such a sheet to its content, which reports its visible title heading there; the
 *   sheet sends screen-reader focus to it on open (VoiceOver does not speak a plain container's label, so without it
 *   the sheet would open on Close and never say its name)
 * @position Library-internal (not exported from the root). The sheet keeps its label as the dialog's name; only the
 *   extra heading element goes. BottomSheet resets the context to false for its own content, so a sheet opened inside
 *   it is unaffected. Android keeps its panel name (the container's label, not a separate stop).
 */
import React from 'react';
import type {HostInstance} from 'react-native';

export const SheetOwnTitleContext = React.createContext(false);

/** Inside a sheet whose content owns its title: report the visible title heading (the sheet's first focus); else null. */
export const SheetTitleReportContext = React.createContext<
  ((node: HostInstance | null) => void) | null
>(null);
