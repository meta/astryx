// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file contextRequestKey.ts
 * @input A keydown, and the time of a request key or a pen's lift
 * @output The keys that request a context menu, and how long the browser's
 *   own `contextmenu` event after them is their echo
 * @position Leaf of contextRequest.ts, so a menu can recognise a keyboard
 *   request without loading the gesture host
 */

/**
 * How long after a request key's last keydown, or a pen's lift, the browser's
 * own context menu event is that input's echo, ms.
 */
export const MENU_ECHO_MS = 500;

/** Whether a keydown is Shift+F10 or the context-menu key. */
export function isContextRequestKey(key: {
  readonly key: string;
  readonly shiftKey: boolean;
}): boolean {
  return (key.key === 'F10' && key.shiftKey) || key.key === 'ContextMenu';
}
