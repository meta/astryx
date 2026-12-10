// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file composerInputEditable.ts
 * @input A ChatComposerInput handle, its editable element and its empty state
 * @output Links a handle to its input; finds the editable and refreshes the
 *   empty state for a handle
 * @position Internal; ChatComposerInput writes the link, useChatDictation reads it
 *
 * The public handle does not expose a DOM node. Dictation still must write
 * its partial transcript into the editor that the handle controls, so the
 * link stays private to the package.
 */

import type {ChatComposerInputHandle} from './ChatComposerInput';
import {sharedWeakMap} from '../utils/sharedRealm';

interface ComposerInputLink {
  getEditable: () => HTMLDivElement | null;
  /** Reads the editor's content again and updates the empty state only. */
  refreshEmpty: () => void;
}

const linkByHandle = sharedWeakMap<ChatComposerInputHandle, ComposerInputLink>(
  'chat/composer-input-editable/link-by-handle',
  1,
);

export function linkComposerInput(
  handle: ChatComposerInputHandle,
  link: ComposerInputLink,
): void {
  linkByHandle.set(handle, link);
}

/**
 * Returns the editable of a handle that ChatComposerInput made, `null` when
 * that input has no editable mounted, or `undefined` for a handle that
 * ChatComposerInput did not make.
 */
export function getComposerInputEditable(
  handle: ChatComposerInputHandle,
): HTMLDivElement | null | undefined {
  return linkByHandle.get(handle)?.getEditable();
}

/**
 * Updates the empty state, and so the placeholder, of the input behind a
 * handle that ChatComposerInput made. It emits no change.
 */
export function refreshComposerInputEmpty(
  handle: ChatComposerInputHandle,
): void {
  linkByHandle.get(handle)?.refreshEmpty();
}
