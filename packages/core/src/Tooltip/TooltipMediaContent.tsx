// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TooltipMediaContent.tsx
 * @input The tooltip's content, its surface element, and whether it shows
 * @output Exports `TooltipMediaContent`: the content with the tokens of the
 *   media side that reads on the tooltip surface; and
 *   `preloadTooltipMediaSide`, the page's one after-paint load of that side
 * @position Internal to Tooltip. It reads no resolved theme tokens. The side
 *   module loads after the page's first paint, so a page that renders
 *   tooltips adds little code to its first load.
 */

import {use, type ReactNode, type RefObject} from 'react';
import {ThemeContext, useResolvedScheme} from '../theme/useTheme';
import {createModuleLoader, useLoadedModule} from '../utils/moduleLoader';
import {TooltipMediaTokens} from './TooltipMediaTokens';

const mediaSideModule = createModuleLoader(
  async () => import('./tooltipSurfaceSide'),
);

// The page's tooltips share one preload. It waits a frame and a task for the
// paint, then loads the module once. The shared loader keeps no failed load,
// so a later tooltip tries again.
const afterPaintModule = createModuleLoader(async () => {
  await new Promise<void>(resolve => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 0);
    });
  });
  return mediaSideModule.load();
});

/** Loads the media side module after the page's next paint, once per page. */
export const preloadTooltipMediaSide = afterPaintModule.load;

/**
 * Content on the tooltip surface, with the tokens of the media side that
 * reads on it. Token-colored content, such as `Text`, otherwise resolves
 * against the page theme and can take the surface's own color. Inherited
 * text keeps the `tooltip` surface's color, and a MediaTheme inside the
 * content sets its own side for what it holds.
 *
 * Until the side module loads, the side is the one opposite the scheme the
 * page draws in, as an inverted surface usually is. A tooltip that shows
 * before the page's after-paint preload lands starts the load itself.
 */
export function TooltipMediaContent({
  surfaceRef,
  isShown,
  children,
}: {
  surfaceRef: RefObject<HTMLElement | null>;
  isShown: boolean;
  children: ReactNode;
}): ReactNode {
  const themeMode = use(ThemeContext)?.mode ?? 'system';
  const scheme = useResolvedScheme(themeMode, true);
  const fallback = scheme === 'dark' ? 'light' : 'dark';
  const loaded = useLoadedModule(mediaSideModule, mediaSideModule.load);
  if (loaded == null) {
    return <TooltipMediaTokens mode={fallback}>{children}</TooltipMediaTokens>;
  }
  const {TooltipMediaSide} = loaded;
  return (
    <TooltipMediaSide
      surfaceRef={surfaceRef}
      isShown={isShown}
      fallback={fallback}>
      {children}
    </TooltipMediaSide>
  );
}
