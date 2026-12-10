// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Camera app's routes. Root native stack (inside the Showcase's full-screen route):
 * - `Camera`: the viewfinder (no header: the camera draws its own chrome);
 * - `Review`: Photo review, a `fullScreenModal` paging through this session's shots, opened from the last-photo
 *   thumbnail at the newest shot.
 */
export type CameraRootParams = {
  Camera: undefined;
  Review: {shotId?: string} | undefined;
};
