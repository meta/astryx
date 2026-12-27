// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Notes feed app's own words (owned by this folder's builder). `{name}`-style slots go through formatMessage.
export const STRINGS = {
  name: 'Notes feed',
  description: 'Notes in two columns, note pages and profiles',

  // Tabs and titles
  tabHome: 'Home',
  tabMe: 'Me',
  homeTitle: 'Notes',
  noteTitle: 'Note',

  // Home: the feed switch and the topic chips
  feedLabel: 'Feed',
  feedFollow: 'Follow',
  feedDiscover: 'Discover',
  feedSaved: 'Saved',
  savedEmpty: 'Nothing saved yet',
  topicsLabel: 'Topics',
  search: 'Search',
  searchSoon: 'Search is not part of this demo',
  refreshed: '{count} new notes',
  followEmpty: 'Follow people to see their notes here',

  // A note card
  noteCard: '{title}, by {name}, {likes}',
  likesOne: '1 like',
  likesMany: '{count} likes',
  like: 'Like',
  unlike: 'Unlike',
  cover: 'Cover of {title}',

  // Note page
  photos: 'Photos',
  photo: 'Photo {index} of {count}',
  follow: 'Follow',
  following: 'Following',
  share: 'Share',
  shareSoon: 'Sharing is not part of this demo',
  save: 'Save',
  comment: 'Comment',
  commentsCount: '{count} comments',
  commentsOne: '1 comment',
  noComments: 'No comments yet',
  commentField: 'Add a comment',
  commentPlaceholder: 'Say something…',
  commentSent: 'Comment posted',
  commentLike: 'Like comment by {name}',
  reply: 'Reply',
  tag: 'Tag {tag}',
  tagSoon: 'Tag pages are not part of this demo',
  author: '{name}, author',

  // Profile
  profileFollowing: 'Following',
  profileFollowers: 'Followers',
  profileLikes: 'Likes & saves',
  statLabel: '{count} {label}',
  profileEdit: 'Edit profile',
  profileEditSoon: 'Editing is not part of this demo',
  profileNotes: 'Notes',
  profileSaved: 'Saved',
  profileLiked: 'Liked',
  profileSections: 'Profile sections',
  profileEmpty: 'Nothing here yet',
} as const;

/** The topic chips on Discover, in order (`all` first). */
export const TOPIC_LABELS = {
  all: 'For you',
  food: 'Food',
  travel: 'Travel',
  home: 'Home',
  style: 'Style',
  fitness: 'Fitness',
  books: 'Books',
  pets: 'Pets',
} as const;
