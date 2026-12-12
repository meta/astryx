// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/FieldStatus/internal/announce.ts
 * @input Whether a field shell above owns the status announcement
 * @output FieldStatusAnnouncerContext: `true` inside a library field, which announces its status itself
 * @position Core announces status through persistent live regions, so a status that mounts with its message is
 *   still read. A library field (FieldShell) stays mounted while its status comes and goes, so it announces and
 *   tells the FieldStatus it draws not to announce again. A standalone FieldStatus announces its own changes.
 */
import React from 'react';

export const FieldStatusAnnouncerContext = React.createContext<boolean>(false);
FieldStatusAnnouncerContext.displayName = 'AstryxFieldStatusAnnouncerContext';

/** Errors interrupt; warnings and successes wait for current speech (core: assertive for errors, polite otherwise). */
export function statusPriority(
  type: 'error' | 'warning' | 'success',
): 'assertive' | 'polite' {
  return type === 'error' ? 'assertive' : 'polite';
}
