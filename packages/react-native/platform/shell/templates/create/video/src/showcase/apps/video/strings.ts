// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Video app's own words (owned by this folder's builder). Templates fill with the library's `formatMessage`.
// Visible words stay short (docs/architecture/app-design-guidelines.md); accessibility labels and hints keep the full
// meaning.
export const STRINGS = {
  name: 'Video',
  description: 'A video feed, a watch page, channels and a mini player',

  // Home
  homeTitle: 'Home',
  categories: 'Categories',
  categoryLabels: {
    all: 'All',
    cooking: 'Cooking',
    travel: 'Travel',
    science: 'Science',
    music: 'Music',
    games: 'Games',
    design: 'Design',
    sports: 'Sports',
    nature: 'Nature',
  },
  feed: 'Videos',
  more: 'More',
  moreFor: 'More for {title}',
  saveToWatchLater: 'Save to Watch later',
  removeFromWatchLater: 'Remove from Watch later',
  share: 'Share',
  notInterested: 'Not interested',
  hidden: 'Video hidden',
  undo: 'Undo',
  linkCopied: 'Link copied',
  saved: 'Saved to Watch later',
  unsaved: 'Removed from Watch later',

  // Card and row
  cardLabel: '{title}, {channel}, {views}, {age}, {duration}',
  views: '{count} views',
  viewsShort: '{count}',
  meta: '{channel} · {views} · {age}',
  metaNoChannel: '{views} · {age}',
  durationLabel: '{minutes} minutes {seconds} seconds',
  durationLabelHours: '{hours} hours {minutes} minutes',
  openChannel: 'Open {channel}',

  // Relative time
  ageMinutes: '{count} min ago',
  ageHours: '{count} hr ago',
  ageDays: '{count} days ago',
  ageDay: '1 day ago',
  ageWeeks: '{count} weeks ago',
  ageWeek: '1 week ago',
  ageMonths: '{count} months ago',
  ageMonth: '1 month ago',
  ageYears: '{count} years ago',
  ageYear: '1 year ago',

  // Player
  player: 'Video player, {title}',
  playerHint: 'Swipe up or down to move 10 seconds',
  position: '{elapsed} of {total}',
  play: 'Play',
  pause: 'Pause',
  replay: 'Replay',
  back10: 'Back 10 seconds',
  forward10: 'Forward 10 seconds',
  fullscreen: 'Full screen',
  exitFullscreen: 'Exit full screen',
  scrubber: 'Playback position',
  showControls: 'Show controls',
  time: '{elapsed} / {total}',
  minimize: 'Minimize',

  // Watch
  like: 'Like',
  likeCount: 'Like, {count}',
  dislike: 'Dislike',
  save: 'Save',
  subscribe: 'Subscribe',
  subscribed: 'Subscribed',
  subscribers: '{count} subscribers',
  descriptionTitle: 'Description',
  descriptionMore: 'more',
  descriptionLess: 'less',
  comments: 'Comments',
  commentsCount: 'Comments, {count}',
  commentsOpen: 'Opens all comments',
  upNext: 'Up next',

  // Comments
  commentsTitle: 'Comments',
  commentsClose: 'Close comments',
  commentsComposer: 'Add a comment',
  commentLikes: '{count}',
  commentLike: 'Like comment by {name}',
  justNow: 'Just now',
  you: 'You',

  // Channel
  channelTabs: 'Channel sections',
  tabHome: 'Home',
  tabVideos: 'Videos',
  tabAbout: 'About',
  channelStats: '{handle} · {subscribers} · {videos}',
  videoCount: '{count} videos',
  featured: 'Featured',
  popular: 'Popular',
  joined: 'Joined',
  totalViews: 'Views',
  location: 'Location',
  handle: 'Handle',

  // Mini player
  miniPlayer: 'Now playing, {title}',
  miniPlayerHint: 'Opens the video',
  closePlayer: 'Close player',
} as const;
