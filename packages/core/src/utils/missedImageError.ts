// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file missedImageError.ts
 * @input An image element as it attaches, and the handler for a failed image
 * @output Calls the handler for an image that failed before React listened
 * @position Core-internal helper for components that replace a failed image
 *   (Avatar, Thumbnail). Not exported from the package.
 */

/**
 * Report an image that failed before its `onError` was attached. An image in
 * server markup loads before hydration. If it fails then, its one `error`
 * event is already over, and `onError` never runs. Call this from the image's
 * ref callback, beside `onError`.
 *
 * A failed image is complete and has no width. Some browsers also give no
 * width for an SVG that sets no size, so `decode()` decides. It rejects when
 * the browser cannot show the image, or when `src` changes before decoding
 * ends; a changed `src` renders a new image, which this check reads again.
 */
export function reportMissedImageError(
  image: HTMLImageElement | null,
  onError: () => void,
): void {
  if (image !== null && image.complete && image.naturalWidth === 0) {
    // jsdom has no `decode()`.
    image.decode?.().catch(onError);
  }
}
