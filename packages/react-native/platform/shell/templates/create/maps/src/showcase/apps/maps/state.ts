// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Maps app's interactive state: one reducer (kept in memory for the session) that decides which panel the one
 * persistent sheet shows, at which detent, and what the map highlights. The sheet never closes; it only changes panel
 * and height (HIG: one sheet at a time, a nonmodal sheet the map stays usable behind).
 *
 * Detents speak the library BottomSheet's vocabulary: a `detentIndex` into the stops TALLEST FIRST — 0 full (the
 * sheet's `height`), 1 half, 2 peek (its `snapPoints`, taller first) — so moving to the library sheet is mechanical.
 */
import type {CategoryId} from './data';
import type {Node, TravelMode} from './geo';

/** The sheet's full height as a window fraction (BottomSheet `height="tall"`, ~92%). */
export const SHEET_HEIGHT = 0.92;
/** The lower stops as window fractions, as BottomSheet `snapPoints` (peek, half). */
export const SHEET_SNAP_POINTS = [0.14, 0.5] as const;
/** Every stop's window fraction by detent index (tallest first). */
export const DETENT_FRACTIONS = [
  SHEET_HEIGHT,
  SHEET_SNAP_POINTS[1],
  SHEET_SNAP_POINTS[0],
] as const;
export type Detent = 0 | 1 | 2;
export const FULL: Detent = 0;
export const HALF: Detent = 1;
export const PEEK: Detent = 2;

export type Panel = 'home' | 'results' | 'place' | 'directions' | 'navigating';
export type MapType = 'standard' | 'toned' | 'transit';

/** What a directions view is heading to: a place, or a favourite spot (Home, Work). */
export type Destination =
  | {readonly kind: 'place'; readonly placeId: string}
  | {readonly kind: 'spot'; readonly id: 'home' | 'work'; readonly node: Node};

export interface ResultsSource {
  readonly kind: 'category' | 'query';
  readonly category?: CategoryId;
  readonly query?: string;
}

export interface MapsState {
  readonly panel: Panel;
  readonly detent: Detent;
  /** The search field's text and whether it is being edited (raised to full, Cancel shown). */
  readonly query: string;
  readonly isSearching: boolean;
  /** The results the sheet lists and the map pins (place ids, nearest first). */
  readonly results: readonly string[];
  readonly resultsSource: ResultsSource | null;
  /** The pin tapped in the results: its row is highlighted and scrolled to. */
  readonly highlightedId: string | null;
  /** The place the card shows. */
  readonly placeId: string | null;
  /** Where the place card returns to when closed. */
  readonly placeReturn: 'home' | 'results';
  readonly destination: Destination | null;
  readonly travelMode: TravelMode;
  readonly routeIndex: number;
  readonly stepIndex: number;
  readonly saved: readonly string[];
  readonly mapType: MapType;
  /** Locate: the map follows your position until you pan it. */
  readonly isFollowing: boolean;
}

export const INITIAL_STATE: MapsState = {
  panel: 'home',
  detent: PEEK,
  query: '',
  isSearching: false,
  results: [],
  resultsSource: null,
  highlightedId: null,
  placeId: null,
  placeReturn: 'home',
  destination: null,
  travelMode: 'drive',
  routeIndex: 0,
  stepIndex: 0,
  saved: ['coffee-0', 'groceries-2', 'restaurants-1', 'pharmacy-3'],
  mapType: 'standard',
  isFollowing: false,
};

export type MapsAction =
  | {type: 'setDetent'; detent: Detent}
  | {type: 'focusSearch'}
  | {type: 'typeQuery'; query: string}
  | {type: 'cancelSearch'}
  | {type: 'showResults'; source: ResultsSource; results: readonly string[]}
  | {type: 'closeResults'}
  | {type: 'tapPin'; placeId: string}
  | {type: 'tapMap'}
  | {type: 'openPlace'; placeId: string}
  | {type: 'closePlace'}
  | {type: 'openDirections'; destination: Destination}
  | {type: 'closeDirections'}
  | {type: 'setTravelMode'; mode: TravelMode}
  | {type: 'pickRoute'; index: number}
  | {type: 'go'}
  | {type: 'nextStep'; stepCount: number}
  | {type: 'endNavigation'}
  | {type: 'toggleSave'; placeId: string}
  | {type: 'setMapType'; mapType: MapType}
  | {type: 'locate'}
  | {type: 'stopFollowing'};

