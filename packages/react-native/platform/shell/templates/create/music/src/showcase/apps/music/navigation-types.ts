// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Music app's route names and params (one stack param list shared by the four tab stacks).
export type MusicStackParams = {
  ListenNow: undefined;
  Browse: undefined;
  Library: undefined;
  Search: undefined;
  Album: {id: string};
  Playlist: {id: string};
  /** An album grid: the library's albums, new releases, a genre's or an artist's. */
  Albums: {
    title: string;
    filter: 'library' | 'new' | {genreId: string} | {artistId: string};
  };
  Songs: undefined;
  Playlists: undefined;
  Artists: undefined;
};

export type MusicTabParams = {
  ListenNowTab: undefined;
  BrowseTab: undefined;
  LibraryTab: undefined;
  SearchTab: undefined;
};

/** The app's root stack: the tabs, and the queue as a form sheet with detents above everything. */
export type MusicRootParams = {
  Main: undefined;
  Queue: undefined;
};
