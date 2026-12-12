// Copyright (c) Meta Platforms, Inc. and affiliates.

// Vector styles: the root takes the given size (or its parent's); the native view fills it.
import {createStyles} from '../styles/createStyles';

export const useVectorStyles = createStyles(() => ({
  root: {overflow: 'hidden'},
  view: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
  },
}));