export function mapsReducer(state: MapsState, action: MapsAction): MapsState {
  switch (action.type) {
    case 'setDetent':
      // Dragging the sheet down while editing ends the edit (the keyboard goes with it), as Maps does.
      return {
        ...state,
        detent: action.detent,
        isSearching: action.detent === FULL ? state.isSearching : false,
      };
    case 'focusSearch':
      return {
        ...state,
        panel: 'home',
        isSearching: true,
        detent: FULL,
        highlightedId: null,
      };
    case 'typeQuery':
      return {
        ...state,
        panel: 'home',
        query: action.query,
        isSearching: true,
        detent: FULL,
      };
    case 'cancelSearch':
      return {
        ...state,
        panel: 'home',
        query: '',
        isSearching: false,
        detent: PEEK,
        results: [],
        resultsSource: null,
        highlightedId: null,
      };
    case 'showResults':
      return {
        ...state,
        panel: 'results',
        isSearching: false,
        results: action.results,
        resultsSource: action.source,
        highlightedId: null,
        placeId: null,
        detent: HALF,
      };
    case 'closeResults':
      return {
        ...state,
        panel: 'home',
        query: '',
        results: [],
        resultsSource: null,
        highlightedId: null,
        detent: PEEK,
      };
    case 'tapPin':
      if (state.panel === 'results') {
        return {...state, highlightedId: action.placeId, detent: HALF};
      }
      return mapsReducer(state, {type: 'openPlace', placeId: action.placeId});
    case 'tapMap':
      // A tap on empty map clears the selection, as Apple Maps: a pin highlighted in the results lets go (the list
      // stays where it is), and a place card closes back to where it came from. Directions and navigating keep theirs.
      if (state.panel === 'results') {
        return state.highlightedId === null
          ? state
          : {...state, highlightedId: null};
      }
      if (state.panel === 'place') {
        return {
          ...mapsReducer(state, {type: 'closePlace'}),
          highlightedId: null,
        };
      }
      return state;
    case 'openPlace':
      return {
        ...state,
        panel: 'place',
        placeId: action.placeId,
        placeReturn:
          state.panel === 'results' ||
          (state.panel === 'place' && state.placeReturn === 'results')
            ? 'results'
            : 'home',
        highlightedId: action.placeId,
        isSearching: false,
        detent: HALF,
      };
    case 'closePlace':
      if (state.placeReturn === 'results' && state.results.length > 0) {
        return {...state, panel: 'results', placeId: null, detent: HALF};
      }
      return {
        ...state,
        panel: 'home',
        placeId: null,
        highlightedId: null,
        query: '',
        detent: PEEK,
      };
    case 'openDirections':
      return {
        ...state,
        panel: 'directions',
        destination: action.destination,
        routeIndex: 0,
        stepIndex: 0,
        isSearching: false,
        detent: HALF,
      };
    case 'closeDirections':
      if (state.destination?.kind === 'place') {
        return {
          ...state,
          panel: 'place',
          placeId: state.destination.placeId,
          destination: null,
          detent: HALF,
        };
      }
      return {...state, panel: 'home', destination: null, detent: PEEK};
    case 'setTravelMode':
      return {...state, travelMode: action.mode, routeIndex: 0};
    case 'pickRoute':
      return {...state, routeIndex: action.index};
    case 'go':
      return state.destination === null
        ? state
        : {...state, panel: 'navigating', stepIndex: 0, isFollowing: true};
    case 'nextStep':
      return {
        ...state,
        stepIndex: Math.min(action.stepCount - 1, state.stepIndex + 1),
      };
    case 'endNavigation':
      return mapsReducer(
        {...state, panel: 'directions', isFollowing: false},
        {type: 'closeDirections'},
      );
    case 'toggleSave':
      return {
        ...state,
        saved: state.saved.includes(action.placeId)
          ? state.saved.filter(id => id !== action.placeId)
          : [...state.saved, action.placeId],
      };
    case 'setMapType':
      return {...state, mapType: action.mapType};
    case 'locate':
      return {...state, isFollowing: !state.isFollowing};
    case 'stopFollowing':
      return state.isFollowing && state.panel !== 'navigating'
        ? {...state, isFollowing: false}
        : state;
  }
}
