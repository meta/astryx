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

import {use, useEffect, useState, type ReactNode, type RefObject} from 'react';
import {useMediaQuery} from '../hooks/useMediaQuery';
import {ThemeContext} from '../theme/useTheme';
import {createModuleLoader} from '../utils/moduleLoader';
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

type MediaSideModule = Awaited<ReturnType<typeof mediaSideModule.load>>;

/** The side module once it has loaded; the first render starts its load. */
function useMediaSideModule(): MediaSideModule | null {
  const [loaded, setLoaded] = useState<MediaSideModule | null>(() =>
    mediaSideModule.loaded(),
  );
  // Syncs with the module loader: renders the side once its module lands.
  useEffect(() => {
    if (loaded != null) {
      return;
    }
    let isCurrent = true;
    mediaSideModule.load().then(
      module => {
        if (isCurrent) {
          setLoaded(module);
        }
      },
      () => {},
    );
    return () => {
      isCurrent = false;
    };
  }, [loaded]);
  return loaded;
}

/**
 * Content on the tooltip surface, with the tokens of the media side that
 * reads on it. Token-colored content, such as `Text`, otherwise resolves
 * against the page theme and can take the surface's own color. Inherited
 * text keeps the `tooltip` surface's color, and a MediaTheme inside the
 * content sets its own side for what it holds.
 *
 * Until the side module loads, the side is the one opposite the Theme's
 * forced mode, else the reader's preferred scheme, as an inverted surface
 * usually is. A tooltip that shows before the page's after-paint preload
 * lands starts the load itself.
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
  // The scheme before the side module loads: a forced mode, else the
  // reader's preference. The side module reads the page's own scheme too.
  // Reading it here would add the root-scheme watcher to every page's first
  // load.
  const themeMode = use(ThemeContext)?.mode ?? 'system';
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const scheme =
    themeMode === 'light' || themeMode === 'dark'
      ? themeMode
      : prefersDark
        ? 'dark'
        : 'light';
  const fallback = scheme === 'dark' ? 'light' : 'dark';
  const loaded = useMediaSideModule();
  if (loaded == null) {
    return <TooltipMediaTokens mode={fallback}>{children}</TooltipMediaTokens>;
  }
  const {TooltipMediaSide} = loaded;
  return (
    <TooltipMediaSide surfaceRef={surfaceRef} isShown={isShown} scheme={scheme}>
      {children}
    </TooltipMediaSide>
  );
}
