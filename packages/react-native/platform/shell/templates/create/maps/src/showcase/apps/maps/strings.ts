// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Maps app's own words (owned by this folder's builder). Templates use `{name}` slots for formatMessage.
import type {CategoryId} from './data';

export const STRINGS = {
  name: 'Maps',
  description: 'A stylised map with search and directions',

  // Screen titles and landmarks
  appHeading: 'Maps',
  mapLabel: 'Map',
  mapHint: 'Swipe up or down to zoom. Use the actions to pan.',
  mapValue: 'Zoom {zoom}×, centred near {street}',
  panNorth: 'Pan north',
  panSouth: 'Pan south',
  panEast: 'Pan east',
  panWest: 'Pan west',
  sheetLabel: 'Search and places',

  // Search
  searchLabel: 'Search Maps',
  searchPlaceholder: 'Search Maps',
  cancel: 'Cancel',
  categoriesLabel: 'Categories',
  favorites: 'Favorites',
  recents: 'Recents',
  noMatches: 'No places match “{query}”',
  noMatchesHint: 'Try a place name or a category such as Coffee.',
  searchResultsFor: 'Results for “{query}”',
  nearYou: '{category} near you',
  resultCount: '{count} places',
  close: 'Close',
  favoriteActions: '{name} actions',
  profile: 'Profile, {name}',
  home: 'Home',
  work: 'Work',
  spotSubtitle: '{distance} · {street}',
  recentSearch: 'Search',

  // Places
  categoryLine: '{category} · {distance}',
  resultLine: '{category} · {distance} · {hours}',
  distanceMiles: '{miles} mi',
  rating: 'Rated {rating} out of 5',
  reviews: '{count} reviews',
  starGlyph: '★',
  open: 'Open',
  openUntil: 'Open until {time}',
  closesSoon: 'Closes soon',
  closesSoonAt: 'Closes {time}',
  closed: 'Closed',
  opensAt: 'Opens {time}',
  open24: 'Open 24 hours',
  directions: 'Directions',
  call: 'Call',
  save: 'Save',
  share: 'Share',
  photos: 'Photos',
  seeAllPhotos: 'See all',
  photoLabel: 'Photo {index} of {count}, {name}',
  details: 'Details',
  address: 'Address',
  hours: 'Hours',
  phone: 'Phone',
  hoursRange: '{opens} – {closes}',
  calling: 'Calling is not available in this demo',
  sharing: 'Sharing is not available in this demo',
  savedToast: 'Saved to Favorites',
  removedToast: 'Removed from Favorites',
  pinLabel: '{name}, {category}',
  selectedPin: '{name}, {category}, selected',
  youAreHere: 'Your location',

  // Map controls
  controlsLabel: 'Map controls',
  locate: 'Show my location',
  mapType: 'Map type',
  mapTypeTitle: 'Choose a map',
  mapTypes: {standard: 'Standard', toned: 'Toned', transit: 'Transit'},
  mapTypeDescriptions: {
    standard: 'Streets, parks and water',
    toned: 'Muted colours with stronger parks',
    transit: 'Transit lines and stations',
  },

  // Directions
  directionsTitle: 'Directions',
  toDestination: 'To {name}',
  fromYou: 'From My Location',
  travelMode: 'Travel mode',
  modes: {drive: 'Drive', walk: 'Walk', transit: 'Transit'},
  routeMinutes: '{minutes} min',
  routeLine: '{distance} · via {street}',
  fastest: 'Fastest',
  go: 'Go',
  steps: 'Steps',
  stepStart: 'Head {heading} on {street}',
  stepLeft: 'Turn left onto {street}',
  stepRight: 'Turn right onto {street}',
  stepStraight: 'Continue onto {street}',
  stepArrive: 'Arrive at {name}',
  stepTransit: 'Ride {line} along {street}',
  headings: {north: 'north', south: 'south', east: 'east', west: 'west'},
  stepDistance: '{distance}',
  transitNote: 'Transit times are estimates from a mock timetable.',

  // Navigating
  thenIn: 'In {distance}',
  nextStep: 'Next step',
  arrivalLine: '{distance} · Arrive {time}',
  end: 'End',
  eta: '{minutes} min',
  arrived: 'You have arrived',

  // Photos screen
  photosTitle: 'Photos',
  photosOf: '{count} photos of {name}',

  // Time
  timeAm: '{h}:{mm} AM',
  timePm: '{h}:{mm} PM',
} as const;

/** Category words: chip labels and the word searched by. */
export const CATEGORY_LABELS: Readonly<Record<CategoryId, string>> = {
  restaurants: 'Restaurants',
  coffee: 'Coffee',
  groceries: 'Groceries',
  gas: 'Gas',
  hotels: 'Hotels',
  pharmacy: 'Pharmacy',
};

/** A category's monogram on its tone tile (library ItemGlyph `tone`; no place-category icons yet, see the gap file). */
export const CATEGORY_MONOGRAMS: Readonly<Record<CategoryId, string>> = {
  restaurants: 'R',
  coffee: 'C',
  groceries: 'G',
  gas: 'F',
  hotels: 'H',
  pharmacy: 'P',
};
