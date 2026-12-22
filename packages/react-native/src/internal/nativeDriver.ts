// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Whether the library's gesture animations (Item swipe, BottomSheet detents, Toast swipe) run on the native animation
 * driver. Transforms and opacity only, so they may. One constant so tests can switch it off: the test renderer has no
 * native driver, and a natively driven value never re-renders the view it moves there.
 */
export const USE_NATIVE_DRIVER = true;

export {keepAlive} from './keepAlive';
