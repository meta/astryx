// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Camera app's own words (owned by this folder's builder). Templates fill with the library's `formatMessage`.
export const STRINGS = {
  name: 'Camera',
  description: 'Viewfinder, modes, zoom, timer and photo review',

  // Viewfinder
  viewfinder: 'Viewfinder',
  viewfinderHint:
    'Swipe up or down to zoom. Double-tap to focus in the middle.',
  simulated: 'Simulated camera',
  simulatedHint:
    'This device has no camera, so the viewfinder shows generated scenery.',
  focusLocked: 'Focus and exposure set',

  // Permission
  deniedTitle: 'Camera access is off',
  deniedBody:
    'Turn on camera access for Astryx in Settings to take photos in this demo. Photos stay on this device.',
  openSettings: 'Open Settings',
  cameraError: 'The camera could not start',

  // Top bar
  topBar: 'Camera settings',
  flash: 'Flash',
  flashTrigger: 'Flash {value}',
  flashAuto: 'Auto',
  flashOn: 'On',
  flashOff: 'Off',
  livePhoto: 'Live Photo',
  hdr: 'HDR',
  hdrGlyph: 'HDR',
  timer: 'Timer',
  timerTrigger: 'Timer {value}',
  timerOff: 'Off',
  timerSeconds: '{seconds}s',
  timerSecondsLong: '{seconds} seconds',

  // Modes
  modes: 'Camera mode',
  modePhoto: 'Photo',
  modeVideo: 'Video',
  modePortrait: 'Portrait',
  modePano: 'Pano',
  modeAnnouncement: '{mode} mode',
  portraitHint: 'Natural Light',
  panoHint: 'Move continuously when taking a panorama',

  // Zoom
  zoom: 'Zoom',
  zoomValue: '{value}×',
  zoomLabel: '{value} times zoom',
  zoomAnnouncement: 'Zoom {value} times',

  // Shutter row
  takePhoto: 'Take photo',
  takePanorama: 'Take panorama',
  recordVideo: 'Record video',
  stopRecording: 'Stop recording',
  cancelTimer: 'Cancel timer',
  recording: 'Recording',
  switchToFront: 'Switch to front camera',
  switchToBack: 'Switch to back camera',
  lastPhoto: 'Last photo',
  lastVideo: 'Last video',
  lastPhotoHint: 'Opens Photo review',
  noPhotos: 'No photos yet',
  countdownAnnouncement: '{seconds}',
  photoTaken: 'Photo taken, {count} in review',
  videoSaved: 'Video saved, {duration}, {count} in review',

  // Review
  review: 'Photo review',
  reviewTitle: '{index} of {count}',
  close: 'Close',
  photoAlt: 'Photo {index} of {count}, {mode}, taken {time}',
  videoAlt: 'Video {index} of {count}, {duration}, taken {time}',
  share: 'Share',
  favorite: 'Favorite',
  delete: 'Delete',
  info: 'Info',
  reviewActions: 'Photo actions',
  shareMessage: 'A photo from the Astryx Camera demo ({width} × {height}).',
  shareSimulated:
    'A simulated photo from the Astryx Camera demo: generated scenery, no camera was used.',
  deleteTitle: 'This photo will be deleted from this demo.',
  deleteVideoTitle: 'This video will be deleted from this demo.',
  deletePhoto: 'Delete Photo',
  deleteVideo: 'Delete Video',
  cancel: 'Cancel',
  deleted: 'Deleted',
  favorited: 'Added to Favorites',
  unfavorited: 'Removed from Favorites',

  // Info sheet
  infoTitle: 'Info',
  infoTaken: 'Taken',
  infoMode: 'Mode',
  infoSize: 'Size',
  infoSizeValue: '{width} × {height} · {megapixels} MP',
  infoLens: 'Lens',
  infoLensValue: '{facing} camera · {zoom}×',
  infoFlash: 'Flash',
  infoDuration: 'Duration',
  infoSource: 'Source',
  infoSourceSimulated: 'Simulated (generated scenery)',
  infoSourceCamera: 'Camera',
  infoFile: 'File',
  facingBack: 'Back',
  facingFront: 'Front',
  livePhotoOn: 'Live Photo on',
  hdrOn: 'HDR on',
} as const;
