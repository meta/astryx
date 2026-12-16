// Copyright (c) Meta Platforms, Inc. and affiliates.
'use client';

/**
 * @file lazyContextMenuSurface.ts
 * @input createModuleLoader and the ContextMenuSurface module
 * @output Exports `contextMenuSurface`, the one shared load of ContextMenu's
 *   menu surface
 * @position Internal to ContextMenu
 *
 * ContextMenu's menu is a layer that is not visible until the menu opens, so
 * its module loads at the trigger's first intent: a mouse or pen that enters
 * it, a press, focus, or an open request. ContextMenu renders the loaded module
 * directly, with no suspended render, and holds an open request made before
 * the module arrives until it does.
 */

import {createModuleLoader} from '../utils/moduleLoader';
import {warnOnce} from '../utils/devWarning';
import type * as SurfaceModule from './ContextMenuSurface';

export const contextMenuSurface = createModuleLoader<typeof SurfaceModule>(
  async () => import('./ContextMenuSurface'),
  {
    onLoadFailure: () =>
      warnOnce(
        'context-menu-surface-load',
        'ContextMenu',
        'The menu did not load. The next right-click or long press shows the browser menu; the one after it loads the menu again.',
      ),
  },
);
