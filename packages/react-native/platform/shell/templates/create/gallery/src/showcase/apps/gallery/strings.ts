// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Gallery app's own words (owned by this folder's builder). Templates fill with the library's `formatMessage`.
// Visible words stay short (titles, counts, verbs); accessibility labels and hints carry the full meaning.
export const STRINGS = {
  name: 'Gallery',
  description: 'Your photos: library, albums and a zoomable viewer',

  // Tabs
  tabLibrary: 'Library',
  tabAlbums: 'Albums',

  // Library
  libraryTitle: 'Library',
  photoGrid: 'Photos',
  photoGridHint: 'Pinch to change the thumbnail size.',
  thumbSize: 'Thumbnail size',
  columns: '{count} per row',
  largerThumbs: 'Larger thumbnails',
  smallerThumbs: 'Smaller thumbnails',
  columnsAnnouncement: '{count} photos per row',
  photoAlt: 'Photo, {date}',
  videoAlt: 'Video, {duration}, {date}',
  favoriteMark: 'Favourite',

  // Select
  select: 'Select',
  cancel: 'Cancel',
  selectItems: 'Select Items',
  selectedCount: '{count} Selected',
  selectHint: 'Drag across photos to select several.',
  selectionActions: 'Selection actions',
  selectedAnnouncement: '{count} selected',

  // Albums
  albumsTitle: 'Albums',
  myAlbums: 'My Albums',
  peopleAndPlaces: 'People & Places',
  people: 'People',
  places: 'Places',
  mediaTypes: 'Media Types',
  albumCount: '{count}',
  albumLabel: '{name}, {count} items',
  recents: 'Recents',
  favorites: 'Favourites',
  videos: 'Videos',
  selfies: 'Selfies',
  panoramas: 'Panoramas',
  screenshots: 'Screenshots',
  emptyAlbum: 'No photos',

  // Viewer
  viewer: 'Photo viewer',
  viewerHint:
    'Swipe left or right for other photos. Pinch or double-tap to zoom. Swipe down to close.',
  viewerPosition: '{index} of {count}',
  /** The person's library still paging: the count so far is a floor. */
  viewerPositionMore: '{index} of at least {count}',
  close: 'Close',
  next: 'Next photo',
  previous: 'Previous photo',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  viewerActions: 'Photo actions',
  share: 'Share',
  favorite: 'Favourite',
  info: 'Info',
  delete: 'Delete',
  favorited: 'Added to Favourites',
  unfavorited: 'Removed from Favourites',
  shareMessage:
    'A photo from the Gallery demo (generated art, {width} × {height})',
  shareMany: '{count} photos from the Gallery demo (generated art)',

  // Info sheet
  infoTitle: 'Info',
  infoTaken: 'Taken',
  infoCamera: 'Camera',
  infoCameraValue: 'Main camera · {lens} mm · ƒ/{aperture} · ISO {iso}',
  infoSize: 'Size',
  infoSizeValue: '{width} × {height} · {megapixels} MP · {megabytes} MB',
  infoSizeDevice: '{width} × {height}',
  infoDuration: 'Length',
  infoPlace: 'Place',
  infoPeople: 'People',
  infoFile: 'File',
  infoSource: 'Source',
  infoSourceValue: 'Generated art (no photo library)',
  infoSourceDevice: 'Your photo library',
  // Library source (header menu)
  librarySource: 'Library source',
  librarySourceHint: 'Shows your photos or the sample library',
  sourceSample: 'Sample library',
  sourceDevice: 'Your photos',
  manageSelection: 'Manage selection',
  allowInSettings: 'Allow in Settings',
  // Photos access denied (the Library's row above the sample photos)
  accessOff: 'Photos access is off',
  allowAccess: 'Allow access',
  allowAccessHint: 'Asks for access to your photos',
  allowInSettingsHint: 'Opens Settings to allow access to your photos',
  noDate: 'No date',

  // Delete
  deletePhoto: 'Delete Photo',
  deleteVideo: 'Delete Video',
  deleteMany: 'Delete {count} Items',
  deleteTitle: 'This photo will be deleted from this demo’s library.',
  deleted: 'Deleted',
  deletedMany: '{count} deleted',
  undo: 'Undo',
  undoHint: 'Puts the deleted items back',
  restored: 'Restored',
  shareHint: 'Shares the selected items',
  favoriteHint: 'Adds the selected items to Favourites',
  unfavoriteHint: 'Removes the selected items from Favourites',
  deleteHint: 'Deletes the selected items',
} as const;
