// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Button/internal/group.ts
 * @input Whether an enclosing group draws the elevation for its buttons
 * @output `ButtonElevationOwnerContext`, read by Button and IconButton
 * @position Core: `elevation` is ignored inside a ButtonGroup, where the group owns elevation. ButtonGroup ships
 *   in a later batch; it provides `true` here around its buttons. Not exported from the library.
 */
import React from 'react';

export const ButtonElevationOwnerContext = React.createContext(false);
ButtonElevationOwnerContext.displayName = 'AstryxButtonElevationOwnerContext';
