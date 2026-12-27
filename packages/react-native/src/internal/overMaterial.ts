// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/overMaterial.ts
 * @input Whether the content below sits on another material already (a sheet's panel: the system sheet's own material,
 *   or the drawn sheet's surface)
 * @output `OverMaterialContext`: chrome that would paint glass (KeyboardAccessoryView's `chrome="glass"`) paints solid
 *   instead, as the library's glass rule says: no glass edge-to-edge with another material
 * @position Library-internal (not exported from the root); BottomSheet provides it for its content and footer.
 */
import React from 'react';

export const OverMaterialContext = React.createContext(false);
