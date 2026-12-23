// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file labelFieldHost.ts
 * @input The member that hosts a `labelField`: its label, state and control
 * @output LabelFieldHostContext: what a TextInput or TextArea in a member's
 *   `labelField` reads; labelFieldStyles and labelFieldLineStyles, its box
 *   and a one-line field's trim at each size; labelFieldControlProps, the
 *   props it puts on its native control there
 * @position Private: SelectableCard provides it around its `labelField`;
 *   TextInput and TextArea read it. It is not public API.
 */

import type {FocusEvent, KeyboardEvent, RefObject} from 'react';
import * as stylex from '@stylexjs/stylex';
import {createLayerScopedContext} from '../Layer/layerScopedContext';
import {sizeVars} from '../theme/tokens.stylex';

/** The member around a `labelField` input. */
export interface LabelFieldHost {
  /** The member's `label`: it names the input and is its placeholder. */
  readonly label: string;
  /**
   * The id of the hidden copy of the input's text the field renders, which
   * describes the member's control. Empty text, or a password field's text,
   * adds no description.
   */
  readonly textID: string;
  /** The member's control's id; a caller `aria-labelledby` follows it. */
  readonly controlID: string;
  /** A disabled member has a disabled input. */
  readonly isDisabled: boolean;
  /** The input is reachable by Tab only while its member is picked. */
  readonly isPicked: boolean;
  /** Picks the member; focusing the input or a key in it calls it. */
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
    // Forced colors draw no focus ring, so the border shows focus there.
    borderColor: {
      default: 'transparent',
      ':focus-within': {
        default: 'transparent',
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    backgroundColor: 'transparent',
  },
});

/**
 * A one-line field's box inside a labelField, for each field size. A one-line
 * field is taller than a label line. Its box reaches up by half the
 * difference, so its text centers on the line, beside the indicator. Each
 * value is written out: an app's Babel config can compile a helper into a
 * function StyleX cannot read.
 */
export const labelFieldLineStyles = stylex.create({
  sm: {
    marginBlockStart: `calc((1lh - ${sizeVars['--size-element-sm']}) / 2)`,
    marginBlockEnd: `calc(var(--_label-field-trim-end, 0) * (1lh - ${sizeVars['--size-element-sm']}) / 2)`,
  },
  md: {
    marginBlockStart: `calc((1lh - ${sizeVars['--size-element-md']}) / 2)`,
    marginBlockEnd: `calc(var(--_label-field-trim-end, 0) * (1lh - ${sizeVars['--size-element-md']}) / 2)`,
  },
  lg: {
    marginBlockStart: `calc((1lh - ${sizeVars['--size-element-lg']}) / 2)`,
    marginBlockEnd: `calc(var(--_label-field-trim-end, 0) * (1lh - ${sizeVars['--size-element-lg']}) / 2)`,
  },
});

/**
 * The props a TextInput or TextArea puts on its native control inside a
 * labelField, after its own: the member names it and is its placeholder,
 * focusing or typing picks the member, it is a Tab stop only while the member
 * is picked, and ↑ at the very start returns to the member's control.
 */
export function labelFieldControlProps<T extends FieldControl>(
  host: LabelFieldHost,
  onFocus: ((event: FocusEvent<T>) => void) | undefined,
  onKeyDown: ((event: KeyboardEvent<T>) => void) | undefined,
  labelledBy: string | undefined,
) {
  return {
    placeholder: host.label,
    'aria-label': host.label,
    // The member's control carries its label, so a caller's ids follow it.
    'aria-labelledby':
      labelledBy == null ? undefined : `${host.controlID} ${labelledBy}`,
    tabIndex: host.isPicked ? undefined : -1,
    onFocus: (event: FocusEvent<T>) => {
      host.pick();
      onFocus?.(event);
    },
    onKeyDown: (event: KeyboardEvent<T>) => {
      host.pick();
      // An email field reports no caret, so ↑ returns from it only when it is
      // empty, where the caret can only be at the start.
      if (
        event.key === 'ArrowUp' &&
        !(event.currentTarget.selectionEnd ?? event.currentTarget.value)
      ) {
        event.preventDefault();
        host.controlRef.current?.focus();
        return;
      }
      onKeyDown?.(event);
    },
  };
}
