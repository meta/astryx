// Copyright (c) Meta Platforms, Inc. and affiliates.

// A capsule Button frame (internal): fully rounded ends whatever the theme's element radius, for a library component that
// draws the Astryx button as its fallback of a system control with capsule corners (PasteButton `shape="capsule"`).
// Internal only: Button's public props have no shape; the frame reads it from context so Button's type stays as it is.
import React from 'react';

/** A radius beyond half of any button's height: React Native draws it as fully rounded ends (a capsule). */
export const CAPSULE_RADIUS = 9999;

/** True: the Button frames inside draw capsule corners (and their press feedback follows them). */
export const ButtonCapsuleContext = React.createContext(false);
