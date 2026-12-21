// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/internal/chromeScrollRest.ts
 * @input a chrome scroll source (platform/chromeScroll) and a listener
 * @output `subscribeChromeScrollRest`: called when the source's scroll comes to rest; `CHROME_SCROLL_REST_MS`
 * @position Library-internal: hide-on-scroll chrome (the drawn tab bar) settles at rest. A source made by
 *   `createChromeScroll` registers its rest detector here; any other object has none (no call).
 */

/** How long (ms) the offset stays still, with no drag or momentum, before the scroll is at rest. */
export const CHROME_SCROLL_REST_MS = 120;

/**
 * The longest a drag or momentum holds rest off while the offset stays still (ms). A lost end report (an app's own
 * handler that replaced the source's) then only delays the rest; a finger held still that long also comes to rest.
 */
export const CHROME_SCROLL_HOLD_MAX_MS = 1000;

type RestSubscribe = (listener: () => void) => () => void;

const rests = new WeakMap<object, RestSubscribe>();

/** Registers `source`'s rest detector (createChromeScroll). */
export function setChromeScrollRest(
  source: object,
  subscribe: RestSubscribe,
): void {
  rests.set(source, subscribe);
}

/**
 * Calls `listener` each time `source`'s scroll comes to rest: the offset has not moved for `CHROME_SCROLL_REST_MS`, with
 * no finger dragging the scroll view and no momentum (from the drag and momentum reports in the source's
 * `boundsProps`; a scroll view that does not pass them on comes to rest on the pause alone). A drag or momentum holds
 * rest off for at most `CHROME_SCROLL_HOLD_MAX_MS` of stillness, a finger held still that long included; it is still
 * held after that rest until its end report or a new begin. Subscribing reads the offset from the native value once
 * (viewport listeners hear it) and checks for rest, so a reading that starts while the scroll already rests gets a
 * call. A scroll that is not a drag
 * (a focus reveal, a programmatic scroll) comes to rest when it stops. Returns the unsubscribe; a source without a
 * detector (not made by createChromeScroll) never calls.
 */
export function subscribeChromeScrollRest(
  source: object,
  listener: () => void,
): () => void {
  return rests.get(source)?.(listener) ?? (() => undefined);
}
