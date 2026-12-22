// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Camera app's session state: the shots taken this session (photos and simulated video clips), favourites and
 * deletes. In memory only, like every showcase app: nothing is written to the photo library.
 */
import React from 'react';
import type {
  CameraFacing,
  CameraFlash,
  CameraPhoto,
  CameraVideo,
} from '@astryxdesign/react-native';
import type {CameraMode} from './data';

export interface Shot {
  readonly id: string;
  readonly photo: CameraPhoto;
  readonly mode: CameraMode;
  readonly kind: 'photo' | 'video';
  /** Video clips: their length. */
  readonly durationMs: number;
  /** A video clip's movie (its `uri` a temporary file; a simulated one has none); null for a photo. */
  readonly video: CameraVideo | null;
  readonly zoom: number;
  readonly facing: CameraFacing;
  readonly flash: CameraFlash;
  readonly isLive: boolean;
  readonly isHdr: boolean;
  readonly isFavorite: boolean;
}

export interface CameraState {
  /** Oldest first: review pages through them in order and opens on the newest. */
  readonly shots: readonly Shot[];
  readonly nextId: number;
}

export type CameraAction =
  | {type: 'add'; shot: Omit<Shot, 'id' | 'isFavorite'>}
  | {type: 'toggleFavorite'; id: string}
  | {type: 'delete'; id: string};

export const INITIAL_CAMERA_STATE: CameraState = {shots: [], nextId: 1};

export function cameraReducer(
  state: CameraState,
  action: CameraAction,
): CameraState {
  switch (action.type) {
    case 'add':
      return {
        shots: [
          ...state.shots,
          {...action.shot, id: `shot-${state.nextId}`, isFavorite: false},
        ],
        nextId: state.nextId + 1,
      };
    case 'toggleFavorite':
      return {
        ...state,
        shots: state.shots.map(shot =>
          shot.id === action.id
            ? {...shot, isFavorite: !shot.isFavorite}
            : shot,
        ),
      };
    case 'delete':
      return {
        ...state,
        shots: state.shots.filter(shot => shot.id !== action.id),
      };
  }
}

interface CameraStore {
  readonly state: CameraState;
  readonly dispatch: React.Dispatch<CameraAction>;
}

const CameraStoreContext = React.createContext<CameraStore | null>(null);

export function CameraStoreProvider({
  children,
  initialState = INITIAL_CAMERA_STATE,
}: {
  children: React.ReactNode;
  initialState?: CameraState;
}): React.JSX.Element {
  const [state, dispatch] = React.useReducer(cameraReducer, initialState);
  const value = React.useMemo(() => ({state, dispatch}), [state]);
  return (
    <CameraStoreContext.Provider value={value}>
      {children}
    </CameraStoreContext.Provider>
  );
}

export function useCameraStore(): CameraStore {
  const store = React.useContext(CameraStoreContext);
  if (!store) {
    throw new Error('useCameraStore outside CameraStoreProvider');
  }
  return store;
}
