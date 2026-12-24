// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Gallery app's routes. Root native stack (inside the Showcase's full-screen route):
 * - `Tabs`: native tabs, Library and Albums, each a native stack (Albums pushes `Album` for an album, a person, a place
 *   or a media type);
 * - `Viewer`: the full-screen photo viewer as a `transparentModal` with no system animation, so the grid stays drawn
 *   underneath and the viewer can grow out of (and shrink back into) the thumbnail itself.
 */
import type {GalleryScope} from './data';
import type {WindowRect} from './store';

export type GalleryRootParams = {
  Tabs: undefined;
  Viewer: {photoId: string; scope: GalleryScope; from?: WindowRect | null};
};

export type GalleryTabParams = {
  LibraryTab: undefined;
  AlbumsTab: undefined;
};

export type GalleryStackParams = {
  Library: undefined;
  Albums: undefined;
  Album: {scope: GalleryScope};
};
