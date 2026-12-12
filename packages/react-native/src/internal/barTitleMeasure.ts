// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/barTitleMeasure.ts
 * @output `BarTitleMeasureContext`: true inside the AppHeader's invisible measuring copy of a custom title (`titleContent`),
 *   so content that draws a native view (BarTitleCapsule's glass) draws a plain stand-in of the same size there.
 * @position AppHeader (titleContent), BarTitleCapsule
 */
import React from 'react';

export const BarTitleMeasureContext = React.createContext(false);
