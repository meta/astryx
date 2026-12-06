// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file labelFieldHost.ts
 * @input The member that hosts a `labelField`: its label, state and control
 * @output LabelFieldHostContext: what a TextInput or TextArea in a member's
 *   `labelField` reads; labelFieldControlProps, the props it puts on its
 *   native control there
 * @position Private: SelectableCard provides it around its `labelField`;
 *   TextInput and TextArea read it. It is not public API.
 */

import type {FocusEvent, KeyboardEvent, RefObject} from 'react';
import * as stylex from '@stylexjs/stylex';
import {borderVars, spacingVars} from '../theme/tokens.stylex';
import {createLayerScopedContext} from '../Layer/layerScopedContext';

/** The member around a `labelField` input. */
export interface LabelFieldHost {
  /** The member's `label`: it names the input and is its placeholder. */
  readonly label: string;
  /** The input's id, so the member's control is described by its text. */
  readonly inputID: string;
  /** The member's control's id; a caller `aria-labelledby` follows it. */
  readonly controlID: string;
  /** A disabled member has a disabled input. */
  readonly isDisabled: boolean;
  /** The input is reachable by Tab only while its member is picked. */
  readonly isPicked: boolean;
  /** Picks the member; focusing or typing in the input calls it. */
  readonly pick: () => void;
  /** The member's own radio or checkbox. */
  readonly controlRef: RefObject<HTMLInputElement | null>;
}

/** Without a provider, an input is not in a `labelField`. */
export const LabelFieldHostContext =
  createLayerScopedContext<LabelFieldHost | null>(
    'LabelFieldHostContext',
    1,
    null,
  );
LabelFieldHostContext.displayName = 'LabelFieldHostContext';

type FieldControl = HTMLInputElement | HTMLTextAreaElement;

/** The field's box inside a labelField: a borderless line that keeps its focus ring. */
export const labelFieldStyles = stylex.create({
  box: {
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    // Its text lines up with the other members' labels.
    marginInlineStart: `calc(-1 * ${spacingVars['--spacing-2']} - ${borderVars['--border-width']})`,
  },
});

/**
 * The props a TextInput or TextArea puts on its native control inside a
 * labelField, after its own: the member names it and is its placeholder,
 * focusing or typing picks the member, it is a Tab stop only while the member
 * is picked, and ↑ at the very start returns to the member's control. The
 * member's input id replaces a caller's `id`.
 */
export function labelFieldControlProps<T extends FieldControl>(
  host: LabelFieldHost,
  onFocus: ((event: FocusEvent<T>) => void) | undefined,
  onKeyDown: ((event: KeyboardEvent<T>) => void) | undefined,
  labelledBy: string | undefined,
) {
  return {
    id: host.inputID,
    placeholder: host.label,
    'aria-label': host.label,
    // The member's control carries its label, so a caller's ids follow it.
    'aria-labelledby':
      labelledBy == null ? undefined : `${host.controlID} ${labelledBy}`,
    tabIndex: host.isPicked ? undefined : -1,
    // Capture leaves a caller's onInput in place.
    onInputCapture: host.pick,
    onFocus: (event: FocusEvent<T>) => {
      host.pick();
      onFocus?.(event);
    },
    onKeyDown: (event: KeyboardEvent<T>) => {
      // An email field reports no caret, so ↑ always returns from it.
      if (event.key === 'ArrowUp' && !event.currentTarget.selectionEnd) {
        event.preventDefault();
        host.controlRef.current?.focus();
        return;
      }
      onKeyDown?.(event);
    },
  };
}
