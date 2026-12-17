// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Music app's own words (owned by this folder's builder). Templates fill with the library's `formatMessage`.
export const STRINGS = {
  name: 'Music',
  description: 'Listen Now, the library, Now Playing and the queue',

  // Tabs (each tab's root carries the same word as its native large title).
  tabListenNow: 'Listen Now',
  tabBrowse: 'Browse',
  tabLibrary: 'Library',
  tabSearch: 'Search',

  // Listen Now
  topPicks: 'Top Picks',
  recentlyPlayed: 'Recently Played',
  madeForYou: 'Made for You',
  topPickReason: 'Because you listen to {artist}',

  // Browse
  newMusic: 'New Music',
  newReleases: 'New Releases',
  seeAll: 'See All',
  seeAllLabel: 'See all {section}',
  genres: 'Genres',
  featured: 'Featured',

  // Library
  playlists: 'Playlists',
  artists: 'Artists',
  albums: 'Albums',
  songs: 'Songs',
  recentlyAdded: 'Recently Added',
  albumsBy: 'Albums by {artist}',
  songCount: '{count} songs',
  albumCount: '{count} albums',
  artistCount: '{count} artists',
  playlistCount: '{count} playlists',
  pinned: 'Pinned',
  noSongsTitle: 'No songs',
  noSongsBody:
    'Songs you remove from your library leave this list. Add albums from Browse or Search.',
  noPlaylistsTitle: 'No playlists',
  noPlaylistsBody: 'Playlists you delete leave this list.',

  // Swipe and menu verbs
  playNext: 'Play Next',
  playLast: 'Play Last',
  remove: 'Remove',
  removeNamed: 'Remove {title}',
  deleteNamed: 'Delete {title}',
  removeFromLibrary: 'Remove from Library',
  addToLibrary: 'Add to Library',
  deletePlaylist: 'Delete',
  pin: 'Pin',
  unpin: 'Unpin',
  share: 'Share',
  moveUp: 'Move Up',
  moveDown: 'Move Down',
  albumActions: '{title} actions',

  // Toasts
  toastPlayNext: '“{title}” will play next',
  toastPlayLast: '“{title}” will play last',
  toastRemoved: '“{title}” removed from your library',
  toastAdded: '“{title}” added to your library',
  toastShared: 'Share link copied',
  undo: 'Undo',

  // Album / playlist
  play: 'Play',
  shuffle: 'Shuffle',
  albumMeta: '{genre} · {year}',
  albumFooter: '{count} songs, {minutes} minutes',
  playlistBy: 'Playlist · {count} songs',
  explicit: 'E',
  explicitLabel: 'Explicit',
  trackLabel: '{number}. {title}',
  trackDescription: '{artist} · {duration}',
  nowPlayingTrack: 'Now playing',

  // Search
  searchPlaceholder: 'Artists, songs, albums',
  browseCategories: 'Browse Categories',
  resultsScope: 'Result type',
  scopeTop: 'Top Results',
  scopeSongs: 'Songs',
  scopeAlbums: 'Albums',
  scopeArtists: 'Artists',
  noResultsTitle: 'No results',
  noResultsBody:
    'Nothing matches “{query}”. Try a different spelling or another artist.',
  resultCount: '{count} results',
  artistKind: 'Artist',
  albumKind: 'Album · {artist}',
  songKind: 'Song · {artist}',
  playlistKind: 'Playlist',

  // Mini player (a stand-in for the missing DockedBar)
  miniPlayerRegion: 'Mini player',
  openPlayer: 'Now playing: {title}, {artist}',
  openPlayerHint: 'Opens Now Playing. Swipe up to open.',
  pause: 'Pause',
  next: 'Next',
  previous: 'Previous',

  // Now Playing
  nowPlaying: 'Now Playing',
  closePlayer: 'Close Now Playing',
  playingFrom: 'Playing from {source}',
  sourceSongs: 'Songs',
  trackActions: 'More actions',
  seek: 'Playback position',
  /** The scrubber's spoken value: the position and the track's length (QA-9). */
  seekValue: '{position} of {duration}',
  elapsed: '{time} elapsed',
  remaining: '{time} remaining',
  remainingShort: '−{time}',
  volume: 'Volume',
  lyrics: 'Lyrics',
  output: 'Audio output',
  queue: 'Queue',
  noLyricsTitle: 'No lyrics',
  noLyricsBody: 'Lyrics aren’t available for this song.',
  artworkLabel: 'Album artwork for {title}',
  grabber: 'Close Now Playing',

  // Output picker
  outputTitle: 'Play on',
  outputPhone: 'This phone',
  outputHeadphones: 'Headphones',
  outputLivingRoom: 'Living Room speaker',
  outputKitchen: 'Kitchen speaker',

  // Queue sheet
  queueTitle: 'Queue',
  edit: 'Edit',
  done: 'Done',
  playingNext: 'Playing Next',
  playingNextFrom: 'From {source}',
  repeat: 'Repeat',
  repeatAll: 'Repeat all',
  repeatOne: 'Repeat one',
  queueEmpty: 'Nothing is queued after this song.',
  reorderNote:
    'Swipe a row for Play Next or Remove; use the Move actions to reorder.',
} as const;
